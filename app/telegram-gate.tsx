"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PrimaryButton, Skeleton } from "@/components/ui";
import { ru } from "@/messages/ru";

type TelegramWebApp = { initData: string; ready: () => void; expand: () => void };
declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

type Mode = "loading" | "browser" | "error" | "disabled";

export function TelegramGate({ botUsername, initialError }: { botUsername: string; initialError?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialError ? "error" : "loading");
  const widgetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialError) return;
    const tg = window.Telegram?.WebApp;
    if (tg?.initData) {
      tg.ready();
      tg.expand();
      // Состояние уже «loading», setState только в колбэках ответа.
      fetch("/api/auth/telegram", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData: tg.initData }),
      })
        .then((res) => {
          if (res.ok) router.replace("/home");
          else setMode(res.status === 403 ? "disabled" : "error");
        })
        .catch(() => setMode("error"));
      return;
    }
    // Не в Telegram: показываем вход для браузера после первого кадра.
    const id = window.setTimeout(() => setMode("browser"), 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Виджет Telegram Login для входа с компьютера (решение по вопросу 9).
  useEffect(() => {
    if (mode !== "browser" || !botUsername || !widgetRef.current) return;
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.setAttribute("data-telegram-login", botUsername);
    s.setAttribute("data-size", "large");
    s.setAttribute("data-auth-url", "/api/auth/widget");
    s.setAttribute("data-request-access", "write");
    widgetRef.current.replaceChildren(s);
  }, [mode, botUsername]);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-10">
      <h1 className="text-2xl mb-2">{ru.app.name}</h1>
      <p className="text-muted mb-8">{ru.app.tagline}</p>

      {mode === "loading" && (
        <div>
          <p className="mb-4">{ru.gate.loading}</p>
          <Skeleton rows={2} />
        </div>
      )}

      {mode === "browser" && (
        <div className="space-y-6">
          <p>{ru.gate.openInTelegram}</p>
          {botUsername && (
            <a
              href={`https://t.me/${botUsername}`}
              className="flex min-h-12 items-center justify-center rounded-[12px] bg-accent px-4 font-semibold text-white"
            >
              {ru.gate.openBot}
            </a>
          )}
          <p className="text-muted">{ru.gate.orLoginWidget}</p>
          <div ref={widgetRef} />
        </div>
      )}

      {mode === "error" && (
        <div role="alert" className="space-y-4">
          <p>{ru.gate.authFailed}</p>
          <PrimaryButton onClick={() => window.location.replace("/")}>{ru.gate.retry}</PrimaryButton>
        </div>
      )}

      {mode === "disabled" && (
        <p role="alert" className="text-alarm">
          {ru.gate.disabled}
        </p>
      )}
    </main>
  );
}
