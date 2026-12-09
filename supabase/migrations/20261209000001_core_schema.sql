-- ApaGo, этап 1. Схема базы целиком (раздел 6 промпта) и служебные функции.
-- Правила: деньги целыми сомами (*_kgs), время timestamptz, перечисления через enum,
-- физически не удаляем людей и детей, журнал только дописывается.

create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;

-- Перечисления --------------------------------------------------------------

create type public.app_role as enum ('mom', 'nanny', 'trainer', 'venue_operator', 'admin');
create type public.session_status as enum ('draft', 'open', 'closed', 'cancelled', 'done');
create type public.booking_status as enum (
  'pending_payment', 'confirmed', 'waitlisted', 'needs_review',
  'cancelled_by_mom', 'cancelled_by_org', 'attended', 'no_show', 'late_cancel'
);
create type public.child_visit_status as enum ('expected', 'checked_in', 'released', 'absent');
create type public.release_method as enum ('code', 'mom_confirmed', 'admin_override');
create type public.toilet_status as enum ('yes', 'no', 'partly');
create type public.confirmation_status as enum ('pending', 'approved', 'denied', 'expired');
create type public.waitlist_status as enum ('waiting', 'offered', 'accepted', 'expired', 'removed');
create type public.payment_kind as enum ('single', 'pack8');
create type public.payment_status as enum ('pending', 'confirmed', 'rejected', 'refunded');
create type public.credit_status as enum ('available', 'reserved', 'used', 'burned', 'expired', 'refunded');
create type public.nanny_check_status as enum ('not_checked', 'checked', 'rejected', 'expired');
create type public.notification_status as enum ('pending', 'sent', 'failed', 'undeliverable');

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Люди и доступ -------------------------------------------------------------

create table public.users (
  id uuid primary key references auth.users (id),
  telegram_id bigint not null unique,
  telegram_username text,
  first_name text not null default '',
  phone text,
  bot_blocked boolean not null default false,
  disabled_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  district text,
  contact_name text,
  contact_phone text,
  has_kids_room boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id),
  role public.app_role not null,
  venue_id uuid references public.venues (id),
  granted_by uuid references public.users (id),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint venue_only_for_operator check ((role = 'venue_operator') = (venue_id is not null))
);
create unique index user_roles_active_uniq on public.user_roles (user_id, role) where revoked_at is null;

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  role public.app_role not null check (role in ('nanny', 'trainer', 'venue_operator')),
  venue_id uuid references public.venues (id),
  token_hash text not null unique,
  created_by uuid not null references public.users (id),
  expires_at timestamptz not null,
  used_by uuid references public.users (id),
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Согласия: даёт взрослый, а не ребёнок, поэтому отдельная таблица (решение D-09).
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id),
  kind text not null check (kind in ('personal_data', 'pickup_list')),
  version text not null,
  telegram_id bigint not null,
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index consents_user_idx on public.consents (user_id, kind, accepted_at desc);

-- Дети и взрослые -----------------------------------------------------------

create table public.children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users (id),
  name text not null check (length(trim(name)) > 0),
  -- Храним месяц и год рождения, день всегда 1 (решение по вопросу 1).
  birth_month date not null check (extract(day from birth_month) = 1),
  allergies_text text not null check (length(trim(allergies_text)) > 0),
  health_notes text,
  toilet_status public.toilet_status not null,
  calming_notes text,
  routine_notes text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index children_parent_idx on public.children (parent_id);

create table public.authorized_adults (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id),
  full_name text not null check (length(trim(full_name)) > 0),
  relation text not null,
  phone text not null,
  is_parent boolean not null default false,
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
create index authorized_adults_child_idx on public.authorized_adults (child_id) where removed_at is null;

-- Залы и занятия ------------------------------------------------------------

create table public.session_types (
  code text primary key,
  title text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id),
  trainer_id uuid references public.users (id),
  type_code text not null references public.session_types (code),
  title text not null,
  starts_at timestamptz not null,
  duration_min integer not null check (duration_min between 15 and 600),
  capacity_moms integer not null check (capacity_moms > 0),
  min_moms integer not null check (min_moms >= 0),
  -- Цена и ставки фиксируются при создании и потом от настроек не зависят.
  price_kgs integer not null check (price_kgs >= 0),
  fee_trainer_kgs integer not null check (fee_trainer_kgs >= 0),
  fee_venue_kgs integer not null check (fee_venue_kgs >= 0),
  nanny_rate_kgs integer not null check (nanny_rate_kgs >= 0),
  status public.session_status not null default 'draft',
  series_id uuid,
  cancelled_reason text,
  venue_ready_at timestamptz,
  created_by uuid references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index class_sessions_starts_idx on public.class_sessions (starts_at);
