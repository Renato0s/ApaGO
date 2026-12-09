import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type TelegramUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
};

export type VerifyResult =
  | { ok: true; user: TelegramUser; authDate: Date; startParam?: string }
  | { ok: false; reason: "missing_hash" | "bad_hash" | "expired" | "bad_user" | "future_date" };

function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && ab.length > 0 && timingSafeEqual(ab, bb);
}

function dataCheckString(entries: [string, string][]): string {
  return entries
    .filter(([k]) => k !== "hash")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
}

function checkAge(authDateSec: number, maxAgeSec: number, now: Date): "expired" | "future_date" | null {
  const ageSec = now.getTime() / 1000 - authDateSec;
  if (ageSec > maxAgeSec) return "expired";
  if (ageSec < -60) return "future_date";
  return null;
}

/**
 * Проверка initData из Telegram Mini App.
 * secret = HMAC_SHA256(key="WebAppData", bot_token); hash = HMAC_SHA256(key=secret, data_check_string).
 * Идентификатор из клиента без этой проверки не принимается никогда (модуль 1).
 */
export function verifyWebAppInitData(
  initData: string,
  botToken: string,
  maxAgeSec: number,
  now: Date = new Date(),
): VerifyResult {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "missing_hash" };

  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString([...params.entries()])).digest("hex");
  if (!safeEqualHex(hash, expected)) return { ok: false, reason: "bad_hash" };

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate)) return { ok: false, reason: "bad_hash" };
  const ageProblem = checkAge(authDate, maxAgeSec, now);
  if (ageProblem) return { ok: false, reason: ageProblem };

  let user: TelegramUser;
  try {
    user = JSON.parse(params.get("user") ?? "");
  } catch {
    return { ok: false, reason: "bad_user" };
  }
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) return { ok: false, reason: "bad_user" };

  return {
    ok: true,
    user,
    authDate: new Date(authDate * 1000),
    startParam: params.get("start_param") ?? undefined,
  };
}

/**
 * Проверка данных виджета Telegram Login (вход из обычного браузера, решение по вопросу 9).
 * secret = SHA256(bot_token); hash = HMAC_SHA256(key=secret, data_check_string).
 */
export function verifyLoginWidget(
  data: Record<string, string>,
  botToken: string,
  maxAgeSec: number,
  now: Date = new Date(),
): VerifyResult {
  const hash = data.hash;
  if (!hash) return { ok: false, reason: "missing_hash" };
  const secret = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString(Object.entries(data))).digest("hex");
  if (!safeEqualHex(hash, expected)) return { ok: false, reason: "bad_hash" };

  const authDate = Number(data.auth_date);
  if (!Number.isFinite(authDate)) return { ok: false, reason: "bad_hash" };
  const ageProblem = checkAge(authDate, maxAgeSec, now);
  if (ageProblem) return { ok: false, reason: ageProblem };

  const id = Number(data.id);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, reason: "bad_user" };
  return {
    ok: true,
    user: { id, first_name: data.first_name ?? "", last_name: data.last_name, username: data.username },
    authDate: new Date(authDate * 1000),
  };
}
