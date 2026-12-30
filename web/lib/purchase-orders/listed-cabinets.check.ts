import assert from "node:assert/strict";
import { listedCabinets } from "@/lib/purchase-orders/purchase-order-export";
import type { PurchaseOrder } from "@shared/purchase-order";

const cabinets = { "10": {}, "2": {}, "1": {}, "3": {} };
const lines = [
  { srNo: 10, group: "carcass" },
  { srNo: 1, group: "carcass" },
  { srNo: 1, group: "carcass" },
  { srNo: 2, group: "carcass" },
  { srNo: 3, group: "shutter" },
  { srNo: 4, group: "other-panel" },
  { srNo: 5, group: "carcass" },
];
const order = (material: object) => ({ lines, material }) as unknown as PurchaseOrder;

assert.deepEqual(listedCabinets(order({ cabinets })), [1, 2, 5, 10]);
assert.deepEqual(listedCabinets(order({ cabinets, direct: true })), [1, 2, 3, 10]);
assert.deepEqual(listedCabinets(order({ cabinets: { ...cabinets, "0": {} }, direct: true, proforma: true })), [1, 2, 3, 10]);
assert.deepEqual(listedCabinets({ ...order({}), lines: [] } as unknown as PurchaseOrder), []);
console.log("listed cabinets ok");
