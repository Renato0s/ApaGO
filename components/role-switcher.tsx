import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_ROLE_COOKIE, getProfile, ROLE_HOME, type Role } from "@/lib/auth";
import { ru } from "@/messages/ru";

async function switchRole(formData: FormData) {
  "use server";
  const profile = await getProfile();
  const role = formData.get("role") as Role;
  if (!profile || !profile.roles.includes(role)) redirect("/");
  (await cookies()).set(ACTIVE_ROLE_COOKIE, role, { httpOnly: true, sameSite: "lax", secure: true, path: "/" });
  redirect(ROLE_HOME[role]);
}

// Переключатель показывается, только если у человека больше одной роли.
// Права не смешиваются в интерфейсе: в каждой роли свой раздел.
export function RoleSwitcher({ roles, current }: { roles: Role[]; current: Role }) {
  if (roles.length < 2) return null;
  return (
    <form action={switchRole} className="flex items-center gap-2">
      <label htmlFor="role" className="text-sm text-muted">
        {ru.roles.switchLabel}
      </label>
      <select
        id="role"
        name="role"
        defaultValue={current}
        className="min-h-12 rounded-[12px] border border-card bg-white px-3 text-ink"
      >
        {roles.map((r) => (
          <option key={r} value={r}>
            {ru.roles[r]}
          </option>
        ))}
      </select>
      <button type="submit" className="min-h-12 rounded-[12px] border-2 border-accent px-3 text-accent font-semibold">
        OK
      </button>
    </form>
  );
}
