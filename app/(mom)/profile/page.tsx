import { ScreenTitle, SecondaryButton } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { ru } from "@/messages/ru";

export default async function ProfilePage() {
  const profile = (await getProfile())!;
  return (
    <main className="space-y-6">
      <ScreenTitle>{ru.profile.title}</ScreenTitle>
      <p className="text-xl">{profile.first_name}</p>
      <div>
        <p className="font-semibold">{ru.profile.phone}</p>
        <p>{profile.has_phone ? ru.profile.phoneSet : ru.profile.phoneMissing}</p>
      </div>
      {profile.bot_blocked && (
        <p role="status" className="rounded-[12px] bg-card p-4">
          {ru.profile.botBlocked}
        </p>
      )}
      <form action="/api/auth/logout" method="post">
        <SecondaryButton type="submit">{ru.profile.logout}</SecondaryButton>
      </form>
    </main>
  );
}
