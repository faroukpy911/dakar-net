-- Dakar.net — صفحة «التصميم والتطوير»: خدمات الصفحة + معرض المشاريع + طلبات المشاريع
-- (طُبّقت على Supabase باسم dk_008_dev_page)
--
--  * dk_dev_services : بطاقات «خدماتنا في هذا المجال» (مستقلة عن dk_services الخاصة بالصفحة الرئيسية).
--  * dk_projects     : معرض «أعمالنا ومشاريعنا» (نشر/إخفاء بدون حذف، show_home = يظهر في شريط الواجهة).
--  * dk_project_requests : طلبات العملاء. لا قراءة ولا كتابة للزوار إطلاقاً — الإرسال عبر الدالة
--    dk_submit_project_request فقط (تحقق + حدود معدّل + honeypot + إشعار للوحة).
--  * محتوى الـ Hero وعناوين الصفحة: dk_site_settings.key = 'devpage' (يُعدَّل من اللوحة).

create table public.dk_dev_services (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 80),
  description text check (char_length(description) <= 200),
  icon text not null default 'code-xml' check (icon ~ '^[a-z0-9-]{2,30}$'),
  image text,
  sort_order int not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.dk_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 120),
  summary text check (char_length(summary) <= 300),
  description text check (char_length(description) <= 10000),
  category text check (char_length(category) <= 60),
  technologies text[] not null default '{}' check (cardinality(technologies) <= 20),
  url text check (url is null or url ~* '^https?://'),
  cover text,
  gallery text[] not null default '{}' check (cardinality(gallery) <= 10),
  published boolean not null default false,
  show_home boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index dk_projects_pub on public.dk_projects (published, sort_order);

create table public.dk_project_requests (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 3 and 80),
  phone text not null,
  email text check (email is null or char_length(email) <= 120),
  project_type text not null check (char_length(project_type) between 2 and 60),
  budget text check (char_length(budget) <= 60),
  details text not null check (char_length(details) between 10 and 2000),
  status text not null default 'new' check (status in ('new','review','contacted','done','rejected')),
  admin_note text check (char_length(admin_note) <= 2000),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index dk_preq_created on public.dk_project_requests (created_at desc);
create index dk_preq_phone on public.dk_project_requests (phone, created_at desc);
create index dk_preq_status on public.dk_project_requests (status);

-- triggers
create function dk_private.touch_by() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
create trigger t_devsvc_touch before update on public.dk_dev_services for each row execute function dk_private.touch();
create trigger t_projects_touch before update on public.dk_projects for each row execute function dk_private.touch_by();
create trigger t_preq_touch before update on public.dk_project_requests for each row execute function dk_private.touch_by();
create trigger t_log_devsvc after insert or update or delete on public.dk_dev_services for each row execute function dk_private.log_change();
create trigger t_log_projects after insert or update or delete on public.dk_projects for each row execute function dk_private.log_change();
create trigger t_log_preq after update or delete on public.dk_project_requests for each row execute function dk_private.log_change();

-- RLS
alter table public.dk_dev_services enable row level security;
alter table public.dk_projects enable row level security;
alter table public.dk_project_requests enable row level security;

create policy dsvc_public on public.dk_dev_services for select to anon, authenticated using (visible);
create policy dsvc_staff_read on public.dk_dev_services for select to authenticated using ((select dk_private.is_staff()));
create policy dsvc_ins on public.dk_dev_services for insert to authenticated with check ((select dk_private.is_admin()));
create policy dsvc_upd on public.dk_dev_services for update to authenticated using ((select dk_private.is_admin())) with check ((select dk_private.is_admin()));
create policy dsvc_del on public.dk_dev_services for delete to authenticated using ((select dk_private.is_admin()));

create policy proj_public on public.dk_projects for select to anon, authenticated using (published);
create policy proj_staff_read on public.dk_projects for select to authenticated using ((select dk_private.is_staff()));
create policy proj_ins on public.dk_projects for insert to authenticated with check ((select dk_private.is_staff()));
create policy proj_upd on public.dk_projects for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy proj_del on public.dk_projects for delete to authenticated using ((select dk_private.is_admin()));

