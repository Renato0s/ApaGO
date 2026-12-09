import { ScreenTitle } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";
import { ru } from "@/messages/ru";
import { BotPanel } from "./bot-panel";

// На этапе 1 только просмотр. Редактирование с записью в журнал готово в базе (update_setting),
// экран правки появится на этапе 6.
export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  const flash = (await searchParams).bot;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("settings").select("key, value, status_note").order("key");
  if (error) throw new Error("settings_load_failed");
  return (
    <div className="max-w-3xl">
      <ScreenTitle>{ru.admin.settings}</ScreenTitle>
      <BotPanel flash={typeof flash === "string" ? flash : undefined} />
      <table className="w-full border-collapse overflow-hidden rounded-[12px] bg-white text-left">
        <thead className="bg-card">
          <tr>
            <th scope="col" className="p-3">{ru.admin.settingKey}</th>
            <th scope="col" className="p-3">{ru.admin.settingValue}</th>
            <th scope="col" className="p-3">{ru.admin.settingNote}</th>
          </tr>
        </thead>
        <tbody>
          {(data ?? []).map((s) => (
            <tr key={s.key} className="border-t border-card">
              <td className="p-3 font-mono text-sm">{s.key}</td>
              <td className="p-3">{JSON.stringify(s.value)}</td>
              <td className="p-3 text-muted">{s.status_note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
