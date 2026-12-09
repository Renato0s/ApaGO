import Link from "next/link";
import { RoleSwitcher } from "@/components/role-switcher";
import { requireRole } from "@/lib/auth";
import { ru } from "@/messages/ru";

// Боковое меню на ноутбуке, сверху на телефоне. Пункты появляются по мере готовности этапов.
const NAV = [
  { href: "/admin", label: ru.nav.adminSummary },
  { href: "/admin/people", label: ru.nav.adminPeople },
  { href: "/admin/settings", label: ru.nav.adminSettings },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const profile = await requireRole("admin");
  return (
    <div className="flex w-full flex-1 flex-col md:flex-row">
      <nav aria-label="Меню администратора" className="border-b border-card bg-card md:w-60 md:border-b-0 md:border-r">
        <p className="px-4 pt-4 font-heading text-lg">{ru.app.name}</p>
        <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="flex min-h-12 items-center rounded-[12px] px-3 hover:bg-page">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="p-3">
          <RoleSwitcher roles={profile.roles} current="admin" />
        </div>
        <form action="/api/auth/logout" method="post" className="p-3">
          <button type="submit" className="min-h-12 w-full rounded-[12px] border-2 border-accent font-semibold text-accent">
            {ru.profile.logout}
          </button>
        </form>
      </nav>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
