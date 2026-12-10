import type { StatusKey } from "./status";
import type { DateRange, TrendGranularity } from "./models/date-range";
import type { Quote } from "./models/quote";
import type { FurniturePriceItem, HardwarePriceItem } from "./models/pricing";
import { quoteRawTotal, quoteWaterfall } from "./quote-pricing";
import { supersededSubQuoteIds } from "./quote-number";

export type { DateRange, TrendGranularity };

export type DashboardKpis = {
  totalRevenue: number;
  quotedValue: number;
  totalRevenueDeltaPct: number;
  totalQuotes: number;
  activeQuotes: number;
  completedQuotes: number;
};

export type StatusDistributionDatum = { status: StatusKey; count: number };

export type TrendDatum = { label: string; quotes: number; revenue: number };

const ACTIVE_STATUSES: StatusKey[] = ["draft", "approved", "in-procurement", "in-production", "manufacturing", "dispatched", "installation"];
const ALL_STATUSES: StatusKey[] = ["draft", "approved", "in-procurement", "in-production", "manufacturing", "dispatched", "installation", "completed", "cancelled"];

function inRange(dateStr: string, range: DateRange) {
  return dateStr >= range.from && dateStr <= range.to;
}

function quoteRevenue(q: Quote, furnitureItems: FurniturePriceItem[], hardwareItems: HardwarePriceItem[]) {
  return quoteWaterfall(
    quoteRawTotal(q.units, furnitureItems, hardwareItems),
    q.markupMultiplier,
    q.specialDiscountPct,
    q.installationFreightIncluded,
    q.installationFreightCost
  ).finalOffer;
}

export const REVENUE_STATUSES: StatusKey[] = ["in-procurement", "in-production", "manufacturing", "dispatched", "installation", "completed"];

function quotedValueCounter(quotes: Quote[], furnitureItems: FurniturePriceItem[], hardwareItems: HardwarePriceItem[]) {
  const superseded = supersededSubQuoteIds(quotes);
  return (q: Quote) => (superseded.has(q.id) ? 0 : quoteRevenue(q, furnitureItems, hardwareItems));
}

function revenueCounter(quotes: Quote[], furnitureItems: FurniturePriceItem[], hardwareItems: HardwarePriceItem[]) {
  const quoted = quotedValueCounter(quotes, furnitureItems, hardwareItems);
  return (q: Quote) => (REVENUE_STATUSES.includes(q.status) ? quoted(q) : 0);
}

export function getDashboardKpis(
  quotes: Quote[],
  furnitureItems: FurniturePriceItem[],
  hardwareItems: HardwarePriceItem[],
  range: DateRange
): DashboardKpis {
  const rev = revenueCounter(quotes, furnitureItems, hardwareItems);
  const quoted = quotedValueCounter(quotes, furnitureItems, hardwareItems);
  const filtered = quotes.filter((q) => inRange(q.date, range));
  const totalRevenue = filtered.reduce((sum, q) => sum + rev(q), 0);
  const quotedValue = filtered.reduce((sum, q) => sum + quoted(q), 0);
  const activeQuotes = filtered.filter((q) => ACTIVE_STATUSES.includes(q.status as StatusKey)).length;
  const completedQuotes = filtered.filter((q) => q.status === "completed").length;

  const fromMs = new Date(range.from).getTime();
  const toMs = new Date(range.to).getTime();
  const spanMs = Math.max(1, toMs - fromMs);
  const prevRange: DateRange = {
    from: new Date(fromMs - spanMs).toISOString().slice(0, 10),
    to: new Date(fromMs - 1).toISOString().slice(0, 10),
  };
  const prevRevenue = quotes
    .filter((q) => inRange(q.date, prevRange))
    .reduce((sum, q) => sum + rev(q), 0);
  const totalRevenueDeltaPct = prevRevenue > 0 ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 : 0;

  return {
    totalRevenue,
    quotedValue,
    totalRevenueDeltaPct,
    totalQuotes: filtered.length,
    activeQuotes,
    completedQuotes,
  };
}

export function getStatusDistribution(quotes: Quote[], range: DateRange): StatusDistributionDatum[] {
  const filtered = quotes.filter((q) => inRange(q.date, range));
  return ALL_STATUSES.map((status) => ({
    status,
    count: filtered.filter((q) => q.status === status).length,
  }));
}

