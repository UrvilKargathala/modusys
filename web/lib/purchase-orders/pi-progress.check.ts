import assert from "node:assert/strict";
import { nextWorkOrderNo, piProgress, poDoneByPis, withPoColours, withWorkOrder, woProgress, workOrderView, workOrdersOf } from "@/lib/purchase-orders/pi-progress";
import { mergeProcurement, procBalance, type PurchaseOrder } from "@shared/purchase-order";

const line = (lineKey: string) => ({ id: `row-${lineKey}`, lineKey }) as PurchaseOrder["lines"][number];
const order = (id: string, keys: string[], extra: Partial<PurchaseOrder["material"]> = {}, status = "pending") =>
  ({ id, poNumber: id.toUpperCase(), status, lines: keys.map(line), material: extra }) as unknown as PurchaseOrder;

const po = order("po1", ["a", "b", "c", "d"]);
const delivered = (pi: PurchaseOrder) => pi.status === "delivered";

assert.deepEqual({ ...piProgress(po, [po]), sent: undefined }, { sent: undefined, total: 4, sentCount: 0, pct: 0, status: "pending" });
assert.equal(poDoneByPis(po, [po], delivered), false);

const pi1 = order("pi1", ["a", "b", "z"], { proforma: true, fromPoId: "po1" }, "delivered");
const other = order("pi9", ["c"], { proforma: true, fromPoId: "po2" }, "delivered");
const p = piProgress(po, [po, pi1, other]);
assert.equal(p.status, "part");
assert.equal(p.pct, 50);
assert.equal(p.sent.get("a"), "PI1");
assert.equal(p.sent.has("c"), false);
assert.equal(poDoneByPis(po, [po, pi1, other], delivered), false);

const pi2 = order("pi2", ["c", "d"], { proforma: true, fromPoId: "po1" });
assert.equal(piProgress(po, [po, pi1, pi2]).status, "full");
assert.equal(poDoneByPis(po, [po, pi1, pi2], delivered), false);
assert.equal(poDoneByPis(po, [po, pi1, { ...pi2, status: "delivered" }], delivered), true);

const legacy = order("pi0", ["x1", "x2"], { proforma: true, fromPoId: "po1" }, "delivered");
assert.equal(poDoneByPis(po, [po, legacy], delivered), true);

console.log("pi progress ok");

const wo = (id: string, no: string, lines: string[]) => ({ id, no, date: "2026-10-31", lines });
const pi3 = order("pi3", ["a", "b", "c", "d"], { proforma: true, workOrders: [wo("w1", "PWO-1", ["a"]), wo("w2", "PWO-2", ["c"])] });
assert.equal(woProgress(pi3).status, "part");
assert.equal(woProgress(pi3).sent.get("c"), "PWO-2");
assert.deepEqual(workOrderView(pi3, pi3.material.workOrders![1]).lines.map((l) => l.lineKey), ["c"]);
assert.equal(woProgress(order("pi4", ["a", "b"], { proforma: true })).status, "pending");
assert.equal(woProgress(order("pi5", ["a", "b"], { proforma: true }, "in-production")).status, "full");
assert.equal(workOrdersOf(order("pi6", ["a", "b"], { proforma: true }, "in-production"))[0].lines.length, 2);
const m = withWorkOrder(pi3, "w2", { no: "PWO-9", state: { usedEdgeBand: {} } });
assert.deepEqual(m.workOrders!.map((w) => w.no), ["PWO-1", "PWO-9"]);
const legacyWo = withWorkOrder(order("pi7", ["a", "b"], { proforma: true }, "in-production"), "", { status: "manufacturing" }).workOrders!;
assert.deepEqual([legacyWo.length, legacyWo[0].status, legacyWo[0].lines.length], [1, "manufacturing", 2]);
console.log("work order progress ok");

