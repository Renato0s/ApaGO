import { NextResponse } from "next/server";
import { invalidEnvNames } from "@/lib/env";

export const dynamic = "force-dynamic";

// Проверка настройки после деплоя. Показывает только имена неверных переменных.
// Имена и так есть в .env.example, значения сюда не попадают.
export function GET() {
  const invalid = invalidEnvNames();
  return NextResponse.json({ ok: invalid.length === 0, invalid }, { headers: { "cache-control": "no-store" } });
}
