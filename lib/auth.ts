import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseServer } from "@/lib/supabase/server";

export type Role = "mom" | "nanny" | "trainer" | "venue_operator" | "admin";

export type Profile = {
  id: string;
  first_name: string;
  has_phone: boolean;
  bot_blocked: boolean;
  roles: Role[];
};

export const ROLE_HOME: Record<Role, string> = {
  mom: "/schedule",
  nanny: "/nanny",
  trainer: "/trainer",
  venue_operator: "/venue",
  admin: "/admin",
};

export const ACTIVE_ROLE_COOKIE = "apago_role";

// Профиль берётся из базы функцией my_profile(), роли только из user_roles.
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) return null;
  const { data, error } = await supabase.rpc("my_profile");
  if (error || !data) return null;
  return data as Profile;
});

export async function requireRole(role: Role): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (!profile.roles.includes(role)) redirect("/forbidden");
  return profile;
}

export async function activeRole(profile: Profile): Promise<Role> {
  const store = await cookies();
  const wanted = store.get(ACTIVE_ROLE_COOKIE)?.value as Role | undefined;
  if (wanted && profile.roles.includes(wanted)) return wanted;
  // Порядок по умолчанию: сотрудник сначала видит рабочий раздел.
  const order: Role[] = ["admin", "nanny", "trainer", "venue_operator", "mom"];
  return order.find((r) => profile.roles.includes(r)) ?? "mom";
}
