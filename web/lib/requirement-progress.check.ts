import assert from "node:assert";
import { requirementProgress, sentLines } from "./requirement-progress";
import type { PurchaseOrder } from "@shared/purchase-order";

const po = (id: string, material: Partial<PurchaseOrder["material"]>, quoteId = "q1") => ({ id, quoteId, material } as PurchaseOrder);
const ids = ["a", "b", "c", "d"];

assert.deepEqual(requirementProgress(ids, sentLines("ro1", "q1", [], ids)), { total: 4, sent: 0, pending: 4, pct: 0, status: "pending" });
const orders = [
  po("p1", { fromRequirement: { roId: "ro1", lines: ["a", "b"] } }),
  po("p2", { fromRequirement: { roId: "ro1", lines: ["c"] } }),
  po("pi", { proforma: true, fromRequirement: { roId: "ro1", lines: ["d"] } }),
  po("x", { fromRequirement: { roId: "ro2", lines: ["d"] } }, "q2"),
];
const sent = sentLines("ro1", "q1", orders, ids);
assert.equal(sent.get("a")?.id, "p1");
assert.equal(sent.get("c")?.id, "p2");
assert.deepEqual(requirementProgress(ids, sent), { total: 4, sent: 3, pending: 1, pct: 75, status: "part" });
assert.equal(requirementProgress(ids, sentLines("ro1", "q1", [...orders, po("p3", { fromRequirement: { roId: "ro1", lines: ["d"] } })], ids)).status, "full");
assert.equal(requirementProgress(ids, sentLines("ro1", "q1", [po("old", {})], ids)).status, "full");
assert.equal(requirementProgress([], new Map()).status, "pending");
console.log("requirement ok");
