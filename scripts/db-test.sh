#!/usr/bin/env bash
# SQL-тесты прав и функций на временной локальной базе Postgres.
# Локально: поднимает временный кластер. В CI: использует DATABASE_URL.
set -euo pipefail
cd "$(dirname "$0")/.."

# libpq не разбирает URL из PGDATABASE, поэтому строка подключения передаётся аргументом.
CONN=()
run_psql() { psql -X -q -v ON_ERROR_STOP=1 "${CONN[@]}" "$@"; }

if [[ -z "${DATABASE_URL:-}" ]]; then
  PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"
  TMP="$(mktemp -d)"
  chmod 777 "$TMP"
  AS=""
  if [[ "$(id -u)" == "0" ]]; then AS="runuser -u postgres --"; fi
  $AS "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
  $AS "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
  trap '$AS "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null; rm -rf "$TMP"' EXIT
  export PGHOST="$TMP" PGUSER=postgres PGDATABASE=postgres
else
  CONN=(-d "$DATABASE_URL")
fi

run_psql -f supabase/tests/00_local_supabase_stub.sql
for f in supabase/migrations/*.sql; do run_psql -f "$f"; done
run_psql -f supabase/tests/01_test_helpers.sql
run_psql -f supabase/tests/02_seed.sql

pass=0
for t in supabase/tests/[1-9][0-9]_*.sql; do
  echo "→ $t"
  run_psql -f "$t"
  pass=$((pass + 1))
done
echo "SQL-тесты: $pass файлов из $pass прошли"
