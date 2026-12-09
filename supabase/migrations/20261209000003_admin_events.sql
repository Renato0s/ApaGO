-- Запись в журнал действий админа, которые не меняют таблицы (например, подключение бота).
-- Разрешены только перечисленные действия, чтобы журнал нельзя было засорить произвольными строками.

create or replace function public.record_admin_event(p_action text, p_details jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_action not in ('bot.setup') then
    raise exception 'unknown admin event %', p_action using errcode = '22023';
  end if;
  if p_details is not null and length(p_details::text) > 2000 then
    raise exception 'details too long' using errcode = '22001';
  end if;
  perform private.audit(p_action, 'system', null, null, p_details, null);
end $$;

revoke execute on function public.record_admin_event(text, jsonb) from public, anon;
grant execute on function public.record_admin_event(text, jsonb) to authenticated, service_role;