create policy preq_read on public.dk_project_requests for select to authenticated using ((select dk_private.is_staff()));
create policy preq_upd on public.dk_project_requests for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy preq_del on public.dk_project_requests for delete to authenticated using ((select dk_private.is_admin()));

revoke all on public.dk_project_requests from anon;
revoke insert on public.dk_project_requests from authenticated;     -- الإدراج عبر الدالة فقط
revoke insert, update, delete, truncate on public.dk_dev_services, public.dk_projects from anon;

-- إرسال طلب مشروع من الزائر (الطريقة الوحيدة)
create function public.dk_submit_project_request(
  p_name text, p_phone text, p_email text, p_type text, p_budget text, p_details text, p_hp text default null
) returns text language plpgsql security definer set search_path = '' as
$$
declare ph text; v_ref text; rid uuid; n text; em text;
begin
  if coalesce(p_hp, '') <> '' then return 'DK-OK'; end if;          -- honeypot: نتظاهر بالنجاح
  n := btrim(coalesce(p_name, '')); em := nullif(btrim(coalesce(p_email, '')), '');
  p_type := btrim(coalesce(p_type, '')); p_details := btrim(coalesce(p_details, ''));
  if char_length(n) < 3 or char_length(n) > 80 then raise exception 'اكتب الاسم واللقب (3 أحرف على الأقل)'; end if;
  if char_length(p_type) < 2 or char_length(p_type) > 60 then raise exception 'اختر نوع المشروع'; end if;
  if char_length(p_details) < 10 or char_length(p_details) > 2000 then raise exception 'اكتب تفاصيل المشروع (10 أحرف على الأقل)'; end if;
  if em is not null and (char_length(em) > 120 or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'البريد الإلكتروني غير صالح'; end if;
  ph := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  if ph ~ '^0[5-7][0-9]{8}$' then ph := '+213' || substr(ph, 2);
  elsif ph ~ '^(\+|00)?213[5-7][0-9]{8}$' then ph := '+' || regexp_replace(ph, '^(\+|00)', '');
  elsif ph ~ '^\+[0-9]{8,15}$' then null;
  else raise exception 'رقم الهاتف غير صالح (مثال: 0555123456)'; end if;
  if (select count(*) from public.dk_project_requests where phone = ph and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.dk_project_requests where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'تم استقبال طلبات كثيرة — حاول لاحقاً أو تواصل عبر واتساب';
  end if;
  v_ref := 'PR-' || to_char(now() at time zone 'Africa/Algiers', 'YYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
  insert into public.dk_project_requests (ref, name, phone, email, project_type, budget, details)
  values (v_ref, n, ph, em, left(p_type, 60), nullif(left(btrim(coalesce(p_budget, '')), 60), ''), p_details)
  returning id into rid;
  insert into public.dk_notifications (type, severity, title, body, ref)
  values ('project_request', 'success', 'طلب مشروع جديد: ' || left(n, 40), left(p_type, 60) || ' — ' || ph, rid::text)
  on conflict (type, ref) do nothing;
  return v_ref;
end $$;
revoke all on function public.dk_submit_project_request(text,text,text,text,text,text,text) from public;
grant execute on function public.dk_submit_project_request(text,text,text,text,text,text,text) to anon, authenticated;

-- خدمات الصفحة الافتراضية (تُعدَّل/تُحذف من لوحة التحكم)
insert into public.dk_dev_services (title, description, icon, sort_order) values
 ('تصميم وتطوير مواقع الويب', 'مواقع عصرية ومتجاوبة مع كل الأجهزة', 'globe', 1),
 ('تطبيقات الهاتف Android و iOS', 'تطبيقات موبايل متميزة وسلسة', 'smartphone', 2),
 ('برمجة برامج سطح المكتب', 'برامج احترافية تناسب احتياجاتك', 'monitor', 3),
 ('التصميم الجرافيكي والخدمات الرقمية', 'تصميم احترافي وتجربة فريدة', 'palette', 4);
