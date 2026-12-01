-- Dakar.net — المرحلة 2 / 2: الدوال (تسجيل الأحداث، الإحصائيات، التنبيهات، سجل النشاط)

-- تسجيل الأحداث (آمن للعامة): تحقق من المدخلات + استبعاد الروبوتات + حد معدّل. لا IP ولا بصمة جهاز.
create function public.dk_track(
  p_session text, p_event text, p_path text default null, p_target text default null,
  p_referrer text default null, p_device text default null, p_browser text default null, p_duration int default null
) returns void language plpgsql security definer set search_path = '' as
$$
declare h json; ua text; c text;
begin
  if p_session is null or p_session !~ '^[A-Za-z0-9]{8,40}$' then return; end if;
  if p_event not in ('page_view','open_register','open_ad','external_click','open_games','session_ping') then return; end if;
  if p_path is not null and (char_length(p_path) > 200 or p_path ~* '(^|/)admin(/|$|#|\?)') then return; end if;
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  ua := lower(coalesce(h->>'user-agent',''));
  if ua = '' or ua ~ '(bot|crawl|spider|slurp|headless|lighthouse|curl|wget|python|node-fetch|preview|monitor|uptime)' then return; end if;
  c := upper(nullif(h->>'cf-ipcountry',''));
  if c is null or c !~ '^[A-Z]{2}$' then c := null; end if;
  if (select count(*) from public.dk_analytics_events where session_id = p_session and created_at > now() - interval '1 hour') >= 200 then return; end if;
  insert into public.dk_analytics_events (session_id, event, path, target, referrer_host, device, browser, country, duration_s)
  values (p_session, p_event, left(p_path,200), left(p_target,200), left(p_referrer,100),
          case when p_device in ('mobile','tablet','desktop') then p_device end, left(p_browser,30), c,
          case when p_duration between 0 and 86400 then p_duration end);
end $$;
revoke all on function public.dk_track(text,text,text,text,text,text,text,int) from public;
grant execute on function public.dk_track(text,text,text,text,text,text,text,int) to anon, authenticated;

-- إحصائيات اللوحة (للمشرفين فقط). الزوار الفريدون تقريبيون (معرّف جلسة عشوائي).
create function public.dk_stats(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as
$$
declare r jsonb; tz constant text := 'Africa/Algiers'; since timestamptz; today timestamptz;
begin
  if not dk_private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  p_days := least(greatest(coalesce(p_days,30),1),365);
  today := date_trunc('day', now() at time zone tz) at time zone tz;
  since := today - make_interval(days => p_days - 1);
  with ev as (select * from public.dk_analytics_events where created_at >= since)
  select jsonb_build_object(
    'total_views', (select count(*) from public.dk_analytics_events where event = 'page_view'),
    'total_sessions', (select count(distinct session_id) from public.dk_analytics_events),
    'today_views', (select count(*) from public.dk_analytics_events where event='page_view' and created_at >= today),
    'today_sessions', (select count(distinct session_id) from public.dk_analytics_events where created_at >= today),
    'week_sessions', (select count(distinct session_id) from public.dk_analytics_events where created_at >= now() - interval '7 days'),
    'month_sessions', (select count(distinct session_id) from public.dk_analytics_events where created_at >= now() - interval '30 days'),
    'period_views', (select count(*) from ev where event='page_view'),
    'period_sessions', (select count(distinct session_id) from ev),
    'avg_session_seconds', (select coalesce(round(avg(extract(epoch from span))),0) from
        (select max(created_at) - min(created_at) as span from ev group by session_id having count(*) > 1) s where span < interval '4 hours'),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'views', coalesce(v.views,0), 'sessions', coalesce(v.sessions,0)) order by d), '[]'::jsonb)
        from generate_series((since at time zone tz)::date, (now() at time zone tz)::date, interval '1 day') d
        left join (select (created_at at time zone tz)::date as day, count(*) filter (where event='page_view') as views, count(distinct session_id) as sessions from ev group by 1) v on v.day = d::date),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('name', n, 'count', c) order by c desc), '[]'::jsonb)
        from (select coalesce(d,'unknown') n, count(*) c from (select max(device) d from ev group by session_id) q group by 1) x),
    'browsers', (select coalesce(jsonb_agg(jsonb_build_object('name', n, 'count', c) order by c desc), '[]'::jsonb)
        from (select coalesce(b,'unknown') n, count(*) c from (select max(browser) b from ev group by session_id) q group by 1) x),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', n, 'count', c) order by c desc), '[]'::jsonb)
        from (select coalesce(s,'direct') n, count(*) c from (select max(referrer_host) s from ev group by session_id) q group by 1 order by 2 desc limit 8) x),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('name', n, 'count', c) order by c desc), '[]'::jsonb)
        from (select k n, count(*) c from (select max(country) k from ev group by session_id) q where k is not null group by 1 order by 2 desc limit 8) x),
    'top_pages', (select coalesce(jsonb_agg(jsonb_build_object('name', n, 'count', c) order by c desc), '[]'::jsonb)
        from (select coalesce(path,'/') n, count(*) c from ev where event='page_view' group by 1 order by 2 desc limit 8) x),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('name', n, 'count', c) order by c desc), '[]'::jsonb)
        from (select event n, count(*) c from ev where event not in ('page_view','session_ping') group by 1) x)
  ) into r;
  return r;
