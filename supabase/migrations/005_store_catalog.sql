-- Dakar.net Store — المرحلة 2: كتالوج المتجر (التصنيفات + المنتجات + الصور)
-- كل الجداول بالبادئة dk_ لأن المشروع يحتوي أصلاً على تطبيق آخر (orders/order_items/categories محجوزة).
--
-- قرارات التصميم:
--  * الأسعار أعداد صحيحة بالدينار الجزائري (لا كسور).
--  * status = ما يحدده المشرف يدوياً. availability = الحالة الفعلية التي يحسبها trigger
--    من (status + quantity + low_stock_threshold) — يقرأها الزائر ولا يرى الكمية الدقيقة.
--  * الزائر (anon) يقرأ أعمدة محددة فقط (column-level GRANT) ولا يرى quantity ولا status.
--  * المنتج المرتبط بطلبات لن يُحذف (FK RESTRICT في مرحلة الطلبات) → يُؤرشف.

-- ---------- التصنيفات ----------
create table public.dk_product_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 80),
  group_name text,                        -- مجموعة القائمة الجانبية (أجهزة حاسوب / قطع الحاسوب / ...)
  icon text,                              -- مفتاح أيقونة في sprite الموقع
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- المنتجات ----------
create table public.dk_products (
  id uuid primary key default gen_random_uuid(),
  sku text not null,
  name text not null check (char_length(name) between 3 and 200),
  brand text check (char_length(brand) <= 80),
  category_id uuid not null references public.dk_product_categories(id) on delete restrict,
  short_desc text check (char_length(short_desc) <= 300),
  description text check (char_length(description) <= 8000),
  price integer not null check (price >= 0 and price <= 100000000),
  discount_enabled boolean not null default false,
  old_price integer check (old_price is null or (old_price > 0 and old_price <= 100000000)),
  quantity integer not null default 0 check (quantity >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  status text not null default 'available'
    check (status in ('available','limited','out_of_stock','unavailable','hidden','archived')),
  availability text not null default 'out_of_stock',   -- يحسبه trigger
  is_featured boolean not null default false,
  is_new boolean not null default false,
  specs jsonb not null default '[]'::jsonb check (jsonb_typeof(specs) = 'array' and jsonb_array_length(specs) <= 40),
  sort_order int not null default 0,
  discount_percent numeric(5,1) generated always as (
    case when discount_enabled and old_price is not null and old_price > price
         then round((old_price - price) * 100.0 / old_price, 1) end) stored,
  created_by uuid default auth.uid(),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- التخفيض المفعّل يتطلب سعراً قديماً أكبر من الحالي
  constraint dk_products_discount_chk check (not discount_enabled or (old_price is not null and old_price > price))
);
create unique index dk_products_sku_uq on public.dk_products (upper(sku));
create index dk_products_cat on public.dk_products (category_id);
create index dk_products_avail on public.dk_products (availability);
create index dk_products_flags on public.dk_products (is_featured, is_new) where is_featured or is_new;
create index dk_products_created on public.dk_products (created_at desc);

-- ---------- صور المنتج ----------
create table public.dk_product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.dk_products(id) on delete cascade,
  path text not null,                     -- مسار في bucket dakar-media (products/...)
  alt text,
  sort_order int not null default 0,      -- الأصغر = الصورة الرئيسية
  created_at timestamptz not null default now()
);
create index dk_product_images_prod on public.dk_product_images (product_id, sort_order);

-- ---------- Triggers ----------
create function dk_private.product_before() returns trigger language plpgsql set search_path = '' as
$$
begin
  new.sku := upper(btrim(new.sku));
  new.name := btrim(new.name);
  new.updated_at := now();
  new.updated_by := auth.uid();
  new.availability := case
    when new.status in ('hidden','archived','unavailable','out_of_stock') then new.status
    when new.quantity <= 0 then 'out_of_stock'
    when new.status = 'limited' or new.quantity <= new.low_stock_threshold then 'limited'
    else 'available' end;
  return new;
end $$;
create trigger t_products_before before insert or update on public.dk_products
  for each row execute function dk_private.product_before();

create trigger t_pcat_touch before update on public.dk_product_categories
  for each row execute function dk_private.touch();

-- حد أقصى 8 صور للمنتج (حماية مساحة التخزين المجانية: 1GB)
create function dk_private.product_images_limit() returns trigger language plpgsql set search_path = '' as
$$
begin
  if (select count(*) from public.dk_product_images where product_id = new.product_id) >= 8 then
    raise exception 'الحد الأقصى 8 صور لكل منتج';
  end if;
  return new;
end $$;
create trigger t_pimg_limit before insert on public.dk_product_images
  for each row execute function dk_private.product_images_limit();

