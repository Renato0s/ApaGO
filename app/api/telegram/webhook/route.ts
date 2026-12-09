import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { openAppButton, sendMessage } from "@/lib/telegram/bot";
import { ru } from "@/messages/ru";

type Update = {
  update_id: number;
  message?: {
    chat: { id: number; type: string };
    from?: { id: number };
    text?: string;
    contact?: { phone_number: string; user_id?: number };
  };
  my_chat_member?: {
    chat: { id: number; type: string };
    from: { id: number };
    new_chat_member: { status: string };
  };
};

function secretMatches(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Вебхук бота. Без секретного заголовка 401. Каждый update_id обрабатывается один раз.
export async function POST(request: Request) {
  const env = serverEnv();
  if (!secretMatches(request.headers.get("x-telegram-bot-api-secret-token"), env.TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const update = (await request.json().catch(() => null)) as Update | null;
  if (!update || !Number.isSafeInteger(update.update_id)) {
    return NextResponse.json({ ok: true });
  }

  const admin = supabaseAdmin();
  const { data: isNew, error } = await admin.rpc("record_telegram_update", { p_update_id: update.update_id });
  if (error) {
    // 500: Telegram повторит доставку позже.
    console.error("webhook: record_telegram_update failed", { update_id: update.update_id, code: error.code });
    return NextResponse.json({ error: "retry" }, { status: 500 });
  }
  if (!isNew) return NextResponse.json({ ok: true });

  try {
    await handleUpdate(update);
  } catch (e) {
    console.error("webhook: handler failed", { update_id: update.update_id, error: (e as Error).name });
  }
  return NextResponse.json({ ok: true });
}

async function handleUpdate(update: Update) {
  const admin = supabaseAdmin();

  if (update.my_chat_member && update.my_chat_member.chat.type === "private") {
    const status = update.my_chat_member.new_chat_member.status;
    await admin.rpc("set_bot_blocked", {
      p_telegram_id: update.my_chat_member.from.id,
      p_blocked: status === "kicked",
    });
    return;
  }

  const msg = update.message;
  if (!msg || msg.chat.type !== "private" || !msg.from) return;
  const chatId = msg.chat.id;

  if (msg.contact) {
    // Принимаем только собственный номер человека, а не пересланный чужой контакт.
    if (msg.contact.user_id !== msg.from.id) {
      await sendMessage(chatId, ru.bot.phoneNotYours);
      return;
    }
    const phone = msg.contact.phone_number.startsWith("+") ? msg.contact.phone_number : `+${msg.contact.phone_number}`;
    const { data: saved } = await admin.rpc("set_user_phone", { p_telegram_id: msg.from.id, p_phone: phone });
    await sendMessage(chatId, saved ? ru.bot.phoneSaved : ru.bot.start, saved ? undefined : openAppButton(ru.bot.openSchedule));
    return;
  }

  const text = msg.text?.trim() ?? "";
  if (text.startsWith("/start")) {
    const payload = text.split(/\s+/)[1] ?? "";
    if (payload.startsWith("invite_")) {
      await sendMessage(chatId, ru.bot.inviteSoon);
      return;
    }
    await sendMessage(chatId, ru.bot.start, openAppButton(ru.bot.openSchedule));
    return;
  }
  if (text.startsWith("/help")) {
    await sendMessage(chatId, ru.bot.help);
    return;
  }
  await sendMessage(chatId, ru.bot.fallback, openAppButton(ru.bot.openSchedule));
}
