-- Функции этапа 1: вход, первый админ, роли, настройки, журнал.

-- Журнал нельзя править и удалять даже владельцу таблицы.
do $$
begin
  begin
    update public.audit_log set action = 'x';
    raise exception 'ПРОВАЛ: audit_log удалось изменить';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.audit_log;
    raise exception 'ПРОВАЛ: audit_log удалось очистить';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Мама не может менять настройки.
do $$
begin
  perform tests.login('00000000-0000-0000-0000-000000000a01');
  begin
    perform public.update_setting('price_single', '1', null);
    raise exception 'ПРОВАЛ: мама поменяла цену';
  exception when insufficient_privilege then null;
  end;
  perform tests.logout();
end $$;

-- Админ меняет цену, изменение попадает в журнал со значениями до и после.
do $$
declare v_before bigint; v_row record;
begin
  select count(*) into v_before from public.audit_log;
  perform tests.login('00000000-0000-0000-0000-0000000000a1');
  perform public.update_setting('price_single', '550', 'проверка');
  perform tests.logout();
  perform tests.assert((select value from public.settings where key = 'price_single') = '550'::jsonb, 'цена не изменилась');
  select * into v_row from public.audit_log order by id desc limit 1;
  perform tests.assert(v_row.action = 'setting.update' and v_row.before = '500'::jsonb and v_row.after = '550'::jsonb
                       and v_row.actor_id = '00000000-0000-0000-0000-0000000000a1', 'нет записи в журнале о смене цены');
  update public.settings set value = '500' where key = 'price_single';
end $$;

-- Вход через Telegram: новый человек получает роль «мама»; повторный вход ничего не дублирует.
do $$
declare v_id uuid := gen_random_uuid(); v_profile jsonb;
begin
  insert into auth.users (id) values (v_id);
  perform tests.login_service();
  perform public.upsert_telegram_user(v_id, 777001, 'new_mom', 'Новая');
  perform public.upsert_telegram_user(v_id, 777001, 'new_mom2', 'Новая');
  perform tests.logout();
  perform tests.assert((select count(*) from public.user_roles where user_id = v_id and role = 'mom') = 1, 'роль мамы не выдана один раз');
  perform tests.assert((select telegram_username from public.users where id = v_id) = 'new_mom2', 'ник не обновился');

  perform tests.login(v_id);
  v_profile := public.my_profile();
  perform tests.logout();
  perform tests.assert(v_profile -> 'roles' = '["mom"]'::jsonb and (v_profile ->> 'has_phone')::boolean = false,
                       'профиль новой мамы неверный: ' || v_profile::text);
end $$;

-- Тот же telegram_id с другим аккаунтом отклоняется.
do $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id) values (v_id);
  perform tests.login_service();
  begin
    perform public.upsert_telegram_user(v_id, 2001, 'x', 'x');
    raise exception 'ПРОВАЛ: чужой telegram_id привязан';
  exception when unique_violation then null;
  end;
  perform tests.logout();
end $$;

-- Первый админ: при живом админе ничего не происходит.
do $$
declare v_res boolean;
begin
  perform tests.login_service();
  v_res := public.bootstrap_admin(2001);
  perform tests.logout();
  perform tests.assert(v_res = false, 'bootstrap_admin сработал при существующем админе');
  perform tests.assert(not exists (select 1 from public.user_roles
    where user_id = '00000000-0000-0000-0000-000000000a01' and role = 'admin'), 'мама стала админом');
end $$;

-- Последнего админа снять нельзя.
do $$
begin
  perform tests.login('00000000-0000-0000-0000-0000000000a1');
  begin
    perform public.revoke_role('00000000-0000-0000-0000-0000000000a1', 'admin', 'тест');
    raise exception 'ПРОВАЛ: снят последний админ';
  exception when invalid_parameter_value then null;
  end;
  perform tests.logout();
end $$;

-- Отключённый пользователь теряет все права, данные не удаляются.
do $$
declare v_seen bigint;
begin
  update public.users set disabled_at = now() where id = '00000000-0000-0000-0000-000000000a02';
  perform tests.login('00000000-0000-0000-0000-000000000a02');
  execute 'select count(*) from public.class_sessions' into v_seen;
  perform tests.logout();
  perform tests.assert(v_seen = 0, 'отключённая мама видит расписание');
  perform tests.assert(exists (select 1 from public.children where parent_id = '00000000-0000-0000-0000-000000000a02'), 'данные удалились');
  update public.users set disabled_at = null where id = '00000000-0000-0000-0000-000000000a02';
end $$;

-- Повтор обновления Telegram не обрабатывается дважды.
do $$
declare a boolean; b boolean;
begin
  perform tests.login_service();
  a := public.record_telegram_update(555);
  b := public.record_telegram_update(555);
  perform tests.logout();
  perform tests.assert(a and not b, 'update_id обработан дважды');
end $$;

-- Лимит запросов: третий запрос при лимите 2 отклоняется.
do $$
declare r1 boolean; r2 boolean; r3 boolean;
begin
  perform tests.login_service();
  r1 := public.hit_rate_limit('login:1', 2, 60);
  r2 := public.hit_rate_limit('login:1', 2, 60);
  r3 := public.hit_rate_limit('login:1', 2, 60);
  perform tests.logout();
  perform tests.assert(r1 and r2 and not r3, 'лимит не сработал');
end $$;

-- Телефон: только номер из цифр, ставит только сервер.
do $$
begin
  perform tests.login_service();
  perform tests.assert(public.set_user_phone(2001, '+996000000011'), 'телефон не сохранился');
  begin
    perform public.set_user_phone(2001, 'drop table users');
    raise exception 'ПРОВАЛ: принят мусор вместо телефона';
  exception when invalid_parameter_value then null;
  end;
  perform tests.logout();
end $$;

-- Журнал действий админа: мама не может писать, неизвестное действие отклоняется, подключение бота записывается.
do $$
declare v_row record;
begin
  perform tests.login('00000000-0000-0000-0000-000000000a01');
  begin
    perform public.record_admin_event('bot.setup', '{"ok": true}');
    raise exception 'ПРОВАЛ: мама записала событие админа';
  exception when insufficient_privilege then null;
  end;
  perform tests.logout();

  perform tests.login('00000000-0000-0000-0000-0000000000a1');
  begin
    perform public.record_admin_event('anything', null);
    raise exception 'ПРОВАЛ: принято неизвестное событие';
  exception when invalid_parameter_value then null;
  end;
  perform public.record_admin_event('bot.setup', '{"webhook": true}');
  perform tests.logout();
  select * into v_row from public.audit_log order by id desc limit 1;
  perform tests.assert(v_row.action = 'bot.setup' and v_row.actor_role = 'admin'
                       and v_row.actor_id = '00000000-0000-0000-0000-0000000000a1', 'подключение бота не попало в журнал');
end $$;
