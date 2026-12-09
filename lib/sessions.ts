import "server-only";
import type { SessionRow } from "@/components/session-list";
import { supabaseServer } from "@/lib/supabase/server";

// Ближайшие занятия, которые этому человеку разрешено видеть. Какие именно, решает RLS.
export async function upcomingVisibleSessions(days = 14): Promise<SessionRow[]> {
  const supabase = await supabaseServer();
  const from = new Date(Date.now() - 6 * 3600_000);
  const until = new Date(Date.now() + days * 24 * 3600_000);
  const { data, error } = await supabase
    .from("class_sessions")
    .select("id, title, starts_at, duration_min, status, venues(name)")
    .gte("starts_at", from.toISOString())
    .lt("starts_at", until.toISOString())
    .order("starts_at")
    .limit(100)
    .overrideTypes<SessionRow[], { merge: false }>();
  if (error) throw new Error("sessions_load_failed");
  return data ?? [];
}
