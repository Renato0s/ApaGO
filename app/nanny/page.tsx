import { SessionList } from "@/components/session-list";
import { StaffShell } from "@/components/staff-shell";
import { ScreenTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { upcomingVisibleSessions } from "@/lib/sessions";
import { ru } from "@/messages/ru";

export default async function Page() {
  const profile = await requireRole("nanny");
  const sessions = await upcomingVisibleSessions();
  return (
    <StaffShell profile={profile} role="nanny">
      <ScreenTitle>{ru.nanny.title}</ScreenTitle>
      <SessionList sessions={sessions} empty={ru.nanny.empty} />
    </StaffShell>
  );
}
