import "server-only";
import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

// Клиент с ключом service_role. Только сервер, только для служебных функций
// (вход, вебхук бота, планировщик). Обходит RLS, поэтому данные людей здесь не читаем без нужды.
export function supabaseAdmin() {
  const env = serverEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