export type ConversionKpis = {
  conversionRatePct: number;
  leadsInPeriod: number;
  convertedLeads: number;
  avgDealSize: number;
  approvalRatePct: number;
  overdueTaskCount: number;
};

export function getConversionKpis(
  quotes: Quote[],
  leads: { receivedAt: string; customerId: string | null }[],
  tasks: { completed: boolean; dueDate: string }[],
  furnitureItems: FurniturePriceItem[],
  hardwareItems: HardwarePriceItem[],
  range: DateRange
): ConversionKpis {
  const periodLeads = leads.filter((l) => !!l.receivedAt && inRange(l.receivedAt.slice(0, 10), range));
  const convertedLeads = periodLeads.filter((l) => !!l.customerId).length;
  const conversionRatePct = periodLeads.length > 0 ? (convertedLeads / periodLeads.length) * 100 : 0;

  const superseded = supersededSubQuoteIds(quotes);
  const revenueQuotes = quotes.filter((q) => REVENUE_STATUSES.includes(q.status) && inRange(q.date, range) && !superseded.has(q.id));
  const avgDealSize =
    revenueQuotes.length > 0
      ? revenueQuotes.reduce((sum, q) => sum + quoteRevenue(q, furnitureItems, hardwareItems), 0) / revenueQuotes.length
      : 0;

  const filtered = quotes.filter((q) => inRange(q.date, range));
  const approvedCount = filtered.filter((q) => q.status !== "draft" && q.status !== "cancelled").length;
  const approvalRatePct = filtered.length > 0 ? (approvedCount / filtered.length) * 100 : 0;

  const today = new Date().toISOString().slice(0, 10);
  const overdueTaskCount = tasks.filter((t) => !t.completed && !!t.dueDate && t.dueDate < today).length;

  return { conversionRatePct, leadsInPeriod: periodLeads.length, convertedLeads, avgDealSize, approvalRatePct, overdueTaskCount };
}

export type TopCustomerDatum = { id: string; name: string; revenue: number };

