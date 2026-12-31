import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { purchaseOrderSections, purchaseOrderWorkbook } from "@/lib/purchase-orders/purchase-order-excel";
import type { PurchaseOrder } from "@shared/purchase-order";

const l = (group: string, srNo: number, description: string, sqft: number, more: object = {}) =>
  ({ id: `${group}${srNo}${description}`, group, srNo, description, designType: "", width: 100, depth: 18, height: 200, qty: 2, sqft, material: "Ply", externalColour: "Red", internalColour: "White", remarks: "", rate: 99, ...more });
const cab = { label: "Base Type", cabinetName: "", width: 800, depth: 600, height: 750, qty: 1 };
const po = {
  poNumber: "PO-9", poDate: "2026-12-31", requiredDate: "2027-01-10", status: "pending", vendorName: "Vendor", remarks: "Call first",
  lines: [l("carcass", 1, "Side", 1.111), l("carcass", 1, "Top", 2.222), l("carcass", 2, "Side", 4), l("shutter", 1, "Front", 6.414), l("shutter", 2, "Front", 1.5), l("other-panel", 2, "B panel", 3), l("other-panel", 1, "A panel", 5), l("hardware", 1, "Hinge", 0)],
  material: { shutterRawMaterial: "Ply", cabinetRawMaterial: "Ply", cabinets: { "1": cab, "2": { ...cab, cabinetName: "Sink", design: "Demo", remark: "Urgent" }, "3": cab }, finishColors: { shutter: { "external|Red": "#FFEE00" } } },
} as unknown as PurchaseOrder;

const [a, b, c, ...none] = purchaseOrderSections(po);
assert.equal(none.length, 0);
assert.deepEqual([a.title, b.title, c.title], ["A. Cabinet", "B. Shutter", "C. Other Panel"]);
assert.deepEqual(a.rows.map((r) => r.cells), [
  [1, "Base Type", "", 800, 600, 750, 1, 3.333, "Ply", "Red", "White", ""],
  [2, "Sink", "Demo", 800, 600, 750, 1, 4, "Ply", "Red", "White", "Urgent"],
]);
assert.deepEqual(c.rows.map((r) => r.cells[0]), ["1.1", "2.1"]);
const sorted = purchaseOrderSections({ ...po, material: { ...po.material, otherPanelSort: { key: "description", dir: "desc" } } } as PurchaseOrder);
assert.deepEqual(sorted[2].rows.map((r) => r.cells[0]), ["2.1", "1.1"]);
const direct = purchaseOrderSections({ ...po, material: { ...po.material, direct: true } } as PurchaseOrder);
assert.deepEqual(direct[0].rows.map((r) => r.cells[7]), [3.333, 4, ""]);
assert.deepEqual(direct[1].rows.map((r) => r.cells[0]), ["1", "2"]);

async function main() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await (await purchaseOrderWorkbook(po, { branding: { companyName: "Co", address: "Addr", email: "e", phone: "p" } })).xlsx.writeBuffer());
  const ws = wb.getWorksheet("Purchase Order")!;
  const find = (text: string) => { let n = 0; ws.eachRow((r, i) => { if (!n && r.getCell(1).value === text) n = i; }); return n; };
  const shutter = find("B. Shutter");
  assert.equal(ws.getCell(shutter + 1, 8).value, "Sq.Ft");
  assert.equal((ws.getCell(shutter + 2, 10).fill as ExcelJS.FillPattern).fgColor?.argb, "FFFFEE00");
  assert.deepEqual(ws.getCell(shutter + 4, 8).value, { formula: `SUM(H${shutter + 2}:H${shutter + 3})`, result: 7.914 });
  assert.equal(ws.getCell(shutter + 4, 7).result, 4);
  assert.ok(find("Additional Remarks"));
  let priced = false;
  ws.eachRow((r) => r.eachCell((x) => { if (x.value === 99 || x.value === "Hinge") priced = true; }));
  assert.equal(priced, false);
  console.log("purchase order excel ok");
}
void main().catch((e) => { console.error(e); process.exit(1); });
