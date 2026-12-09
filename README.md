# ApaGo

Запись мам на групповые занятия с присмотром за детьми в том же здании. Бишкек.
Next.js 16 + Supabase (Postgres, Auth) + Telegram Mini App. Хостинг: Vercel.

Подробности: [docs/PLAN.md](docs/PLAN.md), решения: [docs/DECISIONS.md](docs/DECISIONS.md).

## Запуск с нуля

1. Установить Node.js 22 и pnpm 10, затем `pnpm install`.
2. Создать проект Supabase. Применить миграции из `supabase/migrations` по порядку (через Supabase CLI `supabase db push` или SQL Editor).
3. Создать бота у @BotFather. Для теста отдельный бот, для боевой среды другой.
4. Скопировать `.env.example` в `.env.local` и заполнить. Значения никогда не отправлять в чат и не коммитить.
5. `pnpm dev`, приложение на http://localhost:3000. Внутри Telegram оно открывается только по https-адресу, поэтому для проверки в Telegram нужен деплой на Vercel.
6. Подключить вебхук бота (подставить свои значения):

   ```bash
   curl -s "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
     --data-urlencode "url=$APP_BASE_URL/api/telegram/webhook" \
     --data-urlencode "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
     --data-urlencode 'allowed_updates=["message","callback_query","my_chat_member"]'
   ```

7. В @BotFather: `/setmenubutton` с адресом `APP_BASE_URL`, `/setdomain` с доменом приложения (для входа с компьютера).
8. Первый администратор: в `ADMIN_TELEGRAM_ID` указать свой числовой Telegram id и один раз войти. Если админ в базе уже есть, переменная ничего не делает, её можно удалить.

## Проверки

| Команда | Что проверяет |
|---------|---------------|
| `pnpm test` | Логика: подпись Telegram, форматы времени и денег |
| `pnpm test:db` | Права в базе: кто какие строки видит, запрет прямой записи, журнал, функции. Нужен локальный Postgres 16 или `DATABASE_URL` |
| `pnpm lint`, `pnpm typecheck` | Код |
| `pnpm build && pnpm check:secrets` | Сборка и отсутствие секретов в клиентском коде |

## Структура

- `app/`: экраны по ролям (`(mom)`, `nanny`, `trainer`, `venue`, `admin`) и `api/` для входа и вебхука.
- `lib/`: клиенты Supabase и Telegram, форматирование, проверка подписи.
- `messages/ru.ts`: все тексты для людей.
- `supabase/migrations/`: схема и права. `supabase/tests/`: SQL-тесты.
- `docs/`: план, решения.
