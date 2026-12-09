import "server-only";
import { z } from "zod";

// Серверные переменные. Ни одна из них не начинается с NEXT_PUBLIC_, в браузер они не попадают.
const serverSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[\w-]+$/),
  TELEGRAM_BOT_USERNAME: z.string().min(3),
  TELEGRAM_WEBHOOK_SECRET: z.string().regex(/^[A-Za-z0-9_-]{32,256}$/),
  ADMIN_TELEGRAM_ID: z.coerce.number().int().positive().optional(),
  CRON_SECRET: z.string().min(32),
  // Можно не задавать: на Vercel берётся адрес основного домена проекта.
  APP_BASE_URL: z.url().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
});

export type ServerEnv = Omit<z.infer<typeof serverSchema>, "APP_BASE_URL" | "VERCEL_PROJECT_PRODUCTION_URL"> & {
  APP_BASE_URL: string;
};

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverSchema.safeParse(process.env);
    if (!parsed.success) {
      const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      // Значения не печатаем, только имена переменных.
      throw new Error(`Не заданы или неверны переменные окружения: ${names}`);
    }
    const { VERCEL_PROJECT_PRODUCTION_URL: vercelHost, ...rest } = parsed.data;
    const base = rest.APP_BASE_URL ?? (vercelHost ? `https://${vercelHost}` : null);
    if (!base) throw new Error("Не задана переменная окружения: APP_BASE_URL");
    cached = { ...rest, APP_BASE_URL: base.replace(/\/+$/, "") };
  }
  return cached;
}
