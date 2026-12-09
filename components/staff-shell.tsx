import type { ReactNode } from "react";
import { RoleSwitcher } from "@/components/role-switcher";
import type { Profile, Role } from "@/lib/auth";
import { ru } from "@/messages/ru";

export function StaffShell({ profile, role, children }: { profile: Profile; role: Role; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-xl flex-1 px-4 py-4 text-lg">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          {ru.roles[role]} · {profile.first_name}
        </p>
        <RoleSwitcher roles={profile.roles} current={role} />
      </header>
      {children}
      <form action="/api/auth/logout" method="post" className="mt-10">
        <button type="submit" className="min-h-14 w-full rounded-[12px] border-2 border-accent font-semibold text-accent">
          {ru.profile.logout}
        </button>
      </form>
    </div>
  );
}
