import type { Workbook, Worksheet } from "exceljs";
import { COMPANY_GST, PO_GROUPS, highlightFor, highlightInternal, type PurchaseOrder } from "@shared/purchase-order";
import { PO_CABINET_HEADERS, PO_PANEL_HEADERS, cabinetSummary, docBase, listedCabinets, panelSections, poDetailSections, type PoExportContext } from "@/lib/purchase-orders/purchase-order-export";

type Cell = string | number;
type SheetRow = { cells: Cell[]; external?: string; internal?: string };
type Section = { title: string; count: string; headers: string[]; rows: SheetRow[]; band: string; head: string; total: boolean };

const SHEET = "Purchase Order";
const WIDTHS = [7, 36, 16, 9, 11, 9, 7, 10, 18, 34, 34, 28];
const LAST = WIDTHS.length;
const [DESIGN, QTY, SQFT, EXTERNAL, INTERNAL, REMARKS] = ["Design", "Qty", "Sq.Ft", "External Colour", "Internal Colour", "Remarks"].map((h) => PO_PANEL_HEADERS.indexOf(h) + 1);
const RIGHT = new Set([4, 5, 6, 7, 8]);
const TONE: Record<string, { band: string; head: string }> = {
  carcass: { band: "D4EFDF", head: "F4F8F7" },
  shutter: { band: "D5E6FC", head: "F4F9FE" },
  "other-panel": { band: "D8E8E9", head: "E9F7F4" },
};
const SHORT: Record<string, string> = { "Shutter Raw Material": "Raw Material", "Cabinet Raw Material": "Raw Material", "Internal Brand & Colour": "Internal", "External Brand & Colour": "External" };

const fill = (hex: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: `FF${hex.replace("#", "").toUpperCase()}` } });
const line = { style: "thin" as const, color: { argb: "FFE2E4E8" } };
const border = { top: line, left: line, bottom: line, right: line };
const area = (n: number) => Number(n.toFixed(6));

export function purchaseOrderSections(po: PurchaseOrder): Section[] {
  const out: Section[] = [];
  for (const g of PO_GROUPS) {
    if (g.key === "hardware") continue;
    if (g.key === "carcass") {
      const nos = listedCabinets(po);
      if (nos.length === 0) continue;
      const rows = nos.map((no) => {
        const { cab, rows: parts, type, sqft, material, externalColour, internalColour } = cabinetSummary(po, no);
        return {
          cells: [no, cab.cabinetName?.trim() || type, cab.design ?? "", cab.width || "", cab.depth || "", cab.height || "", cab.qty || "", parts.length > 0 ? area(sqft) : "", material, externalColour, internalColour, cab.remark ?? ""],
          external: highlightFor(po, { group: "carcass", externalColour }),
          internal: highlightInternal(po, { group: "carcass", internalColour }),
        };
      });
      out.push({ title: `${g.code}. Cabinet`, count: `${nos.length} cabinets`, headers: PO_CABINET_HEADERS, rows, ...TONE[g.key], total: false });
      continue;
    }
    const lines = po.lines.filter((l) => l.group === g.key);
    if (lines.length === 0) continue;
    const rows = panelSections(po, g.key, lines).sections.flatMap((s) =>
      s.rows.map(({ l, sr }) => ({
        cells: [sr, l.description, l.designType, l.width || "", l.depth || "", l.height || "", l.qty || "", area(l.sqft), l.material, l.externalColour, l.internalColour, l.remarks],
        external: highlightFor(po, l),
        internal: highlightInternal(po, l),
      }))
    );
    out.push({ title: `${g.code}. ${g.label}`, count: `${lines.length} rows`, headers: PO_PANEL_HEADERS, rows, ...TONE[g.key], total: true });
  }
  return out;
}

function addDetails(ws: Worksheet, po: PurchaseOrder, ctx: PoExportContext) {
  const details = poDetailSections(po, ctx);
  const rowsOf = (title: string): [string, string][] => {
    const side = title === "Shutter Details" ? "shutter" : title === "Cabinet Details" ? "cabinet" : undefined;
    const extra = side ? po.material.additionalExternal?.[side] ?? [] : [];
    const rows = (details.find((d) => d.title === title)?.rows ?? []).map(([k, v]) => [side ? SHORT[k] ?? k : k, v] as [string, string]);
    return [...rows, ["Additional External", extra.join(", ")] as [string, string]].filter(([, v]) => v);
  };
  for (const [left, right] of [["Vendor Details", "Purchase Order Details"], ["Shutter Details", "Cabinet Details"]]) {
    const head = ws.addRow([]);
    head.getCell(2).value = left;
    head.getCell(9).value = right;
    ws.mergeCells(head.number, 2, head.number, 8);
    ws.mergeCells(head.number, 9, head.number, LAST);
    for (const c of [2, 9]) Object.assign(head.getCell(c), { font: { bold: true }, fill: fill("E2E4E8") });
    const [a, b] = [rowsOf(left), rowsOf(right)];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const r = ws.addRow([]);
      ws.mergeCells(r.number, 3, r.number, 8);
      ws.mergeCells(r.number, 10, r.number, LAST);
      for (const [c, pair] of [[2, a[i]], [9, b[i]]] as const) {
        if (!pair) continue;
        r.getCell(c).value = pair[0];
        r.getCell(c + 1).value = pair[1];
        r.getCell(c + 1).font = { bold: true };
        r.getCell(c + 1).alignment = { wrapText: true, vertical: "top" };
      }
    }
    ws.addRow([]);
  }
}

