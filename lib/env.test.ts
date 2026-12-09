import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const good = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_0000000000000000000000",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_00000000000000000000000000",
  TELEGRAM_BOT_TOKEN: "123456:ABC-def_ghi",
  TELEGRAM_BOT_USERNAME: "apago_test_bot",
  TELEGRAM_WEBHOOK_SECRET: "a".repeat(40),
  CRON_SECRET: "b".repeat(40),
  APP_BASE_URL: "https://example.com/",
};

async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const k of Object.keys(good)) vi.stubEnv(k, "");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return import("./env");
}

afterEach(() => vi.unstubAllEnvs());

describe("переменные окружения", () => {
  it("принимает корректный набор и убирает слеш в конце адреса", async () => {
    const m = await load(good);
    expect(m.invalidEnvNames()).toEqual([]);
    expect(m.serverEnv().APP_BASE_URL).toBe("https://example.com");
  });

  it("прощает пробелы, перевод строки, кавычки и @ в имени бота", async () => {
    const m = await load({ ...good, TELEGRAM_BOT_TOKEN: ' "123456:ABC-def"\n', TELEGRAM_BOT_USERNAME: "@apago_test_bot" });
    expect(m.invalidEnvNames()).toEqual([]);
    expect(m.serverEnv().TELEGRAM_BOT_TOKEN).toBe("123456:ABC-def");
    expect(m.serverEnv().TELEGRAM_BOT_USERNAME).toBe("apago_test_bot");
  });

  it("называет неверные переменные, но не их значения", async () => {
    const m = await load({ ...good, TELEGRAM_BOT_TOKEN: "Use this token: 123456:SECRETVALUE", CRON_SECRET: "short" });
    expect(m.invalidEnvNames()).toEqual(["CRON_SECRET", "TELEGRAM_BOT_TOKEN"]);
    expect(() => m.serverEnv()).toThrow(/TELEGRAM_BOT_TOKEN/);
    expect(() => m.serverEnv()).not.toThrow(/SECRETVALUE/);
  });

  it("без APP_BASE_URL берёт домен Vercel", async () => {
    const m = await load({ ...good, APP_BASE_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "apago.vercel.app" });
    expect(m.serverEnv().APP_BASE_URL).toBe("https://apago.vercel.app");
  });
});
