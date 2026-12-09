#!/usr/bin/env bash
# Сборка падает, если в клиентском бандле нашёлся любой серверный секрет (раздел 10).
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -d .next/static ]] || { echo "Нет .next/static, сначала pnpm build"; exit 1; }
found=0
for name in SUPABASE_SERVICE_ROLE_KEY TELEGRAM_BOT_TOKEN TELEGRAM_WEBHOOK_SECRET CRON_SECRET; do
  value="${!name:-}"
  [[ -z "$value" ]] && { echo "Переменная $name не задана для проверки"; exit 1; }
  if grep -rqF -- "$value" .next/static; then
    echo "СЕКРЕТ В БАНДЛЕ: $name"
    found=1
  fi
  # Имя тоже не должно встречаться: это признак, что серверный код утёк в клиент.
  if grep -rqF -- "$name" .next/static; then
    echo "ИМЯ СЕКРЕТА В БАНДЛЕ: $name"
    found=1
  fi
done
[[ $found == 0 ]] && echo "Секретов в клиентском бандле нет"
exit $found