create index class_sessions_venue_idx on public.class_sessions (venue_id, starts_at);

create table public.session_nannies (
  session_id uuid not null references public.class_sessions (id),
  nanny_id uuid not null references public.users (id),
  assigned_by uuid references public.users (id),
  arrived_at timestamptz,
  left_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (session_id, nanny_id)
);
create index session_nannies_nanny_idx on public.session_nannies (nanny_id);

-- Деньги --------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  mom_id uuid not null references public.users (id),
  kind public.payment_kind not null,
  amount_expected_kgs integer not null check (amount_expected_kgs >= 0),
  amount_confirmed_kgs integer check (amount_confirmed_kgs >= 0),
  payment_code text not null unique,
  status public.payment_status not null default 'pending',
  receipt_path text,
  booking_id uuid,
  claimed_at timestamptz,
  confirmed_by uuid references public.users (id),
  confirmed_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_status_idx on public.payments (status);
create index payments_mom_idx on public.payments (mom_id);

create table public.credits (
  id uuid primary key default gen_random_uuid(),
  mom_id uuid not null references public.users (id),
  payment_id uuid references public.payments (id),
  value_kgs integer not null check (value_kgs >= 0),
  valid_until timestamptz not null,
  status public.credit_status not null default 'available',
  booking_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index credits_mom_idx on public.credits (mom_id, status, valid_until);

-- Брони и дети на занятии ---------------------------------------------------

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions (id),
  mom_id uuid not null references public.users (id),
  status public.booking_status not null,
  hold_expires_at timestamptz,
  credit_id uuid references public.credits (id),
  cancelled_at timestamptz,
  cancelled_by uuid references public.users (id),
  cancel_kind text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_session_idx on public.bookings (session_id, status);
create index bookings_mom_idx on public.bookings (mom_id);
create unique index bookings_active_uniq on public.bookings (session_id, mom_id)
  where status in ('pending_payment', 'confirmed', 'needs_review', 'attended');

alter table public.payments add constraint payments_booking_fk foreign key (booking_id) references public.bookings (id);
alter table public.credits add constraint credits_booking_fk foreign key (booking_id) references public.bookings (id);

create table public.credit_events (
  id uuid primary key default gen_random_uuid(),
  credit_id uuid not null references public.credits (id),
  event text not null,
  at timestamptz not null default now(),
  by uuid references public.users (id),
  booking_id uuid references public.bookings (id),
  reason text
);
create index credit_events_credit_idx on public.credit_events (credit_id);

create table public.booking_children (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  child_id uuid not null references public.children (id),
  status public.child_visit_status not null default 'expected',
  checked_in_at timestamptz,
  checked_in_by uuid references public.users (id),
  checkin_note text,
  released_at timestamptz,
  released_by uuid references public.users (id),
  released_to_adult_id uuid references public.authorized_adults (id),
  release_method public.release_method,
  release_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booking_id, child_id)
);
create index booking_children_child_idx on public.booking_children (child_id);

