-- Проверка прав доступа (раздел 12, «Безопасность и RLS»).
-- Каждый блок входит как конкретный человек и считает, сколько строк он видит в КАЖДОЙ таблице.
-- Если в базе появится таблица, которой нет в ожиданиях, тест упадёт.

create or replace function tests.check_visibility(p_who text, p_user uuid, p_expected jsonb, p_extra jsonb default '{}')
returns void language plpgsql as $$
declare
  t text;
  v_count bigint;
  v_tables text[];
begin
  select array_agg(tablename order by tablename) into v_tables from pg_tables where schemaname = 'public';
  perform tests.assert(
    (select count(*) from jsonb_object_keys(p_expected)) = array_length(v_tables, 1),
    format('%s: в ожиданиях %s таблиц, в базе %s. Новой таблице нужен тест прав',
           p_who, (select count(*) from jsonb_object_keys(p_expected)), array_length(v_tables, 1)));
  perform tests.login(p_user, p_extra);
  foreach t in array v_tables loop
    execute format('select count(*) from public.%I', t) into v_count;
    if not p_expected ? t then
      raise exception 'ПРОВАЛ: %: нет ожидания для таблицы %', p_who, t;
    end if;
    perform tests.assert(v_count = (p_expected ->> t)::bigint,
      format('%s видит в %s строк: %s, ожидалось %s', p_who, t, v_count, p_expected ->> t));
  end loop;
  perform tests.logout();
end $$;

do $$
declare
  v_zero jsonb := '{"users":0,"venues":0,"user_roles":0,"invites":0,"consents":0,"children":0,
    "authorized_adults":0,"session_types":0,"class_sessions":0,"session_nannies":0,"payments":0,
    "credits":0,"bookings":0,"credit_events":0,"booking_children":0,"pickup_codes":0,
    "pickup_confirmations":0,"waitlist":0,"nanny_doc_types":0,"nanny_checks":0,"nanny_references":0,
    "notifications":0,"settings":0,"audit_log":0,"rate_limits":0,"telegram_updates":0}';
  v_base jsonb;
begin
  v_base := v_zero || '{"users":1,"user_roles":1,"venues":2,"session_types":2}';

  -- Новая мама без данных: видит только себя и расписание (черновик скрыт).
  perform tests.check_visibility('Айдана', '00000000-0000-0000-0000-000000000a01',
    v_base || '{"class_sessions":2}');

  -- Мама с пакетом: только свои ребёнок, взрослые, платёж, кредиты, бронь, лист ожидания.
  perform tests.check_visibility('Мээрим', '00000000-0000-0000-0000-000000000a02',
    v_base || '{"class_sessions":2,"consents":1,"children":1,"authorized_adults":1,"payments":1,
                "credits":2,"bookings":1,"credit_events":1,"booking_children":1,"waitlist":1}');

  -- Няня 1: её занятие через 30 минут, окно открыто. Видит ребёнка, но не телефоны взрослых.
  perform tests.check_visibility('Няня 1', '00000000-0000-0000-0000-000000000b01',
    v_base || '{"class_sessions":1,"session_nannies":1,"bookings":1,"children":1,
                "booking_children":1,"nanny_doc_types":4,"nanny_checks":1}');

  -- Няня 2: её занятие через 3 дня, окно закрыто. Детей не видит.
  perform tests.check_visibility('Няня 2', '00000000-0000-0000-0000-000000000b02',
    v_base || '{"class_sessions":1,"session_nannies":1,"bookings":1,
                "nanny_doc_types":4,"nanny_checks":1}');

  -- Тренер: только свои занятия. Ни броней, ни детей, ни мам.
  perform tests.check_visibility('Тренер', '00000000-0000-0000-0000-000000000c01',
    v_base || '{"class_sessions":2}');

  -- Оператор зала: только занятия своего зала.
  perform tests.check_visibility('Оператор', '00000000-0000-0000-0000-000000000d01',
    v_base || '{"class_sessions":2}');

  -- Мама, которая прописала себе роль admin в metadata токена: это ни на что не влияет.
  perform tests.check_visibility('Айдана с поддельной ролью', '00000000-0000-0000-0000-000000000a01',
    v_base || '{"class_sessions":2}',
    '{"user_metadata":{"role":"admin"},"app_metadata":{"role":"admin"}}');
end $$;

-- Админ видит всё, кроме кодов выдачи и служебных счётчиков.
do $$
declare
  t text;
  v_total bigint;
  v_seen bigint;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('select count(*) from public.%I', t) into v_total;
    perform tests.login('00000000-0000-0000-0000-0000000000a1');
    execute format('select count(*) from public.%I', t) into v_seen;
    perform tests.logout();
    if t in ('pickup_codes', 'rate_limits', 'telegram_updates') then
      perform tests.assert(v_seen = 0, format('админ не должен видеть %s, видит %s', t, v_seen));
    else
      perform tests.assert(v_seen = v_total, format('админ видит в %s %s из %s', t, v_seen, v_total));
    end if;
  end loop;
end $$;

-- RLS включена везде, anon не читает ничего, клиент не пишет ни в одну таблицу напрямую.
do $$
declare
  t record;
begin
  for t in select tablename, rowsecurity from pg_tables where schemaname = 'public' loop
    perform tests.assert(t.rowsecurity, format('RLS выключена на %s', t.tablename));
    perform tests.assert(not has_table_privilege('anon', 'public.' || t.tablename, 'SELECT'),
      format('anon может читать %s', t.tablename));
    perform tests.assert(not has_table_privilege('authenticated', 'public.' || t.tablename, 'INSERT,UPDATE,DELETE,TRUNCATE'),
      format('клиент может писать в %s напрямую', t.tablename));
  end loop;
end $$;

-- Ни одна функция public не вызывается анонимом; служебные функции не вызываются клиентом.
do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    perform tests.assert(not has_function_privilege('anon', f.sig, 'EXECUTE'),
      format('anon может вызвать %s', f.sig));
    if f.proname in ('upsert_telegram_user', 'bootstrap_admin', 'set_user_phone', 'set_bot_blocked',
                     'record_telegram_update', 'hit_rate_limit') then
      perform tests.assert(not has_function_privilege('authenticated', f.sig, 'EXECUTE'),
        format('клиент может вызвать служебную %s', f.sig));
    end if;
  end loop;
end $$;
