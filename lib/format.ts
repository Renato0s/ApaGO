// Единственное место, где работают с часовым поясом и деньгами (раздел 8, правило 5).
export const TIME_ZONE = "Asia/Bishkek";

const dayFmt = new Intl.DateTimeFormat("ru-RU", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "long",
});
const timeFmt = new Intl.DateTimeFormat("ru-RU", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const moneyFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });

/** «вт, 12 мая» */
export function formatDay(date: Date): string {
  return dayFmt.format(date);
}

/** «10:00» */
export function formatTime(date: Date): string {
  return timeFmt.format(date);
}

/** «вт, 12 мая, 10:00–12:00» */
export function formatSessionTime(startsAt: Date, durationMin: number): string {
  const end = new Date(startsAt.getTime() + durationMin * 60_000);
  return `${formatDay(startsAt)}, ${formatTime(startsAt)}–${formatTime(end)}`;
}

/** Календарный день по Бишкеку в виде 2026-05-12: для группировки расписания по дням. */
export function bishkekDateKey(date: Date): string {
  return dateKeyFmt.format(date);
}

/** «3 600 сом». Только целые сомы. */
export function formatMoney(kgs: number): string {
  if (!Number.isInteger(kgs)) {
    throw new Error(`Сумма должна быть целым числом сомов, получено ${kgs}`);
  }
  return `${moneyFmt.format(kgs)} сом`;
}
