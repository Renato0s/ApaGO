-- Тестовые данные. Все люди вымышленные, телефоны вида +996000000XXX никому не принадлежат.
-- Применяется только в локальной тестовой базе.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'tg1001@users.apago.invalid'),  -- администратор
  ('00000000-0000-0000-0000-000000000a01', 'tg2001@users.apago.invalid'),  -- Айдана
  ('00000000-0000-0000-0000-000000000a02', 'tg2002@users.apago.invalid'),  -- Мээрим
  ('00000000-0000-0000-0000-000000000a06', 'tg2006@users.apago.invalid'),  -- Эльмира
  ('00000000-0000-0000-0000-000000000b01', 'tg3001@users.apago.invalid'),  -- Няня 1
  ('00000000-0000-0000-0000-000000000b02', 'tg3002@users.apago.invalid'),  -- Няня 2
  ('00000000-0000-0000-0000-000000000c01', 'tg4001@users.apago.invalid'),  -- Тренер
  ('00000000-0000-0000-0000-000000000d01', 'tg5001@users.apago.invalid');  -- Оператор зала

insert into public.users (id, telegram_id, first_name, phone) values
  ('00000000-0000-0000-0000-0000000000a1', 1001, 'Админ', '+996000000100'),
  ('00000000-0000-0000-0000-000000000a01', 2001, 'Айдана', '+996000000001'),
  ('00000000-0000-0000-0000-000000000a02', 2002, 'Мээрим', '+996000000002'),
  ('00000000-0000-0000-0000-000000000a06', 2006, 'Эльмира', '+996000000006'),
  ('00000000-0000-0000-0000-000000000b01', 3001, 'Няня 1', '+996000000301'),
  ('00000000-0000-0000-0000-000000000b02', 3002, 'Няня 2', '+996000000302'),
  ('00000000-0000-0000-0000-000000000c01', 4001, 'Тренер', '+996000000401'),
  ('00000000-0000-0000-0000-000000000d01', 5001, 'Оператор', '+996000000501');

insert into public.venues (id, name, address) values
  ('10000000-0000-0000-0000-000000000001', 'Тестовый зал', 'ул. Тестовая, 1'),
  ('10000000-0000-0000-0000-000000000002', 'Другой зал', 'ул. Другая, 2');

insert into public.user_roles (user_id, role, venue_id) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin', null),
  ('00000000-0000-0000-0000-000000000a01', 'mom', null),
  ('00000000-0000-0000-0000-000000000a02', 'mom', null),
  ('00000000-0000-0000-0000-000000000a06', 'mom', null),
  ('00000000-0000-0000-0000-000000000b01', 'nanny', null),
  ('00000000-0000-0000-0000-000000000b02', 'nanny', null),
  ('00000000-0000-0000-0000-000000000c01', 'trainer', null),
  ('00000000-0000-0000-0000-000000000d01', 'venue_operator', '10000000-0000-0000-0000-000000000001');

insert into public.children (id, parent_id, name, birth_month, allergies_text, toilet_status) values
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000a02', 'Айсулуу',
   date_trunc('month', now() - interval '4 years')::date, 'нет', 'yes'),
  ('20000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000a06', 'Нурлан',
   date_trunc('month', now() - interval '3 years')::date, 'Орехи', 'partly');

insert into public.authorized_adults (id, child_id, full_name, relation, phone, is_parent) values
  ('21000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000006', 'Эльмира', 'мама', '+996000000006', true),
  ('21000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000006', 'Роза', 'бабушка', '+996000000007', false),
  ('21000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Мээрим', 'мама', '+996000000002', true);

-- Занятие через 30 минут (окно доступа няни открыто), занятие через 3 дня (закрыто), черновик.
insert into public.class_sessions (id, venue_id, trainer_id, type_code, title, starts_at, duration_min,
  capacity_moms, min_moms, price_kgs, fee_trainer_kgs, fee_venue_kgs, nanny_rate_kgs, status) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000c01',
   'stretch', 'Растяжка', now() + interval '30 minutes', 120, 14, 6, 500, 1200, 1500, 300, 'open'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000c01',
   'functional', 'Функциональная', now() + interval '3 days', 120, 14, 6, 500, 1200, 1500, 300, 'open'),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', null,
   'stretch', 'Черновик', now() + interval '5 days', 120, 14, 6, 500, 1200, 1500, 300, 'draft');

insert into public.session_nannies (session_id, nanny_id) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000b01'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000b02');

insert into public.payments (id, mom_id, kind, amount_expected_kgs, amount_confirmed_kgs, payment_code, status) values
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000a02', 'pack8', 3600, 3600, 'APA-0002', 'confirmed'),
  ('40000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000a06', 'single', 500, 500, 'APA-0006', 'confirmed');

insert into public.credits (id, mom_id, payment_id, value_kgs, valid_until, status) values
  ('41000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000a02', '40000000-0000-0000-0000-000000000002', 450, now() + interval '60 days', 'reserved'),
  ('41000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000a02', '40000000-0000-0000-0000-000000000002', 450, now() + interval '60 days', 'available'),
  ('41000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000a06', '40000000-0000-0000-0000-000000000006', 500, now() + interval '60 days', 'reserved');

insert into public.credit_events (credit_id, event, reason) values
  ('41000000-0000-0000-0000-000000000002', 'issued', 'seed'),
  ('41000000-0000-0000-0000-000000000006', 'issued', 'seed');

insert into public.bookings (id, session_id, mom_id, status, credit_id) values
  ('50000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000a06', 'confirmed', '41000000-0000-0000-0000-000000000006'),
  ('50000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000a02', 'confirmed', '41000000-0000-0000-0000-000000000002');

insert into public.booking_children (id, booking_id, child_id) values
  ('51000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000006'),
  ('51000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002');

insert into public.pickup_codes (booking_id, code_encrypted, expires_at) values
  ('50000000-0000-0000-0000-000000000006', '\x00', now() + interval '1 day');

insert into public.pickup_confirmations (booking_child_id, adult_name, expires_at) values
  ('51000000-0000-0000-0000-000000000006', 'Талгат', now() + interval '10 minutes');

insert into public.waitlist (session_id, mom_id) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000a02');

insert into public.consents (user_id, kind, version, telegram_id) values
  ('00000000-0000-0000-0000-000000000a02', 'personal_data', 'draft-0', 2002),
  ('00000000-0000-0000-0000-000000000a06', 'personal_data', 'draft-0', 2006);

insert into public.nanny_checks (nanny_id, doc_type_code, status) values
  ('00000000-0000-0000-0000-000000000b01', 'passport', 'checked'),
  ('00000000-0000-0000-0000-000000000b02', 'passport', 'checked');

insert into public.nanny_references (nanny_id, ref_name, phone, result) values
  ('00000000-0000-0000-0000-000000000b01', 'Семья 1', '+996000000901', 'ok');

insert into public.invites (role, token_hash, created_by, expires_at) values
  ('nanny', 'hash-1', '00000000-0000-0000-0000-0000000000a1', now() + interval '72 hours');

insert into public.notifications (user_id, kind, idempotency_key) values
  ('00000000-0000-0000-0000-000000000a02', 'reminder_24h', 'seed-1');

insert into public.audit_log (action, entity, entity_id) values ('seed', 'seed', null);
insert into public.rate_limits (key, window_start, hits) values ('seed', now(), 1);
insert into public.telegram_updates (update_id) values (1);
