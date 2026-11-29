// Plain "YYYY-MM-DD" date helpers (Indian time), matching the backend's. A night is the date you sleep there.
const DAY = 86_400_000;

const toUtc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => fromUtc(toUtc(d) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY);
export const monthStart = (d: string) => d.slice(0, 8) + "01";
export const monthLength = (d: string) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();

/** Today in India, and how far through the day it is (0 to 1). */
export function nowIst() {
  const ms = Date.now() + 5.5 * 3_600_000;
  const date = fromUtc(ms);
  return { date, part: (ms - toUtc(date)) / DAY };
}

export const fmt = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(toUtc(d)).toLocaleDateString("en-IN", { ...opts, timeZone: "UTC" });
export const weekday = (d: string) => new Date(toUtc(d)).getUTCDay();
export const isWeekend = (d: string) => weekday(d) === 0 || weekday(d) === 6;

/** "Today", "Tomorrow", "In 3 days", "Yesterday" or "3 days ago". */
export function relative(d: string, today: string) {
  const n = daysBetween(today, d);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return n > 0 ? `In ${n} days` : `${-n} days ago`;
}
