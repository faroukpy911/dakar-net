-- Dakar.net — المرحلة 2 / 1: الجداول + الصلاحيات (RLS)
-- كل الجداول بالبادئة dk_ لأن المشروع يحتوي أصلاً على تطبيق آخر (جدول profiles محجوز).
-- الأدوار في dk_admins (بدل جدولي profiles/roles): super_admin | admin | editor.
-- دمج المسابقات في dk_ads عبر العمود kind لأنها تشترك في 90% من الحقول (تبسيط الـ Slider والعرض).

create schema if not exists dk_private;
grant usage on schema dk_private to anon, authenticated;

create table public.dk_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null check (role in ('super_admin','admin','editor')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid
);

-- دوال مساعدة (security definer داخل schema غير مكشوف عبر API)
create function dk_private.dk_role() returns text language sql stable security definer set search_path = '' as
$$ select role from public.dk_admins where user_id = (select auth.uid()) and active $$;
create function dk_private.is_staff() returns boolean language sql stable security definer set search_path = '' as
$$ select dk_private.dk_role() is not null $$;
create function dk_private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce(dk_private.dk_role() in ('super_admin','admin'), false) $$;
create function dk_private.is_super() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce(dk_private.dk_role() = 'super_admin', false) $$;
grant execute on all functions in schema dk_private to anon, authenticated;

create table public.dk_categories (
  key text primary key,
  label text not null,
  icon text,
  sort_order int not null default 0,
  active boolean not null default true
);

create table public.dk_ads (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'ad' check (kind in ('ad','competition')),
  title text not null check (char_length(title) between 3 and 200),
  summary text check (char_length(summary) <= 500),
  content text,
  image text,                                   -- مسار في Storage أو assets/... أو رابط
  extra_images text[] not null default '{}',
  category text references public.dk_categories(key) on update cascade,
  status text not null default 'draft' check (status in ('draft','published','paused','archived')),
  publish_at timestamptz not null default now(),
  expires_at timestamptz,
  external_url text check (external_url is null or external_url ~* '^https?://'),
  is_slider boolean not null default false,
  slider_order int not null default 0,
  sort_order int not null default 0,
  -- حقول المسابقات
  organization text, sector text, positions int check (positions is null or positions >= 0),
  wilaya text, requirements text, education_level text,
  registration_start date,
  registration_url text check (registration_url is null or registration_url ~* '^https?://'),
  pdf text,
  created_by uuid default auth.uid(),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or expires_at > publish_at)
);
create index dk_ads_status_pub on public.dk_ads (status, publish_at desc);
create index dk_ads_slider on public.dk_ads (slider_order) where is_slider;
create index dk_ads_category on public.dk_ads (category);
create index dk_ads_expires on public.dk_ads (expires_at);

-- الحالة الفعلية: draft | scheduled | published | expired | paused | archived
create view public.dk_ads_effective with (security_invoker = true) as
select a.*,
  case
    when a.status <> 'published' then a.status
    when a.publish_at > now() then 'scheduled'
    when a.expires_at is not null and a.expires_at <= now() then 'expired'
    else 'published'
  end as effective_status
from public.dk_ads a;

create table public.dk_services (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  title text not null,
  subtitle text, description text, image text, icon text, color text,
  items text[] not null default '{}',
  visible boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.dk_site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.dk_analytics_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id text not null,
  event text not null,
  path text, target text, referrer_host text, device text, browser text, country text,
  duration_s int
);
create index dk_ev_created on public.dk_analytics_events (created_at desc);
create index dk_ev_session on public.dk_analytics_events (session_id, created_at);

create table public.dk_activity_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid, actor_email text,
  action text not null, entity text not null, entity_id text, summary text, details jsonb
);
create index dk_logs_created on public.dk_activity_logs (created_at desc);

create table public.dk_notifications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  type text not null,
  severity text not null default 'info' check (severity in ('info','warning','danger','success')),
  title text not null, body text, ref text,
  is_read boolean not null default false,
  unique (type, ref)
);

-- updated_at
create function dk_private.touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); return new; end $$;
create function dk_private.touch_ads() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
create trigger t_ads_touch before update on public.dk_ads for each row execute function dk_private.touch_ads();
create trigger t_services_touch before update on public.dk_services for each row execute function dk_private.touch();
create trigger t_settings_touch before update on public.dk_site_settings for each row execute function dk_private.touch();