export function getTopCustomersByRevenue(
  quotes: Quote[],
  customers: { id: string; name: string }[],
  furnitureItems: FurniturePriceItem[],
  hardwareItems: HardwarePriceItem[],
  range: DateRange,
  limit = 5
): TopCustomerDatum[] {
  const rev = revenueCounter(quotes, furnitureItems, hardwareItems);
  const filtered = quotes.filter((q) => inRange(q.date, range) && q.customerId);
  const byCustomer = new Map<string, number>();
  for (const q of filtered) {
    byCustomer.set(q.customerId!, (byCustomer.get(q.customerId!) ?? 0) + rev(q));
  }
  const nameMap = new Map(customers.map((c) => [c.id, c.name]));
  return [...byCustomer.entries()]
    .filter(([, revenue]) => revenue > 0)
    .map(([id, revenue]) => ({ id, name: nameMap.get(id) ?? "Unknown customer", revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export type TeamPerformanceDatum = { name: string; quotes: number; revenue: number };

export function getTeamPerformance(
  quotes: Quote[],
  users: { id: string; name: string }[],
  furnitureItems: FurniturePriceItem[],
  hardwareItems: HardwarePriceItem[],
  range: DateRange
): TeamPerformanceDatum[] {
  const rev = revenueCounter(quotes, furnitureItems, hardwareItems);
  const filtered = quotes.filter((q) => inRange(q.date, range));
  const nameMap = new Map(users.map((u) => [u.id, u.name]));
  const UNASSIGNED = "unassigned";
  const UNKNOWN = "unknown";
  const byUser = new Map<string, { quotes: number; revenue: number }>();
  for (const q of filtered) {
    const rawId = q.salesExecutiveId || ((q as Record<string, unknown>).createdById as string) || "";
    const key = !rawId ? UNASSIGNED : nameMap.has(rawId) ? rawId : UNKNOWN;
    const existing = byUser.get(key) ?? { quotes: 0, revenue: 0 };
    existing.quotes += 1;
    existing.revenue += rev(q);
    byUser.set(key, existing);
  }
  return [...byUser.entries()]
    .map(([id, data]) => ({ name: id === UNASSIGNED ? "Unassigned" : id === UNKNOWN ? "Not a current user" : nameMap.get(id)!, ...data }))
    .sort((a, b) => b.revenue - a.revenue);
}

export type CustomerAcquisitionDatum = { label: string; count: number };

export function getCustomerAcquisition(
  customers: { createdAt?: string }[],
  range: DateRange
): CustomerAcquisitionDatum[] {
  const from = new Date(range.from);
  const to = new Date(range.to);
  const buckets = new Map<string, number>();

  for (const c of customers) {
    const created = c.createdAt?.slice(0, 10);
    if (created && created >= range.from && created <= range.to) {
      const d = new Date(c.createdAt!);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
  }

  const points: CustomerAcquisitionDatum[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  while (cursor <= to) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    const label = cursor.toLocaleDateString("en-IN", { month: "short" });
    points.push({ label, count: buckets.get(key) ?? 0 });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return points.length ? points : [{ label: "—", count: 0 }];
}

export type RevenueByMonthDatum = { label: string; revenue: number };

export function getRevenueByMonth(
  quotes: Quote[],
  furnitureItems: FurniturePriceItem[],
  hardwareItems: HardwarePriceItem[],
  range: DateRange
): RevenueByMonthDatum[] {
  const rev = revenueCounter(quotes, furnitureItems, hardwareItems);
  const from = new Date(range.from);
  const to = new Date(range.to);
  const filtered = quotes.filter((q) => inRange(q.date, range));
  const buckets = new Map<string, number>();

  for (const q of filtered) {
    const d = new Date(q.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    buckets.set(key, (buckets.get(key) ?? 0) + rev(q));
  }

  const points: RevenueByMonthDatum[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  while (cursor <= to) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    const label = cursor.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    points.push({ label, revenue: buckets.get(key) ?? 0 });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return points.length ? points : [{ label: "—", revenue: 0 }];
}

export function getQuoteTrends(
  quotes: Quote[],
  furnitureItems: FurniturePriceItem[],
  hardwareItems: HardwarePriceItem[],
  range: DateRange,
  granularity: TrendGranularity
): TrendDatum[] {
  const rev = quotedValueCounter(quotes, furnitureItems, hardwareItems);
  const from = new Date(range.from);
  const to = new Date(range.to);
  const filtered = quotes.filter((q) => inRange(q.date, range));

  const bucketKey = (d: Date): string =>
    granularity === "day"
      ? d.toISOString().slice(0, 10)
      : granularity === "year"
        ? String(d.getFullYear())
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

  const bucketLabel = (d: Date): string =>
    granularity === "day"
      ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
      : granularity === "year"
        ? String(d.getFullYear())
        : d.toLocaleDateString("en-IN", { month: "short" });

  const totals = new Map<string, TrendDatum>();
  for (const q of filtered) {
    const d = new Date(q.date);
    const key = bucketKey(d);
    const revenue = rev(q);
    const existing = totals.get(key);
    if (existing) {
      existing.quotes += 1;
      existing.revenue += revenue;
    } else {
      totals.set(key, { label: bucketLabel(d), quotes: 1, revenue });
    }
  }

  const points: TrendDatum[] = [];
  if (granularity === "day") {
    const cappedFrom = new Date(to);
    cappedFrom.setDate(cappedFrom.getDate() - 29);
    const cursor = new Date(Math.max(from.getTime(), cappedFrom.getTime()));
    while (cursor <= to) {
      const key = bucketKey(cursor);
      points.push(totals.get(key) ?? { label: bucketLabel(cursor), quotes: 0, revenue: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
  } else if (granularity === "year") {
    const cursor = new Date(from.getFullYear(), 0, 1);
    while (cursor.getFullYear() <= to.getFullYear()) {
      const key = bucketKey(cursor);
      points.push(totals.get(key) ?? { label: bucketLabel(cursor), quotes: 0, revenue: 0 });
      cursor.setFullYear(cursor.getFullYear() + 1);
    }
  } else {
    const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
    while (cursor <= to) {
      const key = bucketKey(cursor);
      points.push(totals.get(key) ?? { label: bucketLabel(cursor), quotes: 0, revenue: 0 });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  }

  return points.length ? points : [{ label: "—", quotes: 0, revenue: 0 }];
}
