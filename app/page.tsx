import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { TelegramGate } from "./telegram-gate";

export default async function EntryPage({ searchParams }: PageProps<"/">) {
  if (await getProfile()) redirect("/home");
  const { error } = await searchParams;
  return (
    <TelegramGate
      botUsername={process.env.TELEGRAM_BOT_USERNAME ?? ""}
      initialError={typeof error === "string" ? error : undefined}
    />
  );
}
