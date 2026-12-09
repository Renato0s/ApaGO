import { NextResponse } from "next/server";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { clientIp, loginTelegramUser } from "@/lib/login";
import { telegramAuthMaxAgeSec } from "@/lib/settings";
import { verifyWebAppInitData } from "@/lib/telegram/verify";

const bodySchema = z.object({ initData: z.string().min(1).max(4096) });

// Вход из Telegram Mini App: клиент присылает initData, сервер проверяет подпись.
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const result = verifyWebAppInitData(
    parsed.data.initData,
    serverEnv().TELEGRAM_BOT_TOKEN,
    await telegramAuthMaxAgeSec(),
  );
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 401 });

  const login = await loginTelegramUser(result.user, clientIp(request.headers));
  if (!login.ok) return NextResponse.json({ error: login.code }, { status: login.status });
  return NextResponse.json({ ok: true });
}