end $$;
revoke all on function public.dk_stats(int) from public;
grant execute on function public.dk_stats(int) to authenticated;
revoke execute on function public.dk_stats(int) from anon;

create function public.dk_dashboard_counts() returns jsonb
language plpgsql stable security definer set search_path = '' as
$$
declare r jsonb;
begin
  if not dk_private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'total', count(*),
    'active', count(*) filter (where effective_status = 'published'),
    'competitions', count(*) filter (where effective_status = 'published' and kind = 'competition'),
    'expired', count(*) filter (where effective_status = 'expired'),
    'scheduled', count(*) filter (where effective_status = 'scheduled'),
    'draft', count(*) filter (where effective_status = 'draft'),
    'paused', count(*) filter (where effective_status = 'paused'),
    'archived', count(*) filter (where effective_status = 'archived')
  ) into r from public.dk_ads_effective;
  return r;
end $$;
revoke all on function public.dk_dashboard_counts() from public;
grant execute on function public.dk_dashboard_counts() to authenticated;
revoke execute on function public.dk_dashboard_counts() from anon;

-- توليد التنبيهات (تُستدعى عند فتح اللوحة)
create function public.dk_refresh_notifications() returns int
language plpgsql security definer set search_path = '' as
$$
declare n int := 0; k int; days int;
begin
  if not dk_private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce((value->>'expiringDays')::int, 7) into days from public.dk_site_settings where key = 'notifications';
  days := coalesce(days, 7);

  insert into public.dk_notifications (type, severity, title, body, ref)
  select 'expiring_soon', 'warning', 'اقترب موعد الانتهاء: ' || left(title, 80),
         'ينتهي في ' || to_char(expires_at at time zone 'Africa/Algiers', 'YYYY-MM-DD'), id::text || ':' || to_char(expires_at, 'YYYYMMDD')
  from public.dk_ads where status = 'published' and expires_at > now() and expires_at <= now() + make_interval(days => days)
  on conflict (type, ref) do nothing;
  get diagnostics k = row_count; n := n + k;

  insert into public.dk_notifications (type, severity, title, body, ref)
  select 'expired', 'danger', 'انتهى الإعلان: ' || left(title, 80),
         'انتهى في ' || to_char(expires_at at time zone 'Africa/Algiers', 'YYYY-MM-DD'), id::text || ':' || to_char(expires_at, 'YYYYMMDD')
  from public.dk_ads where status = 'published' and expires_at <= now() and expires_at > now() - interval '30 days'
  on conflict (type, ref) do nothing;
  get diagnostics k = row_count; n := n + k;

  insert into public.dk_notifications (type, severity, title, body, ref)
  select 'scheduled', 'info', 'إعلان مجدول ينتظر النشر: ' || left(title, 80),
         'يُنشر في ' || to_char(publish_at at time zone 'Africa/Algiers', 'YYYY-MM-DD HH24:MI'), id::text || ':' || to_char(publish_at, 'YYYYMMDDHH24MI')
  from public.dk_ads where status = 'published' and publish_at > now()
  on conflict (type, ref) do nothing;
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;
revoke all on function public.dk_refresh_notifications() from public;
grant execute on function public.dk_refresh_notifications() to authenticated;
revoke execute on function public.dk_refresh_notifications() from anon;

-- سجل النشاطات: يُكتب بالـ trigger فقط (لا يمكن تزويره من العميل)
create function dk_private.log_change() returns trigger language plpgsql security definer set search_path = '' as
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
          left(coalesce(r->>'title', r->>'email', r->>'label', r->>'key'), 200),
          case when tg_op = 'UPDATE' then jsonb_build_object('changed', ch) end);
  return null;
end $$;
