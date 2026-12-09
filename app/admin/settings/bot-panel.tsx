import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { getWebhookInfo, setupBot, webhookUrl } from "@/lib/telegram/bot";
import { ru, t } from "@/messages/ru";

// Подключение бота из админки: вебхук с секретом, кнопка меню и команды.
// Секреты остаются на сервере, в браузер уходит только результат.
async function connectBot() {
  "use server";
  await requireRole("admin");
  const result = await setupBot(ru.bot.menuButton, [
    { command: "start", description: ru.bot.commandStart },
    { command: "help", description: ru.bot.commandHelp },
  ]);
  const supabase = await supabaseServer();
  await supabase.rpc("record_admin_event", {
    p_action: "bot.setup",
    p_details: {
      webhook: result.webhook,
      menu: result.menu,
      commands: result.commands,
      url: webhookUrl(),
      errors: result.errors.map((e) => e.slice(0, 200)),
    },
  });
  const ok = result.errors.length === 0;
  redirect(`/admin/settings?bot=${ok ? "ok" : encodeURIComponent(result.errors.join("; ").slice(0, 200))}`);
}

// Текст ошибки приходит через адресную строку, поэтому показываем только похожее на ответ Telegram.
const SAFE_FLASH = /^[\w .,:;'"()/-]{1,200}$/;

export async function BotPanel({ flash: rawFlash }: { flash?: string }) {
  const flash = rawFlash && SAFE_FLASH.test(rawFlash) ? rawFlash : undefined;
  const info = await getWebhookInfo();
  const expected = webhookUrl();
  let status: string;
  if (!info.ok) status = ru.admin.botUnreachable;
  else if (info.result.url === expected) status = ru.admin.botWebhookOn;
  else if (info.result.url) status = t(ru.admin.botWebhookOther, { url: info.result.url });
  else status = ru.admin.botWebhookOff;

  return (
    <section className="mb-8 rounded-[12px] border border-card bg-white p-4" aria-labelledby="bot-title">
      <h2 id="bot-title" className="mb-2 font-heading text-xl">{ru.admin.botTitle}</h2>
      <p className="mb-1">{status}</p>
      <p className="mb-1 text-muted">
        {ru.admin.botAddress}: <span className="font-mono text-sm">{expected}</span>
      </p>
      {info.ok && info.result.pending_update_count > 0 ? (
        <p className="mb-1 text-muted">{t(ru.admin.botPending, { count: info.result.pending_update_count })}</p>
      ) : null}
      {info.ok && info.result.last_error_message ? (
        <p className="mb-1 text-alarm">{t(ru.admin.botLastError, { text: info.result.last_error_message })}</p>
      ) : null}
      {flash === "ok" ? <p className="mb-2 text-success" role="status">{ru.admin.botConnected}</p> : null}
      {flash && flash !== "ok" ? (
        <p className="mb-2 text-alarm" role="alert">{t(ru.admin.botFailed, { text: flash })}</p>
      ) : null}
      <form action={connectBot}>
        <button type="submit" className="mt-2 min-h-12 rounded-[12px] bg-accent px-4 font-semibold text-white">
          {ru.admin.botConnect}
        </button>
      </form>
    </section>
  );
}
