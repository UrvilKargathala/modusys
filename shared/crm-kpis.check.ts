import assert from "node:assert/strict";
import { isOpenStage, isThisMonth, quietCustomerIds, taskDue } from "./crm-kpis";

const now = new Date("2026-12-26T12:00:00+05:30");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);

assert.deepEqual(["quotation", "site-completed", "cancel-order"].map(isOpenStage), [true, false, false]);
assert.deepEqual(
  quietCustomerIds(
    [
      { id: "a", stage: "quotation", lastUpdate: ago(30) },
      { id: "b", stage: "quotation", lastUpdate: ago(29.9) },
      { id: "c", stage: "site-completed", lastUpdate: ago(200) },
    ],
    now,
  ),
  ["a"],
);

assert.deepEqual(
  ["2026-12-25", "2026-12-26", "2026-12-27", ""].map((d) => taskDue(d, now)),
  ["overdue", "today", "upcoming", "none"],
);
assert.equal(taskDue("2026-12-27", new Date("2026-12-26T19:00:00Z")), "today");

assert.equal(isThisMonth("2026-11-30T19:00:00Z", now), true);
assert.equal(isThisMonth("2026-11-30T18:00:00Z", now), false);

console.log("crm-kpis: ok");
