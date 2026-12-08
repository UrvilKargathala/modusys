// Run: npx tsx shared/leads-reports.check.ts
import assert from "node:assert";
import { funnelPerMonth, istMonthKey, istWeekKey, toCsv, visitsPerMonth, weeklyBySource, type ReportEvent } from "./leads-reports";

// IST edges: Sun 06/12/2026 20:00 UTC = Mon 07/12 01:30 IST → week of 07/12.
assert.equal(istWeekKey("2026-12-06T20:00:00Z"), "07/12/2026");
assert.equal(istWeekKey("2026-12-06T18:00:00Z"), "30/11/2026");
assert.equal(istMonthKey("2026-11-30T19:00:00Z"), "2026-12");

const ev = (leadId: string, kind: string, at: string, x: Partial<ReportEvent> = {}): ReportEvent =>
  ({ leadId, kind, toStatus: "", source: "", leadSource: "website", createdAt: at, ...x });
const events = [
  ev("a", "created", "2026-12-07T05:00:00Z", { source: "website" }),
  ev("b", "created", "2026-12-08T05:00:00Z", { source: "phone-call", leadSource: "phone-call" }),
  ev("a", "repeat", "2026-12-09T05:00:00Z", { source: "whatsapp" }),
  ev("a", "status", "2026-12-07T06:00:00Z", { toStatus: "contacted" }),
  ev("a", "status", "2026-12-08T06:00:00Z", { toStatus: "visit-booked" }),
  ev("a", "status", "2026-12-08T07:00:00Z", { toStatus: "contacted" }),
  ev("a", "status", "2026-12-08T08:00:00Z", { toStatus: "visit-booked" }),
  ev("a", "status", "2026-12-10T08:00:00Z", { toStatus: "visited" }),
];

const w = weeklyBySource(events);
assert.deepEqual(w.columns, ["Week (Mon–Sun)", "Website", "Phone call", "WhatsApp", "New leads", "Repeat contacts"]);
assert.deepEqual(w.rows[0], ["Week of 07/12/2026", 1, 1, 0, 2, 1]);
assert.deepEqual(w.rows.at(-1), ["Total", 1, 1, 0, 2, 1]);

const v = visitsPerMonth(events);
assert.deepEqual(v.rows, [["Dec 2026", "Website", 1, 1], ["Dec 2026", "All sources", 1, 1]]);

// b never left New and is 3 days old → waited 24h+; a left after 1 h.
const f = funnelPerMonth(events, new Date("2026-12-11T05:00:00Z"));
assert.deepEqual(f.rows, [["Dec 2026", 2, 1, 1, 0, 0, 1]]);

assert.equal(toCsv({ title: "", columns: ["A", "B"], rows: [["x,y", "=1+1"]] }), 'A,B\r\n"x,y",\'=1+1\r\n');
console.log("leads-reports ok");
