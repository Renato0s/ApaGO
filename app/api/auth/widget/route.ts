import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { clientIp, loginTelegramUser } from "@/lib/login";
import { telegramAuthMaxAgeSec } from "@/lib/settings";
import { verifyLoginWidget } from "@/lib/telegram/verify";

const ALLOWED = ["id", "first_name", "last_name", "username", "photo_url", "auth_date", "hash"];

// Вход из обычного браузера через виджет Telegram Login: Telegram перенаправляет сюда с подписанными полями.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const data: Record<string, string> = {};
  for (const key of ALLOWED) {
    const v = url.searchParams.get(key);
    if (v !== null) data[key] = v;
  }
  const result = verifyLoginWidget(data, serverEnv().TELEGRAM_BOT_TOKEN, await telegramAuthMaxAgeSec());
  if (!result.ok) return NextResponse.redirect(new URL("/?error=auth", url.origin));

  const login = await loginTelegramUser(result.user, clientIp(request.headers));
  if (!login.ok) return NextResponse.redirect(new URL(`/?error=${login.code}`, url.origin));
  return NextResponse.redirect(new URL("/home", url.origin));
}
