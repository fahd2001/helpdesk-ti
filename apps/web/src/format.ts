const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** « 2 h 14 », « 45 min », « 3 j 4 h ». */
export function duration(ms: number): string {
  const a = Math.abs(ms);
  if (a < HOUR) return `${Math.max(1, Math.round(a / MIN))} min`;
  if (a < DAY) {
    const h = Math.floor(a / HOUR);
    const m = Math.round((a % HOUR) / MIN);
    return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
  }
  const d = Math.floor(a / DAY);
  const h = Math.round((a % DAY) / HOUR);
  return h ? `${d} j ${h} h` : `${d} j`;
}

export function ago(iso: string, now = Date.now()): string {
  const ms = now - Date.parse(iso);
  return ms < MIN ? "à l'instant" : `il y a ${duration(ms)}`;
}

const dateFmt = new Intl.DateTimeFormat("fr-CA", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
export const dateTime = (iso: string) => dateFmt.format(new Date(iso));

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
