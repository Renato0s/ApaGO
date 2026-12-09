import { SessionList } from "@/components/session-list";
import { StaffShell } from "@/components/staff-shell";
import { ScreenTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { upcomingVisibleSessions } from "@/lib/sessions";
import { ru } from "@/messages/ru";

export default async function Page() {
  const profile = await requireRole("venue_operator");
  const sessions = await upcomingVisibleSessions();
  return (
    <StaffShell profile={profile} role="venue_operator">
      <ScreenTitle>{ru.venue.title}</ScreenTitle>
      <SessionList sessions={sessions} empty={ru.venue.empty} />
    </StaffShell>
  );
}
