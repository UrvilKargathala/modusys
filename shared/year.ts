import { asPoStatus, isDeliveryDone } from "./purchase-order";

export function yearOf(value: string | null | undefined): number | null {
  const text = (value ?? "").trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return Number(text.slice(0, 4));
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getFullYear();
}

export function recordYear(...dates: (string | null | undefined)[]): number | null {
  for (const d of dates) {
    const y = yearOf(d);
    if (y !== null) return y;
  }
  return null;
}

export function showsInYear(recordedIn: number | null, open: boolean, year: number, currentYear: number): boolean {
  if (recordedIn === null) return true;
  if (recordedIn === year) return true;
  return open && year === currentYear && recordedIn < year;
}

export const isQuoteOpen = (status: string) => status !== "completed" && status !== "cancelled";

export const isOrderOpen = (status: string) => asPoStatus(status) !== "delivered" && !isDeliveryDone(status);

export function quoteShowsInYear(q: { date?: string; createdAt?: string; status: string }, year: number, currentYear: number): boolean {
  return showsInYear(recordYear(q.date, q.createdAt), isQuoteOpen(q.status), year, currentYear);
}

export function orderShowsInYear(o: { poDate?: string; createdAt?: string; status: string }, year: number, currentYear: number): boolean {
  return showsInYear(recordYear(o.poDate, o.createdAt), isOrderOpen(o.status), year, currentYear);
}

export function yearList(recordYears: (number | null)[], currentYear: number): number[] {
  let first = currentYear;
  for (const y of recordYears) if (y !== null && y < first && y > 1999) first = y;
  const out: number[] = [];
  for (let y = currentYear; y >= first; y--) out.push(y);
  return out;
}