function addSection(ws: Worksheet, s: Section) {
  const band = ws.addRow([s.title]);
  band.getCell(REMARKS).value = s.count;
  ws.mergeCells(band.number, 1, band.number, LAST - 1);
  band.font = { bold: true, size: 12 };
  for (const c of [1, REMARKS]) band.getCell(c).fill = fill(s.band);
  band.getCell(REMARKS).alignment = { horizontal: "right" };
  const head = ws.addRow(s.headers);
  head.eachCell((c, i) => Object.assign(c, { font: { bold: true }, fill: fill(s.head), border, alignment: { horizontal: RIGHT.has(i) ? "right" : "left" } }));
  const first = head.number + 1;
  for (const row of s.rows) {
    const r = ws.addRow(row.cells);
    r.eachCell({ includeEmpty: true }, (c, i) => {
      c.border = border;
      c.alignment = { horizontal: RIGHT.has(i) ? "right" : "left", vertical: "top", wrapText: !RIGHT.has(i) };
    });
    r.getCell(SQFT).numFmt = "0.00";
    for (const i of [DESIGN, REMARKS]) if (row.cells[i - 1]) Object.assign(r.getCell(i), { fill: fill("FCD2D2"), font: { bold: i === DESIGN, color: { argb: "FFEF1E1E" } } });
    if (row.external) r.getCell(EXTERNAL).fill = fill(row.external);
    if (row.internal) r.getCell(INTERNAL).fill = fill(row.internal);
  }
  if (s.total) {
    const last = first + s.rows.length - 1;
    const sum = (i: number) => s.rows.reduce((t, r) => t + (Number(r.cells[i - 1]) || 0), 0);
    const r = ws.addRow([]);
    ws.mergeCells(r.number, 1, r.number, QTY - 1);
    r.getCell(1).value = "TOTAL";
    for (const i of [QTY, SQFT]) {
      const col = ws.getColumn(i).letter;
      r.getCell(i).value = { formula: `SUM(${col}${first}:${col}${last})`, result: area(sum(i)) };
    }
    r.getCell(SQFT).numFmt = "0.00";
    for (let i = 1; i <= LAST; i++) Object.assign(r.getCell(i), { font: { bold: true }, fill: fill(s.head), border, alignment: { horizontal: "right" } });
  }
  ws.addRow([]);
}

export async function purchaseOrderWorkbook(po: PurchaseOrder, ctx: PoExportContext): Promise<Workbook> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(SHEET, { pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = WIDTHS.map((width) => ({ width }));
  const { companyName, address, email, phone } = ctx.branding;
  for (const [text, size] of [[companyName, 16], [address, 11], [[email, phone, `GST ${COMPANY_GST}`].filter(Boolean).join("  ·  "), 11], [`PURCHASE ORDER · ${po.poNumber || "Number not set"}`, 14]] as [string, number][]) {
    const r = ws.addRow([text]);
    ws.mergeCells(r.number, 1, r.number, LAST);
    r.font = { bold: size > 11, size };
  }
  ws.addRow([]);
  addDetails(ws, po, ctx);
  for (const s of purchaseOrderSections(po)) addSection(ws, s);
  if (po.remarks) {
    ws.addRow(["Additional Remarks"]).font = { bold: true };
    const r = ws.addRow([po.remarks]);
    ws.mergeCells(r.number, 1, r.number, LAST);
    r.getCell(1).alignment = { wrapText: true, vertical: "top" };
    r.height = 15 * po.remarks.split("\n").reduce((n, t) => n + Math.max(1, Math.ceil(t.length / 180)), 0);
  }
  return wb;
}

export async function downloadPurchaseOrderExcel(po: PurchaseOrder, ctx: PoExportContext) {
  const buf = await (await purchaseOrderWorkbook(po, ctx)).xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${docBase(po)}-purchase-order.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
