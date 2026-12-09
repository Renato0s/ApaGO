import "server-only";
import { serverEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import type { TelegramUser } from "@/lib/telegram/verify";

// Служебный адрес для Supabase Auth. Писем на него не отправляется: вход идёт только через Telegram.
// Домен .invalid зарезервирован (RFC 2606) и никому не принадлежит.
export function serviceEmail(telegramId: number): string {
  return `tg${telegramId}@users.apago.invalid`;
}

export type LoginResult = { ok: true } | { ok: false; status: number; code: string };

/**
 * Подпись Telegram уже проверена. Создаём или находим пользователя и выпускаем сессию Supabase:
 * сервер просит у Supabase одноразовую ссылку входа и сразу сам её подтверждает.
 * Так у человека появляется обычная сессия Supabase, и RLS работает через auth.uid().
 */
export async function loginTelegramUser(user: TelegramUser, ip: string): Promise<LoginResult> {
  const admin = supabaseAdmin();

  const { data: allowed } = await admin.rpc("hit_rate_limit", {
    p_key: `login:${ip}`,
    p_max: 30,
    p_window_seconds: 600,
  });
  if (allowed === false) return { ok: false, status: 429, code: "rate_limited" };

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: serviceEmail(user.id),
  });
  if (linkError || !link?.user) {
    console.error("login: generateLink failed", { code: linkError?.code, status: linkError?.status });
    return { ok: false, status: 500, code: "auth_link_failed" };
  }

  const { error: upsertError } = await admin.rpc("upsert_telegram_user", {
    p_user_id: link.user.id,
    p_telegram_id: user.id,
    p_username: user.username ?? null,
    p_first_name: user.first_name ?? "",
  });
  if (upsertError) {
    console.error("login: upsert_telegram_user failed", { code: upsertError.code });
    return { ok: false, status: 500, code: "user_upsert_failed" };
  }

  const { ADMIN_TELEGRAM_ID } = serverEnv();
  if (ADMIN_TELEGRAM_ID && ADMIN_TELEGRAM_ID === user.id) {
    await admin.rpc("bootstrap_admin", { p_telegram_id: user.id });
  }

  const supabase = await supabaseServer();
  const { error: otpError } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.properties.hashed_token,
  });
  if (otpError) {
    console.error("login: verifyOtp failed", { code: otpError.code, status: otpError.status });
    return { ok: false, status: 500, code: "session_failed" };
  }

  const { data: profile } = await supabase.rpc("my_profile");
  if (!profile) {
    await supabase.auth.signOut();
    return { ok: false, status: 403, code: "disabled" };
  }
  return { ok: true };
}

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
