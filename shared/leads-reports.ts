// Leads reports (L7, docs/LEADS_PLAN.md): worked out from LeadEvent rows, so
// counts start on the go-live day. IST throughout. Plain TypeScript: used by
// the /api/leads/reports route and checked by leads-reports.check.ts.
import { leadSources, leadSourceLabel } from "./constants/leads";

export type ReportEvent = {
  leadId: string;
  kind: string; // created | repeat | status (others are ignored)
  toStatus: string;
  source: string; // the event's own source (created / repeat)
  leadSource: string; // the lead's source
  createdAt: string | Date;
};

export type ReportTable = { title: string; columns: string[]; rows: (string | number)[][] };

const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");

/** The IST calendar date of an instant, as a UTC-midnight Date (for arithmetic). */
function istDay(t: string | Date): Date {
  const d = new Date(new Date(t).getTime() + IST_MS);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
const ddmmyyyy = (d: Date) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Monday of the IST week, e.g. "07/12/2026". */
export function istWeekKey(t: string | Date): string {
  const d = istDay(t);
  const back = (d.getUTCDay() + 6) % 7; // Mon = 0
  return ddmmyyyy(new Date(d.getTime() - back * DAY_MS));
}
/** "2026-12" (sorts), shown as "Dec 2026". */
export function istMonthKey(t: string | Date): string {
  const d = istDay(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}
const monthLabel = (k: string) => `${MONTHS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`;
const weekSortKey = (k: string) => k.split("/").reverse().join("");

const srcOf = (e: ReportEvent) => e.source || e.leadSource || "other";
const sourcesIn = (evs: ReportEvent[], pick: (e: ReportEvent) => string) => {
  const seen = new Set(evs.map(pick));
  return leadSources.map((s) => s.key as string).filter((k) => seen.has(k)).concat([...seen].filter((k) => !leadSources.some((s) => s.key === k)));
};

/** 1. Leads by source per week (Mon–Sun): new leads and repeat contacts separately. */
export function weeklyBySource(events: ReportEvent[]): ReportTable {
  const evs = events.filter((e) => e.kind === "created" || e.kind === "repeat");
  const sources = sourcesIn(evs, srcOf);
  const weeks = new Map<string, { created: Map<string, number>; repeat: Map<string, number> }>();
  for (const e of evs) {
    const w = istWeekKey(e.createdAt);
    const row = weeks.get(w) ?? { created: new Map(), repeat: new Map() };
    const m = e.kind === "created" ? row.created : row.repeat;
    m.set(srcOf(e), (m.get(srcOf(e)) ?? 0) + 1);
    weeks.set(w, row);
  }
  const rows = [...weeks.entries()]
    .sort((a, b) => weekSortKey(b[0]).localeCompare(weekSortKey(a[0])))
    .map(([w, r]) => {
      const cells = sources.map((s) => r.created.get(s) ?? 0);
      const newTotal = cells.reduce((a, b) => a + b, 0);
      const repeatTotal = [...r.repeat.values()].reduce((a, b) => a + b, 0);
      return [`Week of ${w}`, ...cells, newTotal, repeatTotal];
    });
  if (rows.length) {
    const total = ["Total", ...rows[0].slice(1).map((_, i) => rows.reduce((a, r) => a + Number(r[i + 1]), 0))];
    rows.push(total);
  }
  return { title: "New leads by source per week", columns: ["Week (Mon–Sun)", ...sources.map(leadSourceLabel), "New leads", "Repeat contacts"], rows };
}

/** 2. Studio visits per month: leads moved to Studio visit booked, and to Visited, by source. */
export function visitsPerMonth(events: ReportEvent[]): ReportTable {
  const evs = events.filter((e) => e.kind === "status" && (e.toStatus === "visit-booked" || e.toStatus === "visited"));
  // One count per lead per month per step (dragging back and forth is not two visits).
  const seen = new Set<string>();
  const months = new Map<string, Map<string, { booked: number; visited: number }>>();
  for (const e of evs) {
    const m = istMonthKey(e.createdAt);
    const key = `${m}|${e.leadId}|${e.toStatus}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const bySrc = months.get(m) ?? new Map();
    const c = bySrc.get(e.leadSource) ?? { booked: 0, visited: 0 };
    if (e.toStatus === "visit-booked") c.booked++;
    else c.visited++;
    bySrc.set(e.leadSource, c);
    months.set(m, bySrc);
  }
  const rows: (string | number)[][] = [];
  for (const [m, bySrc] of [...months.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
    const srcs = sourcesIn([...bySrc.keys()].map((s) => ({ leadSource: s }) as ReportEvent), (e) => e.leadSource);
    let b = 0;
    let v = 0;
    for (const s of srcs) {
      const c = bySrc.get(s)!;
      b += c.booked;
      v += c.visited;
      rows.push([monthLabel(m), leadSourceLabel(s), c.booked, c.visited]);
    }
    rows.push([monthLabel(m), "All sources", b, v]);
  }
  return { title: "Studio visits per month", columns: ["Month", "Source", "Visit booked", "Visited"], rows };
}

const FUNNEL = [
  { key: "contacted", label: "Contacted" },
  { key: "visited", label: "Visited" },
  { key: "quoted", label: "Quoted" },
  { key: "advance-paid", label: "Advance paid" },
];

/**
 * 3. Funnel per month: New = leads created that month; each later step = leads
 * moved to it that month (once per lead). "New 24h+" = leads created that month
 * that waited at New for more than 24 h (left New late, or still at New).
 */
export function funnelPerMonth(events: ReportEvent[], now: Date = new Date()): ReportTable {
  const months = new Map<string, { created: number; steps: Map<string, Set<string>>; stale: number }>();
  const get = (m: string) => {
    const r = months.get(m) ?? { created: 0, steps: new Map(FUNNEL.map((f) => [f.key, new Set<string>()])), stale: 0 };
    months.set(m, r);
    return r;
  };
  const leftNew = new Map<string, number>(); // first move away from New
  for (const e of events) {
    if (e.kind !== "status") continue;
    const t = new Date(e.createdAt).getTime();
    if (e.toStatus !== "new" && (!leftNew.has(e.leadId) || t < leftNew.get(e.leadId)!)) leftNew.set(e.leadId, t);
    get(istMonthKey(e.createdAt)).steps.get(e.toStatus)?.add(e.leadId);
  }
  for (const e of events) {
    if (e.kind !== "created") continue;
    const r = get(istMonthKey(e.createdAt));
    r.created++;
    const start = new Date(e.createdAt).getTime();
    const left = leftNew.get(e.leadId) ?? now.getTime();
    if (left - start > DAY_MS) r.stale++;
  }
  const rows = [...months.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([m, r]) => [monthLabel(m), r.created, ...FUNNEL.map((f) => r.steps.get(f.key)!.size), r.stale]);
  return { title: "Funnel per month", columns: ["Month", "New", ...FUNNEL.map((f) => f.label), "Waited at New 24h+"], rows };
}

/** CSV text (Excel-safe quoting, formula-looking cells neutralised). */
export function toCsv(t: ReportTable): string {
  const cell = (v: string | number) => {
    let s = String(v);
    if (/^[=+\-@]/.test(s) && typeof v === "string") s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [t.columns, ...t.rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
