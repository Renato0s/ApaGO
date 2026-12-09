import Link from "next/link";
import { CalendarDays, UserRound } from "lucide-react";
import { ru } from "@/messages/ru";

// Нижняя панель мамы. «Мои брони» и «Дети» появятся на этапе 2, пустых пунктов не показываем.
export function MomNav() {
  const items = [
    { href: "/schedule", label: ru.nav.schedule, Icon: CalendarDays },
    { href: "/profile", label: ru.nav.profile, Icon: UserRound },
  ];
  return (
    <nav aria-label="Основное меню" className="fixed bottom-0 inset-x-0 border-t border-card bg-page">
      <ul className="mx-auto flex max-w-xl">
        {items.map(({ href, label, Icon }) => (
          <li key={href} className="flex-1">
            <Link href={href} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm text-ink">
              <Icon aria-hidden="true" size={22} />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
