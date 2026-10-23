// The shop runs on Sri Lanka time (UTC+05:30, no daylight saving),
// whatever timezone the server or phone is in.
const OFFSET_MS = 330 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Start of the Sri Lanka day containing `ms`, as a UTC timestamp */
export function dayStart(ms: number): number {
  return Math.floor((ms + OFFSET_MS) / DAY) * DAY - OFFSET_MS;
}

/** Start of the Sri Lanka month containing `ms` */
export function monthStart(ms: number): number {
  const d = new Date(ms + OFFSET_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - OFFSET_MS;
}

export function nextMonthStart(ms: number): number {
  const d = new Date(ms + OFFSET_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - OFFSET_MS;
}

/** "2026-10-23" for a timestamp (Sri Lanka date) */
export function toDateKey(ms: number): string {
  const d = new Date(ms + OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** "2026-10" */
export function toMonthKey(ms: number): string {
  return toDateKey(ms).slice(0, 7);
}

/** Parse "2026-10-23" as the start of that Sri Lanka day */
export function fromDateKey(key: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) - OFFSET_MS;
}

/** Parse "2026-10" as the start of that Sri Lanka month */
export function fromMonthKey(key: string): number | null {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, 1) - OFFSET_MS;
}

export function formatDate(ms: number): string {
  const d = new Date(ms + OFFSET_MS);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatMonth(ms: number): string {
  const d = new Date(ms + OFFSET_MS);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatTime(ms: number): string {
  const d = new Date(ms + OFFSET_MS);
  let h = d.getUTCHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(d.getUTCMinutes()).padStart(2, "0")} ${ampm}`;
}

export function formatDateTime(ms: number): string {
  return `${formatDate(ms)}, ${formatTime(ms)}`;
}

export { DAY };

/** The time of the current request. Server pages render fresh on every request, so this is safe there. */
export function requestTime(): number {
  return Date.now();
}
