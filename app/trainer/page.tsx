import { SessionList } from "@/components/session-list";
import { StaffShell } from "@/components/staff-shell";
import { ScreenTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { upcomingVisibleSessions } from "@/lib/sessions";
import { ru } from "@/messages/ru";

export default async function Page() {
  const profile = await requireRole("trainer");
  const sessions = await upcomingVisibleSessions();
  return (
    <StaffShell profile={profile} role="trainer">
      <ScreenTitle>{ru.trainer.title}</ScreenTitle>
      <SessionList sessions={sessions} empty={ru.trainer.empty} />
    </StaffShell>
  );
}
