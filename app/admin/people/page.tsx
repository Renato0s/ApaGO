import { revalidatePath } from "next/cache";
import { EmptyState, ScreenTitle } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { ru } from "@/messages/ru";

type Person = {
  id: string;
  first_name: string;
  telegram_username: string | null;
  disabled_at: string | null;
  user_roles: { role: keyof typeof ru.roles; revoked_at: string | null }[];
};

// Временная выдача роли до этапа 5 (там появятся одноразовые приглашения).
// Право проверяет сама база: grant_role отказывает всем, кроме админа, и пишет в журнал.
async function grantStaffRole(formData: FormData) {
  "use server";
  await requireRole("admin");
  const userId = String(formData.get("user_id") ?? "");
  const role = String(formData.get("role") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(userId) || !["nanny", "trainer"].includes(role)) return;
  const supabase = await supabaseServer();
  await supabase.rpc("grant_role", { p_user_id: userId, p_role: role, p_venue_id: null });
  revalidatePath("/admin/people");
}

export default async function PeoplePage({ searchParams }: PageProps<"/admin/people">) {
  const page = Math.max(0, Number((await searchParams).page ?? 0) || 0);
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("users")
    .select("id, first_name, telegram_username, disabled_at, user_roles(role, revoked_at)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(page * 20, page * 20 + 19)
    .overrideTypes<Person[], { merge: false }>();
  if (error) throw new Error("people_load_failed");
  const people = data ?? [];

  return (
    <div className="max-w-3xl">
      <ScreenTitle>{ru.admin.people}</ScreenTitle>
      {people.length === 0 ? (
        <EmptyState text={ru.admin.notYet} />
      ) : (
        <ul className="divide-y divide-card rounded-[12px] border border-card bg-white">
          {people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span>
                {p.first_name}
                {p.telegram_username ? <span className="text-muted"> @{p.telegram_username}</span> : null}
              </span>
              <span className="text-muted">
                {p.user_roles
                  .filter((r) => !r.revoked_at)
                  .map((r) => ru.roles[r.role])
                  .join(", ")}
              </span>
              <span className="flex gap-2">
                {(["nanny", "trainer"] as const)
                  .filter((role) => !p.user_roles.some((r) => r.role === role && !r.revoked_at))
                  .map((role) => (
                    <form key={role} action={grantStaffRole}>
                      <input type="hidden" name="user_id" value={p.id} />
                      <input type="hidden" name="role" value={role} />
                      <button type="submit" className="min-h-12 rounded-[12px] border-2 border-accent px-3 font-semibold text-accent">
                        {ru.admin.makeRole} {ru.roles[role].toLowerCase()}
                      </button>
                    </form>
                  ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