-- سجل النشاط: توسيع الملخص ليشمل name
create or replace function dk_private.log_change() returns trigger language plpgsql security definer set search_path = '' as
$$
declare r jsonb; o jsonb; ch jsonb; v_email text;
begin
  r := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if tg_op = 'UPDATE' then
    o := to_jsonb(old);
    select coalesce(jsonb_agg(k), '[]'::jsonb) into ch from jsonb_object_keys(r) k
      where r->k is distinct from o->k and k not in ('updated_at','updated_by');
    if jsonb_array_length(ch) = 0 then return null; end if;
  end if;
  select email into v_email from public.dk_admins where user_id = (select auth.uid());
  insert into public.dk_activity_logs (actor_id, actor_email, action, entity, entity_id, summary, details)
  values ((select auth.uid()), v_email, lower(tg_op), tg_table_name,
          coalesce(r->>'id', r->>'key', r->>'user_id'),
          left(coalesce(r->>'title', r->>'name', r->>'email', r->>'label', r->>'key'), 200),
          case when tg_op = 'UPDATE' then jsonb_build_object('changed', ch) end);
  return null;
end $$;
create trigger t_log_products after insert or update or delete on public.dk_products for each row execute function dk_private.log_change();
create trigger t_log_pcat after insert or update or delete on public.dk_product_categories for each row execute function dk_private.log_change();

-- ---------- RLS ----------
alter table public.dk_product_categories enable row level security;
alter table public.dk_products enable row level security;
alter table public.dk_product_images enable row level security;

create policy pcat_public on public.dk_product_categories for select to anon, authenticated using (active);
create policy pcat_staff_read on public.dk_product_categories for select to authenticated using ((select dk_private.is_staff()));
create policy pcat_ins on public.dk_product_categories for insert to authenticated with check ((select dk_private.is_admin()));
create policy pcat_upd on public.dk_product_categories for update to authenticated using ((select dk_private.is_admin())) with check ((select dk_private.is_admin()));
create policy pcat_del on public.dk_product_categories for delete to authenticated using ((select dk_private.is_admin()));

create policy prod_public on public.dk_products for select to anon, authenticated using (availability not in ('hidden','archived'));
create policy prod_staff_read on public.dk_products for select to authenticated using ((select dk_private.is_staff()));
create policy prod_ins on public.dk_products for insert to authenticated with check ((select dk_private.is_staff()));
create policy prod_upd on public.dk_products for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy prod_del on public.dk_products for delete to authenticated using ((select dk_private.is_admin()));

create policy pimg_public on public.dk_product_images for select to anon, authenticated
  using (exists (select 1 from public.dk_products p where p.id = product_id and p.availability not in ('hidden','archived')));
create policy pimg_staff_read on public.dk_product_images for select to authenticated using ((select dk_private.is_staff()));
create policy pimg_ins on public.dk_product_images for insert to authenticated with check ((select dk_private.is_staff()));
create policy pimg_upd on public.dk_product_images for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy pimg_del on public.dk_product_images for delete to authenticated using ((select dk_private.is_staff()));

-- الزائر: أعمدة محددة فقط (لا quantity ولا status ولا created_by)
revoke all on public.dk_products from anon;
grant select (id, sku, name, brand, category_id, short_desc, description, price, discount_enabled, old_price,
              discount_percent, availability, is_featured, is_new, specs, sort_order, created_at)
  on public.dk_products to anon;
revoke insert, update, delete, truncate on public.dk_product_categories, public.dk_product_images from anon;

-- ---------- التصنيفات الافتراضية (قابلة للتعديل والإضافة من لوحة التحكم) ----------
insert into public.dk_product_categories (slug, name, group_name, icon, sort_order) values
 ('desktops',     'الحواسيب المكتبية',          'أجهزة حاسوب',        'monitor',  1),
 ('laptops',      'الحواسيب المحمولة',          'أجهزة حاسوب',        'laptop',   2),
 ('monitors',     'الشاشات',                    'أجهزة حاسوب',        'monitor',  3),
 ('cpu',          'المعالجات CPU',              'قطع الحاسوب',        'cpu',      4),
 ('gpu',          'كروت الشاشة GPU',            'قطع الحاسوب',        'cpu',      5),
 ('ram',          'الذاكرة RAM',                'قطع الحاسوب',        'memory',   6),
 ('storage',      'وحدات التخزين SSD / HDD',    'قطع الحاسوب',        'drive',    7),
 ('motherboards', 'اللوحات الأم',               'قطع الحاسوب',        'cpu',      8),
 ('psu',          'مزودات الطاقة PSU',          'قطع الحاسوب',        'plug',     9),
 ('cases',        'صناديق الحاسوب',             'قطع الحاسوب',        'box',     10),
 ('accessories',  'الملحقات والإكسسوارات',      'أكسسوارات وتقنيات',  'headset', 11),
 ('other',        'منتجات أخرى',                'أكسسوارات وتقنيات',  'grid',    12)
on conflict (slug) do nothing;
