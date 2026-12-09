import { MomNav } from "@/components/mom-nav";
import { RoleSwitcher } from "@/components/role-switcher";
import { requireRole } from "@/lib/auth";

export default async function MomLayout({ children }: LayoutProps<"/">) {
  const profile = await requireRole("mom");
  return (
    <div className="mx-auto w-full max-w-xl flex-1 px-4 pb-24 pt-4">
      <div className="mb-4 flex justify-end">
        <RoleSwitcher roles={profile.roles} current="mom" />
      </div>
      {children}
      <MomNav />
    </div>
  );
}
