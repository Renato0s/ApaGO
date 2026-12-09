import "server-only";
import { serverEnv } from "@/lib/env";

type InlineButton = { text: string; web_app?: { url: string }; url?: string; callback_data?: string };

export type SendResult = { ok: true } | { ok: false; status: number; blocked: boolean };

// С Telegram разговаривает только сервер. Токен не попадает в логи.
export async function sendMessage(
  chatId: number,
  text: string,
  buttons?: InlineButton[][],
): Promise<SendResult> {
  const { TELEGRAM_BOT_TOKEN } = serverEnv();
  const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      reply_markup: buttons ? { inline_keyboard: buttons } : undefined,
    }),
  });
  if (res.ok) return { ok: true };
  return { ok: false, status: res.status, blocked: res.status === 403 };
}

export function openAppButton(label: string): InlineButton[][] {
  return [[{ text: label, web_app: { url: serverEnv().APP_BASE_URL } }]];
}

// Общий вызов Bot API. Ответ Telegram разбирается, токен в ошибку не попадает.
async function callApi<T>(method: string, body?: unknown): Promise<{ ok: true; result: T } | { ok: false; description: string }> {
  const { TELEGRAM_BOT_TOKEN } = serverEnv();
  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
      cache: "no-store",
    });
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (json.ok) return { ok: true, result: json.result as T };
    return { ok: false, description: json.description ?? `HTTP ${res.status}` };
  } catch {
    return { ok: false, description: "network" };
  }
}

export type WebhookInfo = {
  url: string;
  pending_update_count: number;
  last_error_date?: number;
  last_error_message?: string;
};

export function webhookUrl(): string {
  return `${serverEnv().APP_BASE_URL}/api/telegram/webhook`;
}

export async function getWebhookInfo() {
  return callApi<WebhookInfo>("getWebhookInfo");
}

export type BotSetupResult = { webhook: boolean; menu: boolean; commands: boolean; errors: string[] };

// Подключает бота к этому адресу: вебхук с секретом, кнопка меню «Расписание», список команд.
// Каждый шаг безопасно повторять.
export async function setupBot(menuLabel: string, commands: { command: string; description: string }[]): Promise<BotSetupResult> {
  const env = serverEnv();
  const [webhook, menu, cmds] = await Promise.all([
    callApi<boolean>("setWebhook", {
      url: webhookUrl(),
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message", "my_chat_member"],
    }),
    callApi<boolean>("setChatMenuButton", {
      menu_button: { type: "web_app", text: menuLabel, web_app: { url: env.APP_BASE_URL } },
    }),
    callApi<boolean>("setMyCommands", { commands }),
  ]);
  const errors = [webhook, menu, cmds].flatMap((r) => (r.ok ? [] : [r.description]));
  return { webhook: webhook.ok, menu: menu.ok, commands: cmds.ok, errors };
}
