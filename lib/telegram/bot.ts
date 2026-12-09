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
