import assert from "node:assert/strict";
import { reorderLines } from "@/lib/purchase-orders/reorder-lines";
import { blankMaterial, type PoGroup, type PurchaseOrder, type PurchaseOrderLine } from "@shared/purchase-order";

const line = (id: string, group: PoGroup, srNo: number, description: string, width = 100) =>
  ({ id, lineKey: id, group, srNo, position: 0, description, designType: "", width, depth: 18, height: 200, qty: 1, sqft: 1, internalColour: "", externalColour: "", material: "", articleNo: "", brand: "", category: "", unit: "", rate: 10, remarks: "" }) as PurchaseOrderLine;
const order = (lines: PurchaseOrderLine[], material: Partial<PurchaseOrder["material"]> = {}) =>
  ({ id: "po", poNumber: "PO", status: "pending", lines, material: { ...blankMaterial(), ...material } }) as unknown as PurchaseOrder;
const done = { pieces: [{ done: true, note: "" }] };
const ids = (r: { lines: PurchaseOrderLine[] }) => r.lines.map((l) => l.id);

const base = [line("c1", "carcass", 1, "Side"), line("s1", "shutter", 1, "Door"), line("s2", "shutter", 1, "Drawer"), line("h1", "hardware", 1, "Hinge"), line("s3", "shutter", 2, "Door")];

const across = reorderLines(order(base), "shutter", ["s3", "s1", "s2"]);
assert.deepEqual(ids(across), ["c1", "s3", "s1", "h1", "s2"]);
assert.deepEqual(across.lines.map((l) => l.position), [0, 1, 2, 3, 4]);
assert.deepEqual(across.lines.map((l) => l.srNo), [1, 2, 1, 1, 1]);

const ticks = { "1.1|Door|100x200": done, "1.2|Drawer|100x200": { pieces: [{ done: false, note: "later" }] }, "1.1|Side|100x200": done, "9.9|Gone|1x1": done };
const notes = { "shutter|1|0|width": "W-10", "shutter|1|1|height": "H-5", "carcass|1|0|width": "W-2", "shutter|2|0|width": "W-3" };
const swapped = reorderLines(order(base, { packing: ticks, production: ticks, dimNotes: notes }), "shutter", ["s2", "s1", "s3"]);
const moved = { "1.2|Door|100x200": done, "1.1|Drawer|100x200": { pieces: [{ done: false, note: "later" }] }, "1.1|Side|100x200": done, "9.9|Gone|1x1": done };
assert.deepEqual(swapped.material.packing, moved);
assert.deepEqual(swapped.material.production, moved);
assert.deepEqual(swapped.material.dimNotes, { "shutter|1|1|width": "W-10", "shutter|1|0|height": "H-5", "carcass|1|0|width": "W-2", "shutter|2|0|width": "W-3" });

const filtered = reorderLines(order(base), "shutter", ["s3", "s1"]);
assert.deepEqual(ids(filtered), ["c1", "s3", "s2", "h1", "s1"]);

const panels = [line("p1", "other-panel", 1, "B"), line("p2", "other-panel", 1, "A")];
const sorted = reorderLines(order(panels, { otherPanelSort: { key: "description", dir: "asc" } }), "other-panel", ["p2", "p1"]);
assert.equal(sorted.material.otherPanelSort, undefined);
assert.deepEqual(ids(sorted), ["p2", "p1"]);

const untouched = order(base, { otherPanelSort: { key: "depth", dir: "asc" } });
assert.deepEqual(reorderLines(untouched, "shutter", ["s3", "s1", "s2"]).material.otherPanelSort, { key: "depth", dir: "asc" });
assert.deepEqual(ids(untouched), ["c1", "s1", "s2", "h1", "s3"]);
console.log("reorder lines ok");
