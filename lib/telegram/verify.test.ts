import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyLoginWidget, verifyWebAppInitData } from "./verify";

// Выдуманный токен только для тестов.
const TOKEN = "123456:TEST-TOKEN-NOT-REAL";
const NOW = new Date("2026-12-09T12:00:00Z");
const nowSec = Math.floor(NOW.getTime() / 1000);

function sign(fields: Record<string, string>, secret: Buffer): string {
  const dcs = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");
  return createHmac("sha256", secret).update(dcs).digest("hex");
}

function makeInitData(fields: Record<string, string>, token = TOKEN): string {
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const p = new URLSearchParams(fields);
  p.set("hash", sign(fields, secret));
  return p.toString();
}

const user = JSON.stringify({ id: 2001, first_name: "Айдана", username: "aidana_test" });

describe("verifyWebAppInitData", () => {
  it("принимает правильно подписанные данные", () => {
    const r = verifyWebAppInitData(makeInitData({ auth_date: String(nowSec - 10), user, query_id: "q1" }), TOKEN, 3600, NOW);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.user.id).toBe(2001);
  });

  it("отклоняет подделанного пользователя", () => {
    const good = makeInitData({ auth_date: String(nowSec - 10), user });
    const forged = good.replace(encodeURIComponent('"id":2001'), encodeURIComponent('"id":1001'));
    expect(forged).not.toBe(good);
    expect(verifyWebAppInitData(forged, TOKEN, 3600, NOW)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("отклоняет подпись чужим ботом", () => {
    const other = makeInitData({ auth_date: String(nowSec - 10), user }, "999:OTHER");
    expect(verifyWebAppInitData(other, TOKEN, 3600, NOW)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("отклоняет данные старше часа", () => {
    const old = makeInitData({ auth_date: String(nowSec - 3601), user });
    expect(verifyWebAppInitData(old, TOKEN, 3600, NOW)).toEqual({ ok: false, reason: "expired" });
  });

  it("отклоняет данные без подписи", () => {
    expect(verifyWebAppInitData(`auth_date=${nowSec}&user=${encodeURIComponent(user)}`, TOKEN, 3600, NOW)).toEqual({
      ok: false,
      reason: "missing_hash",
    });
  });
});

describe("verifyLoginWidget", () => {
  const secret = createHash("sha256").update(TOKEN).digest();
  const fields = { id: "1001", first_name: "Админ", auth_date: String(nowSec - 5) };

  it("принимает правильную подпись виджета", () => {
    const r = verifyLoginWidget({ ...fields, hash: sign(fields, secret) }, TOKEN, 3600, NOW);
    expect(r.ok).toBe(true);
  });

  it("отклоняет подмену id", () => {
    const r = verifyLoginWidget({ ...fields, id: "2001", hash: sign(fields, secret) }, TOKEN, 3600, NOW);
    expect(r).toEqual({ ok: false, reason: "bad_hash" });
  });
});