assert.equal(nextWorkOrderNo("2026-10-31", "KT", []), "PWO-311026-KT-01");
assert.equal(nextWorkOrderNo("2026-10-31", "KT", [order("x", [], { workOrders: [wo("1", "PWO-311026-KT-01", []), wo("2", "PWO-311026-KT-07", [])] }), order("y", [], { workOrderNo: "PWO-311026-WR-09" })]), "PWO-311026-KT-08");
assert.equal(nextWorkOrderNo("2026-10-31", undefined, []), "PWO-311026-01");
console.log("work order number ok");

{
  const lineC = (lineKey: string, internalColour: string, externalColour: string) => ({ id: `row-${lineKey}`, lineKey, internalColour, externalColour });
  const src = { id: "poC", lines: [lineC("a", "MM 926", "MM 926"), lineC("b", "VEER 17", "MM 926")], material: { cabinets: { "4": { internalColour: "MM 926", externalColour: "MM 926" } }, finishEntries: [{ id: "r-1", where: "Carcass", rawMaterial: "BWP", internal: "", external: "" }, { id: "p-1", where: "Carcass", rawMaterial: "", internal: "MM 926", external: "MM 926" }, { id: "s-1", where: "Carcass", rawMaterial: "", internal: "VEER 17", external: "MM 926" }] } } as unknown as PurchaseOrder;
  const piC = { id: "piC", lines: [lineC("a", "", ""), lineC("b", "Own", "")], material: { proforma: true, fromPoId: "poC", cabinets: { "4": { internalColour: "", externalColour: "" } }, finishEntries: [{ id: "r-2", where: "Carcass", rawMaterial: "BWP", internal: "", external: "" }, { id: "p-2", where: "Carcass,Shutter", rawMaterial: "", internal: "", external: "" }, { id: "s-2", where: "Carcass", rawMaterial: "", internal: "Own S", external: "" }] } } as unknown as PurchaseOrder;
  const out = withPoColours(piC, [src, piC]);
  assert.deepEqual(out.lines.map((l) => [l.internalColour, l.externalColour]), [["MM 926", "MM 926"], ["Own", "MM 926"]]);
  assert.deepEqual(out.material.cabinets["4"], { internalColour: "MM 926", externalColour: "MM 926" });
  assert.deepEqual(out.material.finishEntries!.map((e) => e.id), ["r-2", "s-2", "p-1"]);
  assert.equal(withPoColours(out, [src, out]), out);
  const plainPo = { ...src, lines: [], material: { finishEntries: [src.material.finishEntries![0]] } } as unknown as PurchaseOrder;
  const bare = { ...piC, lines: [], material: { proforma: true, fromPoId: "poC" } } as unknown as PurchaseOrder;
  assert.equal(withPoColours(bare, [plainPo]), bare);
  const loose = { ...piC, material: { ...piC.material, fromPoId: undefined } } as unknown as PurchaseOrder;
  assert.equal(withPoColours(loose, [src]), loose);
}
console.log("pi colours ok");

{

  const base = { kind: "hardware" as const, brand: "Blum", category: "Hinges", articleNo: "1", name: "Hinge", unit: "Nos" };
  const r = { id: "r", billNo: "B1", billDate: "2026-11-05", qty: 4, amount: 100, vendor: "V", remark: "" };
  const old = [{ ...base, key: "a", req: 9, stock: 2, receipts: [r, { ...r, id: "r2", qty: 1 }] }, { ...base, key: "b", req: 3, stock: 0, receipts: [r] }, { ...base, key: "c", req: 1, stock: 0, receipts: [] }];
  const out = mergeProcurement(old, [{ ...base, key: "a", req: 10 }]);
  assert.equal(out.map((i) => `${i.key}:${i.req}:${i.stock}:${i.receipts.length}`).join(","), "a:10:2:2,b:0:0:1");
  assert.equal(procBalance(out[0]), 3);
  assert.equal(procBalance(out[1]), -4);
}
