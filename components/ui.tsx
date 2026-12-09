import type { ReactNode } from "react";

export function ScreenTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl text-ink mb-4">{children}</h1>;
}

export function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-[12px] bg-card border border-card p-4">{children}</div>;
}

// Пустое состояние: что происходит и что делать дальше (раздел 7).
export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="rounded-[12px] bg-card p-6 text-center">
      <p className="text-ink">{text}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

// Скелетон вместо крутящегося колеса.
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Загрузка">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-20 rounded-[12px] bg-card motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

export function PrimaryButton({ children, type = "button", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className="min-h-12 w-full rounded-[12px] bg-accent px-4 text-white font-semibold disabled:opacity-60"
      {...rest}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, type = "button", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className="min-h-12 w-full rounded-[12px] border-2 border-accent px-4 text-accent font-semibold disabled:opacity-60"
      {...rest}
    >
      {children}
    </button>
  );
}
