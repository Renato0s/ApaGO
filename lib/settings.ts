import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Предел возраста подписи Telegram (по умолчанию 60 минут) хранится в настройках.
export async function telegramAuthMaxAgeSec(): Promise<number> {
  const { data } = await supabaseAdmin()
    .from("settings")
    .select("value")
    .eq("key", "telegram_auth_max_age_min")
    .maybeSingle();
  const minutes = Number(data?.value);
  return (Number.isFinite(minutes) && minutes > 0 ? minutes : 60) * 60;
}
