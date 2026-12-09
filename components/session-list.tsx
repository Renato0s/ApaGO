import { EmptyState } from "@/components/ui";
import { formatSessionTime } from "@/lib/format";

export type SessionRow = {
  id: string;
  title: string;
  starts_at: string;
  duration_min: number;
  status: string;
  venues: { name: string } | null;
};

export function SessionList({ sessions, empty }: { sessions: SessionRow[]; empty: string }) {
  if (sessions.length === 0) return <EmptyState text={empty} />;
  return (
    <ul className="space-y-3">
      {sessions.map((s) => (
        <li key={s.id} className="rounded-[12px] bg-card p-4">
          <p className="font-semibold">{s.title}</p>
          <p>{formatSessionTime(new Date(s.starts_at), s.duration_min)}</p>
          {s.venues && <p className="text-muted">{s.venues.name}</p>}
        </li>
      ))}
    </ul>
  );
}
