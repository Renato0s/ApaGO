import { EmptyState, ScreenTitle } from "@/components/ui";
import { bishkekDateKey, formatDay, formatSessionTime } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";
import { ru } from "@/messages/ru";

type Row = {
  id: string;
  title: string;
  starts_at: string;
  duration_min: number;
  venues: { name: string; address: string } | null;
};

// Расписание на 14 дней вперёд. Черновики мама не видит: это обеспечивает RLS, а не фильтр здесь.
export default async function SchedulePage() {
  const supabase = await supabaseServer();
  const now = new Date();
  const until = new Date(now.getTime() + 14 * 24 * 3600_000);
  const { data, error } = await supabase
    .from("class_sessions")
    .select("id, title, starts_at, duration_min, venues(name, address)")
    .eq("status", "open")
    .gte("starts_at", now.toISOString())
    .lt("starts_at", until.toISOString())
    .order("starts_at")
    .limit(100)
    .overrideTypes<Row[], { merge: false }>();

  if (error) throw new Error("schedule_load_failed");
  const sessions = data ?? [];

  const byDay = new Map<string, Row[]>();
  for (const s of sessions) {
    const key = bishkekDateKey(new Date(s.starts_at));
    byDay.set(key, [...(byDay.get(key) ?? []), s]);
  }

  return (
    <main>
      <ScreenTitle>{ru.schedule.title}</ScreenTitle>
      {sessions.length === 0 ? (
        <EmptyState text={ru.schedule.empty} />
      ) : (
        <div className="space-y-6">
          {[...byDay.entries()].map(([day, items]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="mb-2 text-xl">
                {formatDay(new Date(items[0].starts_at))}
              </h2>
              <ul className="space-y-3">
                {items.map((s) => (
                  <li key={s.id} className="rounded-[12px] bg-card p-4">
                    <p className="font-semibold">{s.title}</p>
                    <p>{formatSessionTime(new Date(s.starts_at), s.duration_min)}</p>
                    {s.venues && (
                      <p className="text-muted">
                        {s.venues.name}, {s.venues.address}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
