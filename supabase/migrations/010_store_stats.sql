-- Dakar.net Store — المرحلة 7: إحصائيات المتجر (للموظفين فقط)
-- (طُبّقت على Supabase باسم dk_011_store_stats)
-- الإيرادات = الطلبات المكتملة فقط. «الأكثر طلباً» = كل الطلبات غير الملغاة.
create function public.dk_store_stats(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as
$$
declare d int := least(greatest(coalesce(p_days, 30), 1), 365); since timestamptz; r jsonb;
begin
  if not dk_private.is_staff() then raise exception 'غير مصرّح'; end if;
  since := date_trunc('day', now() at time zone 'Africa/Algiers') at time zone 'Africa/Algiers' - make_interval(days => d - 1);
  select jsonb_build_object(
    'days', d,
    'orders_total', (select count(*) from public.dk_orders where created_at >= since),
    'orders_active', (select count(*) from public.dk_orders where created_at >= since and status <> 'cancelled'),
    'orders_cancelled', (select count(*) from public.dk_orders where created_at >= since and status = 'cancelled'),
    'revenue', coalesce((select sum(total) from public.dk_orders where created_at >= since and status = 'completed'), 0),
    'pending_value', coalesce((select sum(total) from public.dk_orders where created_at >= since and status in ('new','confirmed','shipped')), 0),
    'avg_order', coalesce((select round(avg(total)) from public.dk_orders where created_at >= since and status = 'completed'), 0),
    'new_customers', (select count(*) from public.dk_customers where created_at >= since),
    'by_status', coalesce((select jsonb_object_agg(status, c) from (select status, count(*) c from public.dk_orders where created_at >= since group by status) s), '{}'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', to_char(g.day, 'YYYY-MM-DD'),
        'orders', coalesce(o.n, 0), 'revenue', coalesce(o.rev, 0)) order by g.day)
      from generate_series((since at time zone 'Africa/Algiers')::date, (now() at time zone 'Africa/Algiers')::date, interval '1 day') g(day)
      left join (select (created_at at time zone 'Africa/Algiers')::date dd, count(*) filter (where status <> 'cancelled') n, sum(total) filter (where status = 'completed') rev
                 from public.dk_orders where created_at >= since group by 1) o on o.dd = g.day::date), '[]'::jsonb),
    'top_products', coalesce((select jsonb_agg(t) from (
        select i.name, i.sku, sum(i.qty)::int qty, sum(i.line_total)::bigint amount
        from public.dk_order_items i join public.dk_orders o on o.id = i.order_id
        where o.created_at >= since and o.status <> 'cancelled' group by i.product_id, i.name, i.sku order by qty desc, amount desc limit 8) t), '[]'::jsonb),
    'top_wilayas', coalesce((select jsonb_agg(t) from (
        select coalesce(wilaya, 'غير محدد') name, count(*)::int count from public.dk_orders where created_at >= since and status <> 'cancelled' group by 1 order by 2 desc limit 6) t), '[]'::jsonb),
    'top_customers', coalesce((select jsonb_agg(t) from (
        select customer_name name, customer_phone phone, count(*)::int orders, sum(total)::bigint spent from public.dk_orders
        where created_at >= since and status = 'completed' group by customer_id, customer_name, customer_phone order by spent desc limit 5) t), '[]'::jsonb),
    'low_stock', coalesce((select jsonb_agg(t) from (
        select name, sku, quantity, availability from public.dk_products
        where availability in ('limited','out_of_stock') order by quantity, name limit 10) t), '[]'::jsonb),
    'products_total', (select count(*) from public.dk_products where availability not in ('hidden','archived'))
  ) into r;
  return r;
end $$;
revoke all on function public.dk_store_stats(int) from public, anon;
grant execute on function public.dk_store_stats(int) to authenticated;
