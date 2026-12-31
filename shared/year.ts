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

export const isQuoteOpen = (status: string) => status !== "completed" && status !== "cancelled";

export const isOrderOpen = (status: string) => asPoStatus(status) !== "delivered" && !isDeliveryDone(status);

export function showsThroughYears(recordedIn: number | null, lastYear: number, year: number, memberOk: boolean): boolean {
  if (recordedIn === null) return true;
  if (recordedIn === year) return true;
  return year > recordedIn && year <= lastYear && memberOk;
}

type MemberCheck = (id: string) => boolean;

export function quoteShowsInYear(q: { date?: string; createdAt?: string; updatedAt?: string; status: string; customerId?: string | null }, year: number, currentYear: number, customerIn?: MemberCheck): boolean {
  const recordedIn = recordYear(q.date, q.createdAt);
  const lastYear = isQuoteOpen(q.status) ? currentYear : Math.max(recordedIn ?? 0, yearOf(q.updatedAt) ?? 0);
  return showsThroughYears(recordedIn, lastYear, year, !q.customerId || !customerIn || customerIn(q.customerId));
}

export function orderShowsInYear(
  o: { poDate?: string; createdAt?: string; status: string; customerId?: string | null; material?: { statusLog?: { date: string }[] } },
  year: number,
  currentYear: number,
  customerIn?: MemberCheck
): boolean {
  const recordedIn = recordYear(o.poDate, o.createdAt);
  const log = o.material?.statusLog ?? [];
  const lastYear = isOrderOpen(o.status) ? currentYear : Math.max(recordedIn ?? 0, yearOf(log[log.length - 1]?.date) ?? 0);
  return showsThroughYears(recordedIn, lastYear, year, !o.customerId || !customerIn || customerIn(o.customerId));
}

export function requirementOrderShowsInYear(ro: { createdAt?: string }, quote: Parameters<typeof quoteShowsInYear>[0] | undefined, year: number, currentYear: number, customerIn?: MemberCheck): boolean {
  if (quote) return quoteShowsInYear(quote, year, currentYear, customerIn);
  const recordedIn = yearOf(ro.createdAt);
  return recordedIn === null || recordedIn === year;
}

export function memberCheck(records: { id: string; createdAt?: string }[], carried: readonly string[] | undefined, year: number): MemberCheck {
  const createdIn = new Map(records.map((r) => [r.id, yearOf(r.createdAt)]));
  const added = new Set(carried ?? []);
  return (id) => {
    if (!createdIn.has(id)) return true;
    const y = createdIn.get(id) ?? null;
    return y === null || y === year || (y < year && added.has(id));
  };
}

export const CLOSED_CUSTOMER_STAGES = ["site-completed", "cancel-order"];

export const isCustomerOpen = (stage: string) => !CLOSED_CUSTOMER_STAGES.includes(stage);

export type CarryInput = {
  customers: { id: string; createdAt?: string; stage: string; architectId?: string | null }[];
  architects: { id: string; createdAt?: string }[];
  quotes: { customerId?: string | null; architectId?: string | null; status: string }[];
  orders: { customerId?: string | null; status: string }[];
  carried: { customers: readonly string[]; architects: readonly string[] };
};

export function carryCandidates(input: CarryInput, toYear: number) {
  const alreadyCustomer = memberCheck(input.customers, input.carried.customers, toYear);
  const alreadyArchitect = memberCheck(input.architects, input.carried.architects, toYear);
  const customers = input.customers.filter((c) => {
    const y = yearOf(c.createdAt);
    return y !== null && y < toYear && !alreadyCustomer(c.id);
  });
  const architects = input.architects.filter((a) => {
    const y = yearOf(a.createdAt);
    return y !== null && y < toYear && !alreadyArchitect(a.id);
  });
  const openWork = new Set<string>();
  for (const q of input.quotes) if (q.customerId && isQuoteOpen(q.status)) openWork.add(q.customerId);
  for (const o of input.orders) if (o.customerId && isOrderOpen(o.status)) openWork.add(o.customerId);
  const tickedCustomers = customers.filter((c) => isCustomerOpen(c.stage) || openWork.has(c.id)).map((c) => c.id);
  return { customers: customers.map((c) => c.id), architects: architects.map((a) => a.id), tickedCustomers, tickedArchitects: linkedArchitects(input, tickedCustomers, architects.map((a) => a.id)) };
}

export function linkedArchitects(input: Pick<CarryInput, "customers" | "quotes">, customerIds: readonly string[], among: readonly string[]): string[] {
  const picked = new Set(customerIds);
  const linked = new Set<string>();
  for (const c of input.customers) if (picked.has(c.id) && c.architectId) linked.add(c.architectId);
  for (const q of input.quotes) if (q.customerId && picked.has(q.customerId) && q.architectId) linked.add(q.architectId);
  return among.filter((id) => linked.has(id));
}

export function yearList(recordYears: (number | null)[], currentYear: number): number[] {
  let first = currentYear;
  for (const y of recordYears) if (y !== null && y < first && y > 1999) first = y;
  const out: number[] = [];
  for (let y = currentYear; y >= first; y--) out.push(y);
  return out;
}
