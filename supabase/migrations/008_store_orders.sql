-- Dakar.net Store — المرحلة 4: العملاء + الطلبات + حركة المخزون
-- (طُبّقت على Supabase باسم dk_009_store_orders)
--
-- قرارات التصميم:
--  * الزائر لا يقرأ ولا يكتب أي جدول هنا. إنشاء الطلب فقط عبر dk_place_order (SECURITY DEFINER):
--    السعر والمجموع يُحسبان في القاعدة من dk_products — لا يُوثق بأي سعر من المتصفح.
--  * المخزون لا يُخصم عند إنشاء الطلب بل عند «تأكيد» الطلب (dk_set_order_status) مع قفل الصفوف،
--    وكل حركة تُسجَّل في dk_inventory_movements. الإلغاء بعد التأكيد يُعيد الكمية.
--  * بيانات الزبون المُدخلة في الطلب نسخة ثابتة (snapshot) لا تتغير إن تغيّر الزبون.
--  * dk_customers تحوي is_vip/discount_percent (المرحلة 6) — الخصم يُطبَّق تلقائياً في dk_place_order.

create table public.dk_customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text not null check (char_length(name) between 3 and 80),
  wilaya text check (char_length(wilaya) <= 40),
  is_vip boolean not null default false,
  discount_percent numeric(4,1) not null default 0 check (discount_percent between 0 and 50),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.dk_orders (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  customer_id uuid not null references public.dk_customers(id) on delete restrict,
  status text not null default 'new' check (status in ('new','confirmed','shipped','completed','cancelled')),
  customer_name text not null,
  customer_phone text not null,
  wilaya text,
  address text check (char_length(address) <= 300),
  note text check (char_length(note) <= 500),
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  total integer not null check (total >= 0),
  stock_deducted boolean not null default false,
  admin_note text check (char_length(admin_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index dk_orders_created on public.dk_orders (created_at desc);
create index dk_orders_status on public.dk_orders (status);
create index dk_orders_customer on public.dk_orders (customer_id);
create index dk_orders_phone on public.dk_orders (customer_phone, created_at desc);

create table public.dk_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.dk_orders(id) on delete cascade,
  product_id uuid not null references public.dk_products(id) on delete restrict,
  name text not null,
  sku text not null,
  unit_price integer not null check (unit_price >= 0),
  qty integer not null check (qty between 1 and 100),
  line_total integer not null check (line_total >= 0)
);
create index dk_order_items_order on public.dk_order_items (order_id);
create index dk_order_items_product on public.dk_order_items (product_id);

create table public.dk_inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.dk_products(id) on delete restrict,
  order_id uuid references public.dk_orders(id) on delete set null,
  delta integer not null,
  reason text not null check (reason in ('order_confirmed','order_cancelled','manual')),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index dk_inv_product on public.dk_inventory_movements (product_id, created_at desc);

-- triggers
create trigger t_customers_touch before update on public.dk_customers for each row execute function dk_private.touch();
create trigger t_orders_touch before update on public.dk_orders for each row execute function dk_private.touch_by();
create trigger t_log_orders after update or delete on public.dk_orders for each row execute function dk_private.log_change();
create trigger t_log_customers after update or delete on public.dk_customers for each row execute function dk_private.log_change();

-- RLS: الموظفون فقط
alter table public.dk_customers enable row level security;
alter table public.dk_orders enable row level security;
alter table public.dk_order_items enable row level security;
alter table public.dk_inventory_movements enable row level security;

create policy cust_read on public.dk_customers for select to authenticated using ((select dk_private.is_staff()));
create policy cust_upd on public.dk_customers for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy cust_del on public.dk_customers for delete to authenticated using ((select dk_private.is_admin()));
create policy ord_read on public.dk_orders for select to authenticated using ((select dk_private.is_staff()));
create policy ord_upd on public.dk_orders for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy ord_del on public.dk_orders for delete to authenticated using ((select dk_private.is_super()));
create policy oit_read on public.dk_order_items for select to authenticated using ((select dk_private.is_staff()));
create policy inv_read on public.dk_inventory_movements for select to authenticated using ((select dk_private.is_staff()));

revoke all on public.dk_customers, public.dk_orders, public.dk_order_items, public.dk_inventory_movements from anon;
revoke insert, truncate on public.dk_customers, public.dk_orders, public.dk_order_items, public.dk_inventory_movements from authenticated;
revoke update on public.dk_orders from authenticated;
grant update (admin_note, address, note, wilaya) on public.dk_orders to authenticated;
revoke update on public.dk_order_items, public.dk_inventory_movements from authenticated;
revoke delete on public.dk_order_items, public.dk_inventory_movements from authenticated;
-- تغيير الحالة فقط عبر dk_set_order_status؛ المشرف يعدّل admin_note/address/note/wilaya مباشرة.

-- ---------- تطبيع رقم الهاتف الجزائري ----------
create function dk_private.norm_phone(p text) returns text language plpgsql immutable set search_path = '' as
$$
declare ph text := regexp_replace(coalesce(p, ''), '[^0-9+]', '', 'g');
begin
  if ph ~ '^0[5-7][0-9]{8}$' then return '+213' || substr(ph, 2);
  elsif ph ~ '^(\+|00)?213[5-7][0-9]{8}$' then return '+' || regexp_replace(ph, '^(\+|00)', '');
  elsif ph ~ '^\+[0-9]{8,15}$' then return ph;
  end if;
  raise exception 'رقم الهاتف غير صالح (مثال: 0555123456)';
end $$;

-- ---------- إنشاء طلب من الزائر ----------
-- p_items: [{"id": "<uuid منتج>", "qty": 2}, ...]
create function public.dk_place_order(
  p_name text, p_phone text, p_wilaya text, p_address text, p_note text, p_items jsonb, p_hp text default null
) returns jsonb language plpgsql security definer set search_path = '' as
$$
declare
  ph text; n text; v_ref text; v_cust uuid; v_ord uuid; v_disc numeric := 0;
  it jsonb; pr record; q int; v_sub int := 0; v_discount int; v_cnt int := 0;
  seen uuid[] := '{}'; pid uuid;
begin
  if coalesce(p_hp, '') <> '' then return jsonb_build_object('ref', 'DK-OK', 'total', 0); end if;
  n := btrim(coalesce(p_name, ''));
  if char_length(n) < 3 or char_length(n) > 80 then raise exception 'اكتب الاسم واللقب (3 أحرف على الأقل)'; end if;
  ph := dk_private.norm_phone(p_phone);
  p_wilaya := nullif(left(btrim(coalesce(p_wilaya, '')), 40), '');
  p_address := nullif(left(btrim(coalesce(p_address, '')), 300), '');
  p_note := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  if p_address is null then raise exception 'اكتب عنوان التسليم'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'السلة فارغة'; end if;
  if jsonb_array_length(p_items) > 20 then raise exception 'الحد الأقصى 20 منتجاً في الطلب الواحد'; end if;

  if (select count(*) from public.dk_orders where customer_phone = ph and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.dk_orders where created_at > now() - interval '1 hour') >= 100 then
    raise exception 'تم استقبال طلبات كثيرة — حاول لاحقاً أو تواصل عبر واتساب';
  end if;

  select id, case when is_vip then discount_percent else 0 end into v_cust, v_disc from public.dk_customers where phone = ph;
  if v_cust is null then
    insert into public.dk_customers (phone, name, wilaya) values (ph, n, p_wilaya) returning id into v_cust;
    v_disc := 0;
  else
    update public.dk_customers set name = n, wilaya = coalesce(p_wilaya, wilaya) where id = v_cust;
  end if;

  v_ref := 'DK-' || to_char(now() at time zone 'Africa/Algiers', 'YYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4));
  insert into public.dk_orders (ref, customer_id, customer_name, customer_phone, wilaya, address, note, subtotal, total)
  values (v_ref, v_cust, n, ph, p_wilaya, p_address, p_note, 0, 0) returning id into v_ord;

  for it in select * from jsonb_array_elements(p_items) loop
    begin
      pid := (it->>'id')::uuid; q := (it->>'qty')::int;
    exception when others then raise exception 'عنصر غير صالح في السلة';
    end;
    if q is null or q < 1 or q > 20 then raise exception 'الكمية يجب أن تكون بين 1 و 20'; end if;
    if pid = any(seen) then raise exception 'منتج مكرر في السلة'; end if;
    seen := seen || pid;
    select id, name, sku, price, quantity, availability into pr from public.dk_products where id = pid;
    if pr.id is null or pr.availability not in ('available', 'limited') then
      raise exception 'أحد المنتجات لم يعد متوفراً: %', coalesce(pr.name, 'غير معروف');
    end if;
    if pr.quantity < q then raise exception 'الكمية المتوفرة من «%» هي % فقط', pr.name, pr.quantity; end if;
    insert into public.dk_order_items (order_id, product_id, name, sku, unit_price, qty, line_total)
    values (v_ord, pr.id, pr.name, pr.sku, pr.price, q, pr.price * q);
    v_sub := v_sub + pr.price * q; v_cnt := v_cnt + 1;
  end loop;

  v_discount := round(v_sub * v_disc / 100.0)::int;
  update public.dk_orders set subtotal = v_sub, discount = v_discount, total = v_sub - v_discount where id = v_ord;

  insert into public.dk_notifications (type, severity, title, body, ref)
  values ('store_order', 'success', 'طلب جديد من المتجر: ' || v_ref, left(n, 40) || ' — ' || ph || ' — ' || (v_sub - v_discount) || ' دج', v_ord::text)
  on conflict (type, ref) do nothing;
  return jsonb_build_object('ref', v_ref, 'total', v_sub - v_discount, 'discount', v_discount);
end $$;
revoke all on function public.dk_place_order(text,text,text,text,text,jsonb,text) from public;
grant execute on function public.dk_place_order(text,text,text,text,text,jsonb,text) to anon, authenticated;

-- ---------- تغيير حالة الطلب (للموظفين فقط) + خصم/إرجاع المخزون ----------
create function public.dk_set_order_status(p_id uuid, p_status text) returns public.dk_orders
language plpgsql security definer set search_path = '' as
$$
declare o public.dk_orders; it record; pr record;
begin
  if not dk_private.is_staff() then raise exception 'غير مصرّح'; end if;
  if p_status not in ('confirmed','shipped','completed','cancelled') then raise exception 'حالة غير صالحة'; end if;
  select * into o from public.dk_orders where id = p_id for update;
  if o.id is null then raise exception 'الطلب غير موجود'; end if;
  if o.status = p_status then return o; end if;
  if o.status in ('cancelled', 'completed') then raise exception 'لا يمكن تغيير طلب %', case o.status when 'completed' then 'مكتمل' else 'ملغى' end; end if;
  if p_status = 'completed' and o.status <> 'shipped' and o.status <> 'confirmed' then raise exception 'أكّد الطلب أولاً'; end if;
  if p_status = 'shipped' and o.status <> 'confirmed' then raise exception 'أكّد الطلب أولاً'; end if;

  -- تأكيد: خصم المخزون (قفل الصفوف بترتيب ثابت لتجنب التعارض)
  if p_status = 'confirmed' and not o.stock_deducted then
    for it in select product_id, qty from public.dk_order_items where order_id = o.id order by product_id loop
      select id, name, quantity into pr from public.dk_products where id = it.product_id for update;
      if pr.quantity < it.qty then raise exception 'المخزون غير كافٍ لـ «%» (المتوفر %، المطلوب %)', pr.name, pr.quantity, it.qty; end if;
      update public.dk_products set quantity = quantity - it.qty where id = it.product_id;
      insert into public.dk_inventory_movements (product_id, order_id, delta, reason, created_by) values (it.product_id, o.id, -it.qty, 'order_confirmed', auth.uid());
    end loop;
    o.stock_deducted := true;
  end if;

  -- إلغاء بعد التأكيد: إرجاع المخزون
  if p_status = 'cancelled' and o.stock_deducted then
    for it in select product_id, qty from public.dk_order_items where order_id = o.id order by product_id loop
      perform 1 from public.dk_products where id = it.product_id for update;
      update public.dk_products set quantity = quantity + it.qty where id = it.product_id;
      insert into public.dk_inventory_movements (product_id, order_id, delta, reason, created_by) values (it.product_id, o.id, it.qty, 'order_cancelled', auth.uid());
    end loop;
    o.stock_deducted := false;
  end if;

  update public.dk_orders set status = p_status, stock_deducted = o.stock_deducted where id = o.id returning * into o;
  return o;
end $$;
revoke all on function public.dk_set_order_status(uuid, text) from public, anon;
grant execute on function public.dk_set_order_status(uuid, text) to authenticated;
