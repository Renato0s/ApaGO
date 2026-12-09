-- ApaGo, этап 1. Права доступа: вспомогательные функции, RLS на каждой таблице,
-- запрет прямой записи с клиента, функции входа и ролей.
-- Роль берётся только из public.user_roles. user_metadata не читается нигде.

-- Вспомогательные функции для политик ---------------------------------------

create or replace function private.setting_int(p_key text)
returns integer language sql stable security definer set search_path = '' as $$
  select (value #>> '{}')::integer from public.settings where key = p_key
$$;

create or replace function private.has_role(p_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.users u on u.id = ur.user_id
    where ur.user_id = auth.uid()
      and ur.role = p_role
      and ur.revoked_at is null
      and u.disabled_at is null
      and u.deleted_at is null
  )
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('admin')
$$;

create or replace function private.is_service()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '') = 'service_role'
$$;

-- Няня назначена на занятие (без ограничения по времени: для списка «Мои занятия»).
create or replace function private.is_nanny_of_session(p_session_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('nanny') and exists (
    select 1 from public.session_nannies sn
    where sn.session_id = p_session_id and sn.nanny_id = auth.uid()
  )
$$;

-- Няня назначена и сейчас идёт окно доступа: за N минут до начала и N минут после конца.
create or replace function private.nanny_in_window(p_session_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('nanny') and exists (
    select 1
    from public.session_nannies sn
    join public.class_sessions s on s.id = sn.session_id
    where sn.session_id = p_session_id
      and sn.nanny_id = auth.uid()
      and s.status in ('open', 'closed', 'done')
      and now() between
        s.starts_at - make_interval(mins => coalesce(private.setting_int('nanny_visibility_window_min'), 60))
        and s.starts_at + make_interval(mins => s.duration_min + coalesce(private.setting_int('nanny_visibility_window_min'), 60))
  )
$$;

create or replace function private.nanny_can_see_child(p_child_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.booking_children bc
    join public.bookings b on b.id = bc.booking_id
    where bc.child_id = p_child_id
      and b.status in ('confirmed', 'attended', 'no_show')
      and private.nanny_in_window(b.session_id)
  )
$$;

create or replace function private.owns_booking(p_booking_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bookings b where b.id = p_booking_id and b.mom_id = auth.uid())
$$;

create or replace function private.booking_session(p_booking_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select session_id from public.bookings where id = p_booking_id
$$;

create or replace function private.owns_child(p_child_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.children c
    where c.id = p_child_id and c.parent_id = auth.uid() and c.deleted_at is null
  )
$$;

create or replace function private.owns_credit(p_credit_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.credits c where c.id = p_credit_id and c.mom_id = auth.uid())
$$;

create or replace function private.can_see_session(p_session_id uuid, p_status public.session_status,
                                                   p_venue_id uuid, p_trainer_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    private.is_admin()
    or (private.has_role('mom') and p_status in ('open', 'closed', 'done', 'cancelled'))
    or (private.has_role('trainer') and p_trainer_id = auth.uid() and p_status <> 'draft')
    or (p_status <> 'draft' and private.is_nanny_of_session(p_session_id))
    or (p_status <> 'draft' and exists (
          select 1 from public.user_roles ur
          join public.users u on u.id = ur.user_id
          where ur.user_id = auth.uid() and ur.role = 'venue_operator'
            and ur.venue_id = p_venue_id and ur.revoked_at is null
            and u.disabled_at is null and u.deleted_at is null))
$$;

-- Запись в журнал. Вызывается только из других функций.
create or replace function private.audit(p_action text, p_entity text, p_entity_id text,
                                         p_before jsonb, p_after jsonb, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor_id, actor_role, action, entity, entity_id, before, after, reason)
  values (
    auth.uid(),
    case when private.is_service() then 'service'
         when private.is_admin() then 'admin'
         else 'user' end,
    p_action, p_entity, p_entity_id, p_before, p_after, p_reason
  );
end $$;

-- RLS на каждой таблице -----------------------------------------------------

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Политики только разрешающие и только на чтение. Запись идёт через функции.

create policy users_select on public.users for select to authenticated
  using (id = auth.uid() or private.is_admin());

create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = auth.uid() or private.is_admin());

create policy invites_select on public.invites for select to authenticated
  using (private.is_admin());

create policy consents_select on public.consents for select to authenticated
  using (user_id = auth.uid() or private.is_admin());

create policy children_select on public.children for select to authenticated
  using ((parent_id = auth.uid() and deleted_at is null)
         or private.is_admin()
         or private.nanny_can_see_child(id));

-- Няня список взрослых получает функцией без телефонов, прямого чтения у неё нет.
create policy authorized_adults_select on public.authorized_adults for select to authenticated
  using (private.owns_child(child_id) or private.is_admin());

create policy venues_select on public.venues for select to authenticated
  using (active or private.is_admin());

create policy session_types_select on public.session_types for select to authenticated
  using (true);

create policy class_sessions_select on public.class_sessions for select to authenticated
  using (private.can_see_session(id, status, venue_id, trainer_id));

create policy session_nannies_select on public.session_nannies for select to authenticated
  using (nanny_id = auth.uid() or private.is_admin());

create policy bookings_select on public.bookings for select to authenticated
  using (mom_id = auth.uid() or private.is_admin() or private.is_nanny_of_session(session_id));

create policy booking_children_select on public.booking_children for select to authenticated
  using (private.owns_booking(booking_id)
         or private.is_admin()
         or private.nanny_in_window(private.booking_session(booking_id)));

-- pickup_codes: политик нет совсем. Код показывает и проверяет только функция.

create policy pickup_confirmations_select on public.pickup_confirmations for select to authenticated
  using (private.is_admin());

create policy waitlist_select on public.waitlist for select to authenticated
  using (mom_id = auth.uid() or private.is_admin());

create policy payments_select on public.payments for select to authenticated
  using (mom_id = auth.uid() or private.is_admin());

create policy credits_select on public.credits for select to authenticated
  using (mom_id = auth.uid() or private.is_admin());

create policy credit_events_select on public.credit_events for select to authenticated
  using (private.owns_credit(credit_id) or private.is_admin());

create policy nanny_doc_types_select on public.nanny_doc_types for select to authenticated
  using (private.is_admin() or private.has_role('nanny'));

create policy nanny_checks_select on public.nanny_checks for select to authenticated
  using ((nanny_id = auth.uid() and private.has_role('nanny')) or private.is_admin());

create policy nanny_references_select on public.nanny_references for select to authenticated
  using (private.is_admin());

create policy notifications_select on public.notifications for select to authenticated
  using (private.is_admin());

create policy settings_select on public.settings for select to authenticated
  using (private.is_admin());

create policy audit_log_select on public.audit_log for select to authenticated
  using (private.is_admin());

-- rate_limits, telegram_updates: политик нет.

-- Права на таблицы: клиент только читает (и то через RLS), anon не видит ничего.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant usage on schema private to authenticated, service_role;

-- Функции этапа 1 -----------------------------------------------------------

-- Сервер вызывает после проверки подписи Telegram. Создаёт пользователя и роль «мама».
create or replace function public.upsert_telegram_user(p_user_id uuid, p_telegram_id bigint,
                                                       p_username text, p_first_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_existing uuid;
begin
  if not private.is_service() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select id into v_existing from public.users where telegram_id = p_telegram_id;
  if v_existing is not null and v_existing <> p_user_id then
    raise exception 'telegram_id already linked to another account' using errcode = '23505';
  end if;

  insert into public.users (id, telegram_id, telegram_username, first_name)
  values (p_user_id, p_telegram_id, nullif(p_username, ''), coalesce(p_first_name, ''))
  on conflict (id) do update
    set telegram_username = excluded.telegram_username,
        first_name = excluded.first_name;

  if v_existing is null then
    insert into public.user_roles (user_id, role) values (p_user_id, 'mom')
    on conflict do nothing;
  end if;

  return p_user_id;
end $$;

-- Первый администратор. Срабатывает, только пока в системе нет ни одного админа.
create or replace function public.bootstrap_admin(p_telegram_id bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  if not private.is_service() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_roles where role = 'admin' and revoked_at is null) then
    return false;
  end if;
  select id into v_user from public.users where telegram_id = p_telegram_id;
  if v_user is null then
    return false;
  end if;
  insert into public.user_roles (user_id, role) values (v_user, 'admin');
  perform private.audit('role.bootstrap_admin', 'users', v_user::text, null,
                        jsonb_build_object('role', 'admin'), 'первый администратор');
  return true;
end $$;

-- Телефон приходит только из сообщения с контактом в боте (сервер сверяет, что контакт свой).
create or replace function public.set_user_phone(p_telegram_id bigint, p_phone text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_service() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_phone !~ '^\+?[0-9]{7,15}$' then
    raise exception 'invalid phone' using errcode = '22023';
  end if;
  update public.users set phone = p_phone where telegram_id = p_telegram_id and deleted_at is null;
  return found;
end $$;

create or replace function public.set_bot_blocked(p_telegram_id bigint, p_blocked boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_service() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.users set bot_blocked = p_blocked where telegram_id = p_telegram_id;
end $$;

-- true, если обновление новое. Повтор того же update_id возвращает false.
create or replace function public.record_telegram_update(p_update_id bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_service() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.telegram_updates (update_id) values (p_update_id) on conflict do nothing;
  return found;
end $$;

create or replace function public.my_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', u.id,
    'first_name', u.first_name,
    'has_phone', u.phone is not null,
    'bot_blocked', u.bot_blocked,
    'roles', coalesce((
      select jsonb_agg(ur.role order by ur.role)
      from public.user_roles ur
      where ur.user_id = u.id and ur.revoked_at is null
    ), '[]'::jsonb)
  )
  from public.users u
  where u.id = auth.uid() and u.disabled_at is null and u.deleted_at is null
$$;

-- Настройки, которые нужны маме на экране (цена, правило отмены). Остальное видит только админ.
create or replace function public.get_public_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from public.settings
  where key in ('price_single', 'price_pack8', 'pack_valid_days', 'cancel_free_hours',
                'child_age_min', 'child_age_max', 'consent_version')
$$;

create or replace function public.grant_role(p_user_id uuid, p_role public.app_role, p_venue_id uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role = 'nanny' then
    -- Роль выдаётся, но назначить на занятие можно только после проверки (этап 5).
    null;
  end if;
  insert into public.user_roles (user_id, role, venue_id, granted_by)
  values (p_user_id, p_role, p_venue_id, auth.uid());
  perform private.audit('role.grant', 'users', p_user_id::text, null,
                        jsonb_build_object('role', p_role, 'venue_id', p_venue_id));
end $$;

create or replace function public.revoke_role(p_user_id uuid, p_role public.app_role, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role = 'admin' and (select count(*) from public.user_roles
                           where role = 'admin' and revoked_at is null) <= 1 then
    raise exception 'cannot revoke the last admin' using errcode = '22023';
  end if;
  update public.user_roles set revoked_at = now()
  where user_id = p_user_id and role = p_role and revoked_at is null;
  if not found then
    raise exception 'role not found' using errcode = 'P0002';
  end if;
  perform private.audit('role.revoke', 'users', p_user_id::text,
                        jsonb_build_object('role', p_role), null, p_reason);
end $$;

create or replace function public.update_setting(p_key text, p_value jsonb, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_before jsonb;
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select value into v_before from public.settings where key = p_key for update;
  if not found then
    raise exception 'unknown setting %', p_key using errcode = 'P0002';
  end if;
  update public.settings set value = p_value, updated_by = auth.uid(), updated_at = now()
  where key = p_key;
  perform private.audit('setting.update', 'settings', p_key, v_before, p_value, p_reason);
end $$;

-- Лимиты запросов: true, если ещё можно. Вызывает сервер.
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  if not private.is_service() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- Права на выполнение: по умолчанию функции может вызывать кто угодно, это закрываем.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
revoke execute on function private.audit(text, text, text, jsonb, jsonb, text) from authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.get_public_settings() to authenticated;
grant execute on function public.grant_role(uuid, public.app_role, uuid) to authenticated;
grant execute on function public.revoke_role(uuid, public.app_role, text) to authenticated;
grant execute on function public.update_setting(text, jsonb, text) to authenticated;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