-- Код выдачи хранится зашифрованным, расшифровывает только функция (решение по вопросу 2).
create table public.pickup_codes (
  booking_id uuid primary key references public.bookings (id),
  code_encrypted bytea not null,
  failed_attempts integer not null default 0,
  locked_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.pickup_confirmations (
  id uuid primary key default gen_random_uuid(),
  booking_child_id uuid not null references public.booking_children (id),
  adult_name text not null,
  requested_by uuid references public.users (id),
  status public.confirmation_status not null default 'pending',
  expires_at timestamptz not null,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions (id),
  mom_id uuid not null references public.users (id),
  child_ids uuid[] not null default '{}',
  status public.waitlist_status not null default 'waiting',
  offered_at timestamptz,
  offer_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index waitlist_session_idx on public.waitlist (session_id, status, created_at);
create unique index waitlist_active_uniq on public.waitlist (session_id, mom_id) where status in ('waiting', 'offered');

-- Нянички -------------------------------------------------------------------

create table public.nanny_doc_types (
  code text primary key,
  title text not null,
  required boolean not null default true,
  required_count integer not null default 1 check (required_count >= 1),
  validity_days integer,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.nanny_checks (
  id uuid primary key default gen_random_uuid(),
  nanny_id uuid not null references public.users (id),
  doc_type_code text not null references public.nanny_doc_types (code),
  status public.nanny_check_status not null default 'not_checked',
  doc_date date,
  valid_until date,
  seen_original boolean not null default false,
  file_path text,
  checked_by uuid references public.users (id),
  checked_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index nanny_checks_nanny_idx on public.nanny_checks (nanny_id);

create table public.nanny_references (
  id uuid primary key default gen_random_uuid(),
  nanny_id uuid not null references public.users (id),
  ref_name text not null,
  phone text not null,
  called_by uuid references public.users (id),
  called_at timestamptz,
  result text check (result in ('ok', 'not_ok', 'no_answer')),
  created_at timestamptz not null default now()
);

-- Служебное -----------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id),
  kind text not null,
  params jsonb not null default '{}',
  scheduled_at timestamptz not null default now(),
  sent_at timestamptz,
  status public.notification_status not null default 'pending',
  attempts integer not null default 0,
  idempotency_key text not null unique,
  last_error text,
  created_at timestamptz not null default now()
);
create index notifications_queue_idx on public.notifications (status, scheduled_at);

create table public.settings (
  key text primary key,
  value jsonb not null,
  status_note text,
  updated_by uuid references public.users (id),
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id bigserial primary key,
  actor_id uuid,
  actor_role text,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  reason text,
  at timestamptz not null default now()
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

-- Счётчики для лимитов запросов (вход, бронь, код, оплата) без Redis.
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);

-- Защита от повторной обработки обновлений Telegram (по update_id).
create table public.telegram_updates (
  update_id bigint primary key,
  received_at timestamptz not null default now()
);

-- Триггеры updated_at
do $$
declare t text;
begin
  foreach t in array array['users', 'venues', 'children', 'class_sessions', 'payments', 'credits',
                           'bookings', 'booking_children', 'waitlist', 'nanny_checks']
  loop
    execute format('create trigger touch_updated_at before update on public.%I
                    for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- Журнал только дописывается: запрет правок и удаления даже для владельца таблицы.
create or replace function private.audit_log_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_log is append-only' using errcode = '42501';
end $$;
create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function private.audit_log_immutable();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function private.audit_log_immutable();

-- Начальные данные ----------------------------------------------------------

insert into public.session_types (code, title) values
  ('stretch', 'Растяжка'),
  ('functional', 'Функциональная тренировка');

insert into public.nanny_doc_types (code, title, required, required_count, validity_days) values
  ('passport', 'Паспорт (личность сверена)', true, 1, null),
  ('no_criminal_record', 'Справка об отсутствии судимости', true, 1, null),
  ('medical_book', 'Медицинская книжка', true, 1, null),
  ('family_reference', 'Рекомендация от семьи', true, 2, null);

insert into public.settings (key, value, status_note) values
  ('price_single', '500', 'гипотеза'),
  ('price_pack8', '3600', 'гипотеза'),
  ('pack_valid_days', '90', 'согласовать'),
  ('session_duration_min', '120', 'гипотеза'),
  ('capacity_moms', '14', 'гипотеза'),
  ('min_moms', '6', 'гипотеза'),
  ('max_kids_per_nanny', '5', 'не подтверждено юридически'),
  ('child_age_min', '2', 'решение основателя'),
  ('child_age_max', '6', 'решение основателя'),
  ('cancel_free_hours', '12', 'решение основателя'),
  ('payment_hold_minutes', '120', 'решение'),
  ('payment_cutoff_hours', '3', 'решение: без пакета запись закрывается за N часов'),
  ('waitlist_offer_minutes', '30', 'решение'),
  ('noshow_after_minutes', '15', 'решение'),
  ('reminder_hours', '[24, 1]', 'решение'),
  ('quiet_hours', '{"from": "22:00", "to": "07:00"}', 'решение'),
  ('rate_nanny_per_hour', '300', 'гипотеза'),
  ('fee_trainer_per_session', '1200', 'гипотеза'),
  ('fee_venue_per_session', '1500', 'гипотеза'),
  ('invite_ttl_hours', '72', 'решение'),
  ('nanny_visibility_window_min', '60', 'гипотеза'),
  ('telegram_auth_max_age_min', '60', 'гипотеза'),
  ('pickup_max_attempts', '3', 'решение'),
  ('pickup_confirm_minutes', '10', 'решение'),
  ('pickup_code_ttl_hours', '24', 'решение'),
  ('consent_version', '"draft-0"', '[ЗАПОЛНИТЬ: текст согласия от юриста]'),
  ('retention_months', 'null', '[ЗАПОЛНИТЬ: срок хранения от юриста]');
