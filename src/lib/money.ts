// Money is kept in cents. These helpers are safe on both server and browser
// and format the same way in both (no locale differences).

export function formatMoney(cents: number, withSymbol = true): string {
  const negative = cents < 0;
  const abs = Math.round(Math.abs(cents));
  const rupees = Math.floor(abs / 100);
  const c = abs % 100;
  const grouped = rupees.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const out = `${grouped}.${c.toString().padStart(2, "0")}`;
  return `${negative ? "-" : ""}${withSymbol ? "Rs " : ""}${out}`;
}

/** Parse user input like "1,250.5" into cents. Returns null if invalid. */
export function parseMoney(input: unknown): number | null {
  if (typeof input === "number") return Number.isFinite(input) ? Math.round(input * 100) : null;
  if (typeof input !== "string") return null;
  const clean = input.replace(/[,\s]/g, "").replace(/^rs\.?/i, "");
  if (clean === "") return null;
  if (!/^-?\d*(\.\d{0,2})?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Cents -> plain number string for form inputs, e.g. 12550 -> "125.50" */
export function centsToInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  return (cents / 100).toFixed(2).replace(/\.00$/, "");
}

export function formatQty(qty: number): string {
  const r = Math.round(qty * 1000) / 1000;
  return Number.isInteger(r) ? r.toString() : r.toString();
}

export function parseQty(input: unknown): number | null {
  const s = typeof input === "number" ? String(input) : typeof input === "string" ? input.trim() : "";
  if (s === "" || !/^-?\d*(\.\d{0,3})?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** qty × unit price in cents, rounded to the nearest cent */
export function lineTotal(qty: number, unitPrice: number): number {
  return Math.round(qty * unitPrice);
}

/** plural(1, "bill") -> "1 bill", plural(3, "bill") -> "3 bills" */
export function plural(n: number, word: string, many = word + "s"): string {
  return `${n} ${n === 1 ? word : many}`;
}
