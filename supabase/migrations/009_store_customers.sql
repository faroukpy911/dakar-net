-- Dakar.net Store — المرحلة 6: الزبائن + VIP + الخصم الخاص
-- (طُبّقت على Supabase باسم dk_010_store_customers)
-- تعديل is_vip / discount_percent للمدير (admin) فقط؛ المحرر يستطيع تعديل الاسم والولاية والملاحظات.
create function dk_private.customers_guard() returns trigger language plpgsql set search_path = '' as
$$
begin
  if (new.is_vip is distinct from old.is_vip or new.discount_percent is distinct from old.discount_percent)
     and not dk_private.is_admin() then
    raise exception 'تعديل الزبون المميز والخصم للمدير فقط';
  end if;
  if not new.is_vip then new.discount_percent := 0; end if;
  return new;
end $$;
create trigger t_customers_guard before update on public.dk_customers for each row execute function dk_private.customers_guard();