-- منع إزالة آخر Super Admin
create function dk_private.guard_last_super() returns trigger language plpgsql security definer set search_path = '' as
$$
begin
  if old.role = 'super_admin' and old.active
     and (tg_op = 'DELETE' or new.role <> 'super_admin' or not new.active)
     and not exists (select 1 from public.dk_admins where role='super_admin' and active and user_id <> old.user_id) then
    raise exception 'لا يمكن حذف أو تعطيل آخر Super Admin';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger t_admins_guard before update or delete on public.dk_admins for each row execute function dk_private.guard_last_super();

-- RLS
alter table public.dk_admins enable row level security;
alter table public.dk_categories enable row level security;
alter table public.dk_ads enable row level security;
alter table public.dk_services enable row level security;
alter table public.dk_site_settings enable row level security;
alter table public.dk_analytics_events enable row level security;
alter table public.dk_activity_logs enable row level security;
alter table public.dk_notifications enable row level security;

create policy admins_read on public.dk_admins for select to authenticated using (user_id = (select auth.uid()) or (select dk_private.is_super()));
create policy admins_ins on public.dk_admins for insert to authenticated with check ((select dk_private.is_super()));
create policy admins_upd on public.dk_admins for update to authenticated using ((select dk_private.is_super())) with check ((select dk_private.is_super()));
create policy admins_del on public.dk_admins for delete to authenticated using ((select dk_private.is_super()));

create policy cat_read on public.dk_categories for select to anon, authenticated using (true);
create policy cat_ins on public.dk_categories for insert to authenticated with check ((select dk_private.is_admin()));
create policy cat_upd on public.dk_categories for update to authenticated using ((select dk_private.is_admin())) with check ((select dk_private.is_admin()));
create policy cat_del on public.dk_categories for delete to authenticated using ((select dk_private.is_admin()));

create policy ads_public on public.dk_ads for select to anon, authenticated using (status = 'published' and publish_at <= now());
create policy ads_staff_read on public.dk_ads for select to authenticated using ((select dk_private.is_staff()));
create policy ads_ins on public.dk_ads for insert to authenticated with check ((select dk_private.is_staff()));
create policy ads_upd on public.dk_ads for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy ads_del on public.dk_ads for delete to authenticated using ((select dk_private.is_admin()));

create policy svc_public on public.dk_services for select to anon, authenticated using (visible);
create policy svc_staff_read on public.dk_services for select to authenticated using ((select dk_private.is_staff()));
create policy svc_ins on public.dk_services for insert to authenticated with check ((select dk_private.is_admin()));
create policy svc_upd on public.dk_services for update to authenticated using ((select dk_private.is_admin())) with check ((select dk_private.is_admin()));
create policy svc_del on public.dk_services for delete to authenticated using ((select dk_private.is_admin()));

create policy set_read on public.dk_site_settings for select to anon, authenticated using (true);
create policy set_ins on public.dk_site_settings for insert to authenticated with check ((select dk_private.is_admin()));
create policy set_upd on public.dk_site_settings for update to authenticated using ((select dk_private.is_admin())) with check ((select dk_private.is_admin()));
create policy set_del on public.dk_site_settings for delete to authenticated using ((select dk_private.is_super()));

create policy ev_read on public.dk_analytics_events for select to authenticated using ((select dk_private.is_staff()));
create policy logs_read on public.dk_activity_logs for select to authenticated using ((select dk_private.is_admin()));

create policy nt_read on public.dk_notifications for select to authenticated using ((select dk_private.is_staff()));
create policy nt_ins on public.dk_notifications for insert to authenticated with check ((select dk_private.is_staff()));
create policy nt_upd on public.dk_notifications for update to authenticated using ((select dk_private.is_staff())) with check ((select dk_private.is_staff()));
create policy nt_del on public.dk_notifications for delete to authenticated using ((select dk_private.is_admin()));

-- سجلات الأحداث والنشاط: لا كتابة مباشرة من العميل إطلاقاً
revoke all on public.dk_analytics_events, public.dk_activity_logs from anon;
revoke insert, update, delete, truncate on public.dk_analytics_events, public.dk_activity_logs from authenticated;
revoke all on public.dk_admins, public.dk_notifications from anon;
