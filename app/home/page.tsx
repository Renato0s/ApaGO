import { redirect } from "next/navigation";
import { activeRole, getProfile, ROLE_HOME } from "@/lib/auth";

export default async function HomeRedirect() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  redirect(ROLE_HOME[await activeRole(profile)]);
}
