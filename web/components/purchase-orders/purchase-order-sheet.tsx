import { hardwareKey } from "@/components/purchase-orders/po-hardware-tab";
import type { Customer } from "@shared/models/customer";
import { Fragment } from "react";
import type { QuoteTemplateSettings } from "@shared/models/quote-template";
import { LEDGER_HEADERS, ledgerItems, cutListHeaders, HW_HEADERS, cabinetTitle, PANEL_HEADERS, cutListRows, byCabinet, carcassHeadingCells, groupsFor, poDetailSections, psLabel, edgeBandByLine, EDGE_SIDES, type EdgeBand, type PoExportPart } from "@/lib/purchase-orders/purchase-order-export";
import { COMPANY_GST, PO_GROUPS, brandVendorName, highlightFor, highlightInternal, lineAmount, poTotals, sortOtherPanel, mostUsed, type PoGroup, type PurchaseOrder, type PurchaseOrderLine, type Vendor } from "@shared/purchase-order";

type Branding = { companyName: string; address: string; email: string; phone: string; logoDataUrl?: string | null };

const THEME: Record<PoGroup, { band: string; soft: string; head: string; tint: string; text: string; border: string }> = {
  carcass: { band: "bg-success", soft: "bg-success/20 text-grey-900", head: "bg-success-transparent", tint: "bg-success-transparent", text: "text-success", border: "border-success" },
  shutter: { band: "bg-info", soft: "bg-info/20 text-grey-900", head: "bg-info-transparent", tint: "bg-info-transparent", text: "text-info", border: "border-info" },
  "other-panel": { band: "bg-teal-900", soft: "bg-teal-900/20 text-grey-900", head: "bg-teal-100", tint: "bg-teal-100", text: "text-teal-900", border: "border-teal-900" },
  hardware: { band: "bg-orange", soft: "bg-orange/20 text-grey-900", head: "bg-orange-transparent", tint: "bg-orange-transparent", text: "text-orange", border: "border-orange" },
};

const cell = "border border-grey-100 px-1.5 py-1 align-top";
const LETTERHEAD = "var(--pdf-letterhead, #9E7676)";
const RED_FILL = "bg-error-200 font-semibold text-error";
const num = (n: number, d = 0) => (n ? n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }) : "");
const RIGHT = new Set(["Width", "Thk", "Depth", "Height", "Qty", "Items", "Sq.Ft", "W", "D", "H"]);
const PANEL_HEADERS_PO = ["Sr", "Description", "Design", "Width", "Depth/Thk", "Height", "Qty", "Sq.Ft", "Material", "External Colour", "Internal Colour", "Remarks"];
const PANEL_HEADERS_PRICED_REORDERED = ["Sr", "Description", "Width", "Depth/Thk", "Height", "Qty", "Design", "Remarks", "Material", "External Colour", "Internal Colour", "Sq.Ft", "Rate", "Amount"];
const PANEL_HEADERS_PRICED = ["Sr", "Description", "Design", "Width", "Thk", "Height", "Qty", "Material", "Internal Brand & Colour", "External Brand & Colour", "Remarks", "Sq.Ft", "Rate", "Amount"];
const PRICE_HEADERS = new Set(["Rate", "MRP", "Discount %", "Amount"]);
const noPrice = (h: string[]) => h.filter((x) => !PRICE_HEADERS.has(x));
const withGrain = (h: string[]) => h.flatMap((x) => (x === "Internal Brand & Colour" || x === "Internal Colour" ? [x, "Grain"] : [x]));
const EDGE_HEADERS: string[] = EDGE_SIDES.map(([, label]) => label);
function EdgeCells({ band }: { band?: EdgeBand }) {
  return (
    <>
      {EDGE_SIDES.map(([side]) => (
        <td key={side} className={cell}>
          <span className="flex items-center justify-center gap-1">
            <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-grey-700 bg-white text-[10px] font-bold leading-none text-grey-900">{band?.[side].on ? "\u2713" : ""}</span>
            {band?.[side].code ? <span className="po-num text-[10px] font-semibold"><Nums>{band[side].code}</Nums></span> : null}
          </span>
        </td>
      ))}
    </>
  );
}

const CARD_TONE: Record<string, { bar: string; box: string }> = {
  "Company Details": { bar: "bg-primary/20 text-primary", box: "border-primary bg-primary-transparent" },
  "Dealer Details": { bar: "bg-indigo/20 text-indigo", box: "border-indigo bg-indigo-transparent" },
  "Proforma Details": { bar: "bg-orange/20 text-orange", box: "border-orange bg-orange-transparent" },
  "Vendor Details": { bar: "bg-indigo/20 text-indigo", box: "border-indigo bg-indigo-transparent" },
  "Customer Details": { bar: "bg-purple/20 text-purple", box: "border-purple bg-purple-transparent" },
  "Purchase Order Details": { bar: "bg-orange/20 text-orange", box: "border-orange bg-orange-transparent" },
  "Shutter Details": { bar: "bg-cyan/20 text-cyan", box: "border-cyan bg-cyan-transparent" },
  "Cabinet Details": { bar: "bg-success/20 text-success", box: "border-success bg-success-transparent" },
};
export function Nums({ children }: { children: string }) {
  return (
    <>
      {String(children)
        .split(/(\d[\d.,/:-]*)/)
        .map((part, i) => (i % 2 ? <span key={i} className="po-num">{part}</span> : part))}
    </>
  );
}

type InfoRow = [string, string, Record<string, string>?];
const rowsList = (rows: InfoRow[]) =>
  rows.map(([k, v, colours], i) => (
    <div key={i} className="flex gap-2">
      <span className="w-20 shrink-0 text-grey-500">{k}</span>
      <span className="min-w-0 whitespace-pre-line font-medium text-grey-900">
        {colours
          ? v.split("\n").map((line, j) => (
              <span key={j} className="block font-bold" style={colours[line] ? { color: colours[line] } : undefined}><Nums>{line}</Nums></span>
            ))
          : <Nums>{v || "—"}</Nums>}
      </span>
    </div>
  ));

function Info({ title, rows }: { title: string; rows: InfoRow[] }) {
  const tone = CARD_TONE[title] ?? { bar: "bg-grey-800/10 text-grey-800", box: "border-grey-100" };
  return (
    <div className={`flex h-full flex-col overflow-hidden rounded-lg border break-inside-avoid ${tone.box}`}>
      <div className={`px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider ${tone.bar}`}>{title}</div>
      <div className="flex flex-1 flex-col gap-1 p-2.5">{rowsList(rows)}</div>
    </div>
  );
}

function ClauseList({ title, items }: { title: string; items: { id: string; text: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="overflow-hidden rounded-lg border border-grey-200">
      <div className="bg-grey-800/10 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-grey-800">{title}</div>
      <ol className="flex list-decimal flex-col gap-1 p-2.5 pl-6 text-[10px] text-grey-700">
        {items.map((i) => (
          <li key={i.id}>
            <Nums>{i.text}</Nums>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Band({ group, title, count, unit = "rows" }: { group: PoGroup; title: string; count: number; unit?: string }) {
  return (
    <div className={`flex items-center justify-between rounded-t-lg px-3 py-2 ${THEME[group].soft}`}>
      <span className="text-[12px] font-bold uppercase tracking-wider">{title}</span>
      <span className="text-[11px] font-bold">{count} {unit}</span>
    </div>
  );
}

const WIDE = new Set(["Remarks"]);
const NARROW = new Set(["Depth", "Depth/Thk"]);
const FIXED_W: Record<string, string> = {
  Sr: "w-[3%]", "Cabinet Type": "w-[11%]", "Cabinet Name": "w-[10%]", Width: "w-[5%]", Depth: "w-[5%]", "Depth/Thk": "w-[5%]", Height: "w-[5%]", Qty: "w-[3.5%]", Design: "w-[6%]", Remarks: "w-[8%]",
  Material: "w-[6%]", "External Colour": "w-[11%]", "Internal Colour": "w-[11%]", Grain: "w-[6%]", "Sq.Ft": "w-[5%]", Rate: "w-[5%]", Amount: "w-[6%]",
  "Width-1": "w-[5%]", "Width-2": "w-[5%]", "Height-1": "w-[5%]", "Height-2": "w-[5%]",
};
const PO_W: Record<string, string> = {
  Sr: "w-[3%]", Description: "w-[19%]", Design: "w-[6%]", Width: "w-[4.5%]", "Depth/Thk": "w-[5%]", Depth: "w-[5%]", Height: "w-[4.5%]", Qty: "w-[3%]", "Sq.Ft": "w-[4.5%]",
  Material: "w-[7.5%]", "External Colour": "w-[12.5%]", "Internal Colour": "w-[14%]", Remarks: "w-[12%]",
};
function Header({ group, headers, fixed = false, po = false }: { group: PoGroup; headers: string[]; fixed?: boolean; po?: boolean }) {
  return (
    <tr>
      {headers.map((h) => (
        <th key={h} className={`${cell} ${THEME[group].head} text-grey-900 font-bold uppercase ${RIGHT.has(h) ? "text-right" : "text-left"} ${fixed ? (po ? PO_W[h] : FIXED_W[h]) ?? "" : `${WIDE.has(h) ? "w-[16%]" : ""} ${NARROW.has(h) ? "w-10" : ""}`}`}>{h}</th>
      ))}
    </tr>
  );
}

function CabinetRow({ group, cols, children }: { group: PoGroup; cols: number; children: React.ReactNode }) {
  return (
    <tr className="break-inside-avoid">
      <td className={`${cell} ${THEME[group].tint} font-semibold text-grey-900`} colSpan={3}>{children}</td>
      {Array.from({ length: cols - 3 }, (_, i) => (
        <td key={i} className={`${cell} ${THEME[group].tint}`} />
      ))}
    </tr>
  );
}

function PackingMarks({ po, sr, l, mode, tr }: { po: PurchaseOrder; sr: string; l: PurchaseOrderLine; mode?: "pending" | "completed"; tr?: number }) {
  const pieces = po.material.packing?.[`${sr}|${l.description}|${l.width}x${l.height}`]?.pieces ?? [];
  const list = mode === "completed" ? pieces.filter((p) => p.done && (tr === undefined || (p.tr ?? 0) === tr)) : mode === "pending" ? Array.from({ length: Math.max(0, Math.round(l.qty)) }, () => undefined) : Array.from({ length: Math.max(0, Math.round(l.qty)) }, (_, k) => pieces[k]);
  return (
    <span className="flex items-center gap-2">
      {list.map((p, k) => (
        <span key={k} className="flex items-center gap-1">
          <span className="flex h-4 w-4 items-center justify-center border border-grey-700 bg-white text-[12px] font-bold leading-none text-grey-900">{p?.done ? "\u2713" : ""}</span>
          {p?.done && p.seq ? <span className="text-[11px] font-semibold po-num">{p.seq}</span> : null}
        </span>
      ))}
    </span>
  );
}

function CarcassHeadingRow({ po, c, group, priced = !!po.material.proforma, slip = false, workOrder = false }: { po: PurchaseOrder; c: ReturnType<typeof byCabinet>[number]; group: PoGroup; priced?: boolean; slip?: boolean; workOrder?: boolean }) {
  const h = carcassHeadingCells(po, c);
  const t = `${cell} ${THEME[group].tint} font-semibold text-grey-900`;
  return (
    <tr className="break-inside-avoid">
      <td className={t} colSpan={2}>{h.name}</td>
      <td className={`${t} ${h.design ? "!bg-error-200 !font-semibold !text-error" : ""}`}>{h.design}</td>
      <td className={`${t} text-right po-num`}>{num(h.width)}</td>
      <td className={`${t} text-right po-num`}>{num(h.depth)}</td>
      <td className={`${t} text-right po-num`}>{num(h.height)}</td>
      <td className={`${t} text-right po-num`}>{num(h.qty)}</td>
      {!priced && <td className={`${t} text-right po-num`}>{h.sqft.toFixed(workOrder ? 3 : 2)}</td>}
      <td className={t}><Nums>{h.material}</Nums></td>
      {po.material.proforma ? (
        <>
      <td className={t}><Nums>{h.internal}</Nums></td>
      {workOrder && <td className={t} />}
      <td className={t} style={highlightFor(po, { group, externalColour: h.external }) ? { backgroundColor: highlightFor(po, { group, externalColour: h.external }), color: "#000" } : undefined}><Nums>{h.external}</Nums></td>
        </>
      ) : (
        <>
      <td className={t} style={highlightFor(po, { group, externalColour: h.external }) ? { backgroundColor: highlightFor(po, { group, externalColour: h.external }), color: "#000" } : undefined}><Nums>{h.external}</Nums></td>
      <td className={t}><Nums>{h.internal}</Nums></td>
      {workOrder && <td className={t} />}
        </>
      )}
      <td className={`${t} ${h.remark ? "!bg-error-200 !text-error" : ""}`}>{h.remark}</td>
      {priced && (
        <>
          <td className={`${t} text-right po-num`}>{h.sqft.toFixed(workOrder ? 3 : 2)}</td>
          {!workOrder && (
            <>
              <td className={t} />
              <td className={`${t} text-right po-num`}>{h.amount.toFixed(2)}</td>
            </>
          )}
        </>
      )}
      {slip && <td className={t} />}
      {workOrder && <td className={t} colSpan={4} />}
    </tr>
  );
}

function PanelTable({ group, title, lines, po, plain = false, hideRows, slip = false, slipMode, srOf, slipTr, edge }: { group: PoGroup; title: string; lines: PurchaseOrderLine[]; po: PurchaseOrder; plain?: boolean; hideRows?: Set<number>; slip?: boolean; slipMode?: "pending" | "completed"; srOf?: Map<string, string>; slipTr?: number; edge?: Map<string, EdgeBand> }) {
  const hidden = (srNo: number) => group === "carcass" && !!hideRows?.has(srNo);
  const shown = lines.filter((l) => !hidden(l.srNo));
  const qty = shown.reduce((s, l) => s + l.qty, 0);
  const sqft = shown.reduce((s, l) => s + l.sqft, 0);
  const money = !!po.material.proforma && !slip;
  const workOrder = !!edge;
  const reo = money && group !== "carcass";
  const fixedCols = reo || !po.material.proforma;
  const amount = shown.reduce((s, l) => s + lineAmount(l), 0);
  const flat = !!po.material.direct && (group === "shutter" || group === "other-panel");
  const sorted = group === "other-panel" && !!po.material.otherPanelSort && !flat;
  const sections = flat
    ? [{ srNo: 0, name: "", rows: shown.map((l, i) => ({ l, sr: String(i + 1) })) }]
    : sorted
      ? [{ srNo: 0, name: "", rows: sortOtherPanel(byCabinet(po, group).flatMap((c) => c.rows.map((r) => ({ ...r.l, sr: r.sr }))), po.material.otherPanelSort).map((x) => ({ l: x as PurchaseOrderLine, sr: x.sr })) }]
      : byCabinet(po, group);
  return (
    <section className="break-inside-auto">
      <Band group={group} title={title} count={shown.length} />
      <table className={`w-full border-collapse text-[10px] ${fixedCols ? "table-fixed" : ""}`}>
        <thead><Header group={group} fixed={fixedCols} po={!po.material.proforma} headers={workOrder ? [...withGrain(noPrice(reo ? PANEL_HEADERS_PRICED_REORDERED : PANEL_HEADERS_PRICED)), ...EDGE_HEADERS] : reo ? PANEL_HEADERS_PRICED_REORDERED : money ? PANEL_HEADERS_PRICED : !po.material.proforma ? noPrice(PANEL_HEADERS_PO) : slip ? [...noPrice(PANEL_HEADERS), "Packing Box"] : noPrice(PANEL_HEADERS)} /></thead>
        <tbody>
          {sections.map((c) => (
            <Fragment key={c.srNo}>
              {!flat && !sorted && (!plain || hidden(c.srNo)) && <CarcassHeadingRow po={po} c={c as ReturnType<typeof byCabinet>[number]} group={group} priced={money} slip={slip} workOrder={workOrder} />}
              {(hidden(c.srNo) ? [] : c.rows).map(({ l, sr }, i) => (
                <tr key={l.id} className={i % 2 ? "bg-light-600" : ""}>
                  <td className={`${cell} po-num`}>{slipMode ? srOf?.get(l.id) ?? sr : sr}</td>
                  <td className={cell}><Nums>{l.description}</Nums></td>
                  {reo ? (
                    <>
                      <td className={`${cell} text-right po-num`}>{num(l.width)}</td>
                      <td className={`${cell} text-right po-num`}>{l.depth ? `${l.depth}` : ""}</td>
                      <td className={`${cell} text-right po-num`}>{num(l.height)}</td>
                      <td className={`${cell} text-right po-num`}>{num(l.qty)}</td>
                      <td className={`${cell} ${l.designType ? RED_FILL : ""}`}>{l.designType}</td>
                      <td className={`${cell} ${l.remarks ? "bg-error-200 text-error" : ""}`}><Nums>{l.remarks}</Nums></td>
                      <td className={cell}><Nums>{l.material}</Nums></td>
                      <td className={cell} style={highlightFor(po, l) ? { backgroundColor: highlightFor(po, l), color: "#000" } : undefined}><Nums>{l.externalColour}</Nums></td>
                      <td className={cell} style={highlightInternal(po, l) ? { backgroundColor: highlightInternal(po, l), color: "#000" } : undefined}><Nums>{l.internalColour}</Nums></td>
                      {workOrder && <td className={`${cell} whitespace-nowrap`}>{edge.get(l.id)?.grain === "h" ? "Horizontal" : edge.get(l.id)?.grain === "v" ? "Vertical" : ""}</td>}
                    </>
                  ) : (
                    <>
                    <td className={`${cell} ${l.designType ? RED_FILL : ""}`}>{l.designType}</td>
                    <td className={`${cell} text-right po-num`}>{num(l.width)}</td>
                    <td className={`${cell} text-right po-num`}>{l.depth ? `${l.depth}` : ""}</td>
                    <td className={`${cell} text-right po-num`}>{num(l.height)}</td>
                    <td className={`${cell} text-right po-num`}>{num(l.qty)}</td>
                    {!money && <td className={`${cell} text-right po-num`}>{l.sqft.toFixed(workOrder ? 3 : 2)}</td>}
                    <td className={cell}><Nums>{l.material}</Nums></td>
                    {po.material.proforma ? (
                      <>
                    <td className={cell} style={highlightInternal(po, l) ? { backgroundColor: highlightInternal(po, l), color: "#000" } : undefined}><Nums>{l.internalColour}</Nums></td>
                    {workOrder && <td className={`${cell} whitespace-nowrap`}>{edge.get(l.id)?.grain === "h" ? "Horizontal" : edge.get(l.id)?.grain === "v" ? "Vertical" : ""}</td>}
                    <td className={cell} style={highlightFor(po, l) ? { backgroundColor: highlightFor(po, l), color: "#000" } : undefined}><Nums>{l.externalColour}</Nums></td>
                      </>
                    ) : (
                      <>
                    <td className={cell} style={highlightFor(po, l) ? { backgroundColor: highlightFor(po, l), color: "#000" } : undefined}><Nums>{l.externalColour}</Nums></td>
                    <td className={cell} style={highlightInternal(po, l) ? { backgroundColor: highlightInternal(po, l), color: "#000" } : undefined}><Nums>{l.internalColour}</Nums></td>
                    {workOrder && <td className={`${cell} whitespace-nowrap`}>{edge.get(l.id)?.grain === "h" ? "Horizontal" : edge.get(l.id)?.grain === "v" ? "Vertical" : ""}</td>}
                      </>
                    )}
                    <td className={`${cell} ${l.remarks ? "bg-error-200 text-error" : ""}`}><Nums>{l.remarks}</Nums></td>
                    </>
                  )}
                  {slip && <td className={`${cell} whitespace-nowrap`}><PackingMarks po={po} sr={srOf?.get(l.id) ?? sr} l={l} mode={slipMode} tr={slipTr} /></td>}
                  {money && (
                    <>
                      <td className={`${cell} text-right po-num`}>{l.sqft.toFixed(workOrder ? 3 : 2)}</td>
                      {!workOrder && (
                        <>
                          <td className={`${cell} text-right po-num`}>{l.rate ? l.rate.toFixed(2) : ""}</td>
                          <td className={`${cell} text-right po-num`}>{lineAmount(l).toFixed(2)}</td>
                        </>
                      )}
                    </>
                  )}
                  {workOrder && <EdgeCells band={edge.get(l.id)} />}
                </tr>
              ))}
            </Fragment>
          ))}
          <tr className={`font-semibold ${THEME[group].head}`}>
            <td className={`${cell} text-right`} colSpan={reo ? 5 : 6}>TOTAL</td>
            <td className={`${cell} text-right po-num`}>{num(qty)}</td>
            {!money && <td className={`${cell} text-right po-num`}>{sqft.toFixed(workOrder ? 3 : 2)}</td>}
            <td className={cell} colSpan={(reo ? 5 : 4) + (workOrder ? 1 : 0)} />
            {slip && <td className={cell} />}
            {money && (
              <>
                <td className={`${cell} text-right po-num`}>{sqft.toFixed(workOrder ? 3 : 2)}</td>
                {!workOrder && (
                  <>
                    <td className={cell} />
                    <td className={`${cell} text-right po-num`}>{amount.toFixed(2)}</td>
                  </>
                )}
              </>
            )}
            {workOrder && <td className={cell} colSpan={4} />}
          </tr>
        </tbody>
      </table>
    </section>
  );
}

const HW_PROFORMA_HEADERS = ["Sr", "Brand", "Category", "Article No", "Description", "Design", "Remarks", "Qty", "MRP", "Discount %", "Rate", "Amount"];
const HW_MERGED_HEADERS = ["Sr", "Brand", "Category", "Vendor", "Article No", "Description", "Unit", "Qty", "MRP", "Discount %", "Rate", "Amount", "Remarks", "Stock Qty", "Order Qty"];
function mergeHardware(lines: PurchaseOrderLine[]) {
  const byKey = new Map<string, { l: PurchaseOrderLine; remarks: Set<string> }>();
  for (const l of lines) {
    const key = [l.brand, l.description, l.articleNo, l.category, l.unit].join("|").toLowerCase();
    const hit = byKey.get(key);
    if (hit) hit.l = { ...hit.l, qty: hit.l.qty + l.qty };
    else byKey.set(key, { l: { ...l }, remarks: new Set() });
    const m = byKey.get(key)!;
    if (l.remarks) m.remarks.add(l.remarks);
  }
  const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
  return [...byKey.values()]
    .map(({ l, remarks }) => ({ ...l, remarks: [...remarks].join(", ") }))
    .sort((a, b) => cmp(a.brand, b.brand) || cmp(a.category, b.category) || cmp(a.description, b.description))
    .map((l, i) => ({ l, sr: String(i + 1) }));
}

function HardwareTable({ title, lines, po, vendors = [], merged = false, workOrder = false }: { title: string; lines: PurchaseOrderLine[]; po: PurchaseOrder; vendors?: Vendor[]; merged?: boolean; workOrder?: boolean }) {
  const flat = !merged && !!po.material.direct;
  const sections = merged ? [{ srNo: 0, name: "", rows: mergeHardware(lines) }] : flat ? [{ srNo: 0, name: "", rows: lines.map((l, i) => ({ l, sr: String(i + 1) })) }] : byCabinet(po, "hardware");
  return (
    <section className="break-inside-auto">
      <Band group="hardware" title={title} count={merged ? sections[0].rows.length : lines.length} />
      <table className="w-full border-collapse text-[10px]">
        <thead><Header group="hardware" headers={merged || !po.material.proforma ? noPrice(merged ? HW_MERGED_HEADERS : HW_HEADERS) : workOrder ? noPrice(HW_PROFORMA_HEADERS) : HW_PROFORMA_HEADERS} /></thead>
        <tbody>
          {sections.map((c) => (
            <Fragment key={c.srNo}>
              {!merged && !flat && <CabinetRow group="hardware" cols={9}>{cabinetTitle(po, c)}</CabinetRow>}
              {c.rows.map(({ l, sr }, i) => (
                !merged && po.material.proforma ? (
                <tr key={l.id} className={i % 2 ? "bg-light-600" : ""}>
                  <td className={`${cell} po-num`}>{sr}</td>
                  <td className={cell}>{l.brand}</td>
                  <td className={cell}>{l.category}</td>
                  <td className={cell}>{l.articleNo}</td>
                  <td className={cell}><Nums>{l.description}</Nums></td>
                  <td className={`${cell} ${l.designType ? RED_FILL : ""}`}>{l.designType}</td>
                  <td className={`${cell} ${l.remarks ? "bg-error-200 text-error" : ""}`}><Nums>{l.remarks}</Nums></td>
                  <td className={`${cell} text-right po-num`}>{num(l.qty)}</td>
                  {!workOrder && (
                    <>
                      <td className={`${cell} text-right po-num`}>{l.rate ? l.rate.toFixed(2) : ""}</td>
                      <td className={`${cell} text-right po-num`}>{l.discountPct ? l.discountPct : ""}</td>
                      <td className={`${cell} text-right po-num`}>{l.rate ? (l.rate * (1 - (l.discountPct ?? 0) / 100)).toFixed(2) : ""}</td>
                      <td className={`${cell} text-right po-num`}>{lineAmount(l).toFixed(2)}</td>
                    </>
                  )}
                </tr>
                ) : (
                <tr key={l.id} className={i % 2 ? "bg-light-600" : ""}>
                  <td className={`${cell} po-num`}>{sr}</td>
                  <td className={cell}>{l.brand}</td>
                  {merged ? (
                    <>
                      <td className={cell}>{l.category}</td>
                      <td className={cell}>{brandVendorName(po, vendors, l.brand)}</td>
                      <td className={cell}>{l.articleNo}</td>
                      <td className={cell}><Nums>{l.description}</Nums></td>
                    </>
                  ) : (
                    <>
                      <td className={cell}><Nums>{l.description}</Nums></td>
                      <td className={`${cell} ${l.designType ? RED_FILL : ""}`}>{l.designType}</td>
                      <td className={cell}>{l.articleNo}</td>
                      <td className={cell}>{l.category}</td>
                    </>
                  )}
                  <td className={cell}>{l.unit}</td>
                  <td className={`${cell} text-right po-num`}>{num(l.qty)}</td>
                  {!merged && po.material.proforma && (
                    <>
                      <td className={`${cell} text-right po-num`}>{l.rate ? l.rate.toFixed(2) : ""}</td>
                      <td className={`${cell} text-right po-num`}>{l.discountPct ? l.discountPct : ""}</td>
                      <td className={`${cell} text-right po-num`}>{l.rate ? (l.rate * (1 - (l.discountPct ?? 0) / 100)).toFixed(2) : ""}</td>
                      <td className={`${cell} text-right po-num`}>{lineAmount(l).toFixed(2)}</td>
                    </>
                  )}
                  <td className={`${cell} ${l.remarks ? "bg-error-200 text-error" : ""}`}><Nums>{l.remarks}</Nums></td>
                  {merged && (
                    <>
                      <td className={`${cell} w-16 text-center po-num`}>{po.material.hardwareStock?.[hardwareKey(l)]?.stock !== undefined ? po.material.hardwareStock[hardwareKey(l)].stock!.toFixed(2) : ""}</td>
                      <td className={`${cell} w-16 text-center po-num`}>{Math.max(0, l.qty - (po.material.hardwareStock?.[hardwareKey(l)]?.stock ?? 0)).toFixed(2)}</td>
                    </>
                  )}
                </tr>
                )
              ))}
            </Fragment>
          ))}
          {!merged && po.material.proforma && (
            <tr className={`font-semibold ${THEME.hardware.head}`}>
              <td className={`${cell} text-right`} colSpan={7}>TOTAL</td>
              <td className={`${cell} text-right po-num`}>{num(lines.reduce((t, l) => t + l.qty, 0))}</td>
              {!workOrder && (
                <>
                  <td className={cell} colSpan={3} />
                  <td className={`${cell} text-right po-num`}>{lines.reduce((t, l) => t + lineAmount(l), 0).toFixed(2)}</td>
                </>
              )}
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

const PART_LABEL: Record<PoExportPart, string> = { full: "Unit Wise All Details", components: "Components", hardware: "Hardware", cabinets: "Cabinets", cutlist: "Cut List", ledger: "Hardware Product Ledger", "packing-pending": "Pending", "packing-completed": "Completed", "packing-transport": "Transport" };

function LedgerTable({ po, vendors }: { po: PurchaseOrder; vendors?: Vendor[] }) {
  const items = ledgerItems(po, vendors);
  return (
    <section className="break-inside-auto">
      <Band group="hardware" title="Hardware Product Ledger" count={items.length} unit="items" />
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr>
            {["Sr No", "Brand", "Category", "Article No", "Product Name", "Req. Qty", "Stock Qty"].map((h) => (
              <th key={h} rowSpan={2} className={`${cell} ${THEME.hardware.head} ${THEME.hardware.text} font-semibold uppercase ${h.endsWith("Qty") ? "text-right" : "text-left"}`}>{h}</th>
            ))}
            <th colSpan={6} className={`${cell} ${THEME.hardware.head} ${THEME.hardware.text} text-center font-semibold uppercase`}>Received Detail</th>
            <th rowSpan={2} className={`${cell} ${THEME.hardware.head} ${THEME.hardware.text} text-right font-semibold uppercase`}>Balance Qty</th>
          </tr>
          <tr>
            {["Bill No", "Bill Date", "Received Qty", "Amount", "Vendor Name", "Remark"].map((h) => (
              <th key={h} className={`${cell} ${THEME.hardware.head} ${THEME.hardware.text} font-semibold uppercase ${h === "Received Qty" || h === "Amount" ? "text-right" : "text-left"}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((it, itemIdx) => {
            const rows = it.receipts.length ? it.receipts : [null];
            return rows.map((r, i) => (
              <tr key={`${it.sr}-${i}`} className={`break-inside-avoid ${itemIdx % 2 ? "bg-grey-transparent" : ""} ${i === 0 && itemIdx > 0 ? "[&>td]:border-t [&>td]:border-t-grey-300" : ""}`}>
                {i === 0 && (
                  <>
                    <td rowSpan={rows.length} className={`${cell} po-num`}>{it.sr}</td>
                    <td rowSpan={rows.length} className={cell}>{it.brand}</td>
                    <td rowSpan={rows.length} className={cell}>{it.category}</td>
                    <td rowSpan={rows.length} className={cell}><Nums>{it.articleNo}</Nums></td>
                    <td rowSpan={rows.length} className={cell}><Nums>{it.name}</Nums></td>
                    <td rowSpan={rows.length} className={`${cell} text-right po-num`}>{num(it.req)}</td>
                    <td rowSpan={rows.length} className={`${cell} text-right po-num`}>{it.stock !== undefined ? it.stock.toFixed(2) : ""}</td>
                  </>
                )}
                <td className={`${cell} po-num`}>{r?.billNo ?? ""}</td>
                <td className={`${cell} po-num`}>{r?.date ? r.date.slice(0, 10).split("-").reverse().join("/") : ""}</td>
                <td className={`${cell} text-right po-num`}>{r ? num(r.qty) : ""}</td>
                <td className={`${cell} text-right po-num`}>{r ? r.amount.toFixed(2) : ""}</td>
                <td className={cell}><Nums>{r?.vendorName ?? ""}</Nums></td>
                <td className={cell}><Nums>{r?.remark ?? ""}</Nums></td>
                {i === 0 && <td rowSpan={rows.length} className={`${cell} text-right font-semibold po-num`}>{it.balance.toFixed(2)}</td>}
              </tr>
            ));
          })}
        </tbody>
      </table>
    </section>
  );
}

const DIRECT_CABINET_HEADERS = ["Sr", "Cabinet Type", "Cabinet Name", "Width", "Depth", "Height", "Qty", "Design", "Remarks", "Material", "External Colour", "Internal Colour"];
const DIRECT_CABINET_HEADERS_PRICED = ["Sr", "Cabinet Type", "Cabinet Name", "Width", "Depth", "Height", "Qty", "Design", "Remarks", "Material", "External Colour", "Internal Colour", "Sq.Ft", "Rate", "Amount"];
function DirectCabinetsTable({ po, title, vendor, vendors, edge }: { po: PurchaseOrder; title: string; vendor?: Vendor; vendors?: Vendor[]; edge?: Map<string, EdgeBand> }) {
  const nos = Object.keys(po.material.cabinets ?? {}).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
  if (nos.length === 0) return null;
  return (
    <section className="break-inside-auto">
      <Band group="carcass" title={title} count={nos.length} unit="cabinets" />
      <table className="w-full table-fixed border-collapse text-[10px] po-mid">
        <thead><Header group="carcass" headers={edge ? [...withGrain(noPrice(DIRECT_CABINET_HEADERS_PRICED)), ...EDGE_HEADERS] : po.material.proforma ? DIRECT_CABINET_HEADERS_PRICED : DIRECT_CABINET_HEADERS} fixed po={!po.material.proforma} /></thead>
        <tbody>
          {nos.map((no, i) => {
            const c = po.material.cabinets![String(no)];
            const rows = po.lines.filter((l) => l.srNo === no && l.group === "carcass");
            const common = (k: "internalColour" | "externalColour" | "material") => mostUsed(rows.map((l) => l[k])) || c[k] || "";
            const showComponents = !!po.material.proforma && rows.length > 0;
            return (
              <Fragment key={no}>
              <tr className={`po-row-bold ${i % 2 ? "bg-light-600" : ""}`}>
                <td className={`${cell} po-num`}>{no}</td>
                <td className={cell}><Nums>{c.label || c.designType || ""}</Nums></td>
                <td className={cell}><Nums>{c.cabinetName ?? ""}</Nums></td>
                <td className={`${cell} text-right po-num`}>{num(c.width)}</td>
                <td className={`${cell} text-right po-num`}>{num(c.depth)}</td>
                <td className={`${cell} text-right po-num`}>{num(c.height)}</td>
                <td className={`${cell} text-right po-num`}>{num(c.qty)}</td>
                <td className={`${cell} ${c.design ? RED_FILL : ""}`}><Nums>{c.design ?? ""}</Nums></td>
                <td className={`${cell} ${c.remark ? "bg-error-200 text-error" : ""}`}><Nums>{c.remark ?? ""}</Nums></td>
                <td className={cell}><Nums>{common("material")}</Nums></td>
                <td
                  className={cell}
                  style={highlightFor(po, { group: "carcass", externalColour: common("externalColour") }) ? { backgroundColor: highlightFor(po, { group: "carcass", externalColour: common("externalColour") }), color: "#000" } : undefined}
                >
                  <Nums>{common("externalColour")}</Nums>
                </td>
                <td className={cell} style={highlightInternal(po, { group: "carcass", internalColour: common("internalColour") }) ? { backgroundColor: highlightInternal(po, { group: "carcass", internalColour: common("internalColour") }), color: "#000" } : undefined}><Nums>{common("internalColour")}</Nums></td>
                {edge && <td className={cell} />}
                {po.material.proforma && (
                  <>
                    <td className={`${cell} text-right po-num`}>{rows.reduce((t, l) => t + l.sqft, 0).toFixed(edge ? 3 : 2)}</td>
                    {!edge && (
                      <>
                        <td className={cell} />
                        <td className={`${cell} text-right po-num`}>{rows.reduce((t, l) => t + lineAmount(l), 0).toFixed(2)}</td>
                      </>
                    )}
                  </>
                )}
                {edge && <EdgeCells />}
              </tr>
              {showComponents &&
                rows.map((l, k) => (
                  <tr key={l.id} className="bg-grey-transparent text-grey-700">
                    <td className={`${cell} po-num`}>{`${no}.${k + 1}`}</td>
                    <td className={cell} />
                    <td className={`${cell} pl-3`}><Nums>{l.description}</Nums></td>
                    <td className={`${cell} text-right po-num`}>{num(l.width)}</td>
                    <td className={`${cell} text-right po-num`}>{l.depth ? `${l.depth}` : ""}</td>
                    <td className={`${cell} text-right po-num`}>{num(l.height)}</td>
                    <td className={`${cell} text-right po-num`}>{num(l.qty)}</td>
                    <td className={`${cell} ${l.designType ? RED_FILL : ""}`}>{l.designType}</td>
                    <td className={`${cell} ${l.remarks ? "bg-error-200 text-error" : ""}`}><Nums>{l.remarks}</Nums></td>
                    <td className={cell}><Nums>{l.material}</Nums></td>
                    <td className={cell}><Nums>{l.externalColour}</Nums></td>
                    <td className={cell}><Nums>{l.internalColour}</Nums></td>
                    {edge && <td className={`${cell} whitespace-nowrap`}>{edge.get(l.id)?.grain === "h" ? "Horizontal" : edge.get(l.id)?.grain === "v" ? "Vertical" : ""}</td>}
                    <td className={`${cell} text-right po-num`}>{l.sqft.toFixed(edge ? 3 : 2)}</td>
                    {!edge && (
                      <>
                        <td className={`${cell} text-right po-num`}>{l.rate ? l.rate.toFixed(2) : ""}</td>
                        <td className={`${cell} text-right po-num`}>{lineAmount(l).toFixed(2)}</td>
                      </>
                    )}
                    {edge && <EdgeCells band={edge.get(l.id)} />}
                  </tr>
                ))}
              </Fragment>
            );
          })}
          {po.material.proforma && (
            <tr className={`font-semibold ${THEME.carcass.head}`}>
              <td className={`${cell} text-right`} colSpan={DIRECT_CABINET_HEADERS_PRICED.length - 3 + (edge ? 1 : 0)}>TOTAL</td>
              <td className={`${cell} text-right po-num`}>{po.lines.filter((l) => l.group === "carcass").reduce((t, l) => t + l.sqft, 0).toFixed(edge ? 3 : 2)}</td>
              {edge ? (
                <td className={cell} colSpan={4} />
              ) : (
                <>
                  <td className={cell} />
                  <td className={`${cell} text-right po-num`}>{po.lines.filter((l) => l.group === "carcass").reduce((t, l) => t + lineAmount(l), 0).toFixed(2)}</td>
                </>
              )}
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

function CabinetSummaryTable({ po, noComponentCabinets, vendor, vendors, workOrder = false }: { po: PurchaseOrder; noComponentCabinets: Set<number>; vendor?: Vendor; vendors?: Vendor[]; workOrder?: boolean }) {
  const moved = (l: PurchaseOrderLine) => l.group === "carcass" && !noComponentCabinets.has(l.srNo);
  const direct = !!po.material.direct;
  const poOther: PurchaseOrder = direct ? po : { ...po, lines: po.lines.map((l) => (moved(l) ? { ...l, group: "other-panel" as const } : l)) };
  const poCarcass: PurchaseOrder = direct ? po : { ...po, lines: po.lines.filter((l) => !moved(l)) };
  const edge = workOrder ? edgeBandByLine(po) : undefined;
  return (
    <>
      {groupsFor("full").map((g) => {
        if (g.key === "hardware") {
          const hw = po.lines.filter((l) => l.group === "hardware");
          return po.material.proforma && hw.length > 0 ? <HardwareTable key={g.key} title={`${g.code}. ${g.label}`} lines={hw} po={po} vendors={vendors} merged={false} workOrder={workOrder} /> : null;
        }
        if (g.key === "carcass" && direct) return <DirectCabinetsTable key={g.key} po={po} title={`${g.code}. ${g.label}`} vendor={vendor} vendors={vendors} edge={edge} />;
        const src = g.key === "other-panel" ? poOther : g.key === "carcass" ? poCarcass : po;
        const lines = src.lines.filter((l) => l.group === g.key);
        if (lines.length === 0) return null;
        return <PanelTable key={g.key} group={g.key} title={`${g.code}. ${g.label}`} lines={lines} po={src} plain hideRows={noComponentCabinets} edge={edge} />;
      })}
    </>
  );
}

function originalSr(po: PurchaseOrder): Map<string, string> {
  const m = new Map<string, string>();
  for (const g of groupsFor("full")) for (const c of byCabinet(po, g.key)) for (const r of c.rows) m.set(r.l.id, r.sr);
  return m;
}

function packingView(po: PurchaseOrder, mode: "pending" | "completed", srOf: Map<string, string>, tr?: number): PurchaseOrder {
  const lines = po.lines.flatMap((l) => {
    const pieces = po.material.packing?.[`${srOf.get(l.id) ?? ""}|${l.description}|${l.width}x${l.height}`]?.pieces ?? [];
    const qty = Math.max(0, Math.round(l.qty));
    const done = Array.from({ length: qty }, (_, k) => !!pieces[k]?.done && (tr === undefined || (pieces[k].tr ?? 0) === tr)).filter(Boolean).length;
    const n = mode === "completed" ? done : qty - done;
    return n > 0 ? [{ ...l, qty: n, sqft: qty ? (l.sqft * n) / qty : l.sqft }] : [];
  });
  return { ...po, lines };
}

export function PurchaseOrderSheet({ po: poIn, vendor, vendors, customer, quoteNumber, branding, part = "full", template, transportIndex = 0, noComponentCabinets = new Set<number>(), workOrder = false }: { workOrder?: boolean; transportIndex?: number; template?: QuoteTemplateSettings; noComponentCabinets?: Set<number>; po: PurchaseOrder; vendor?: Vendor; customer?: Customer; quoteNumber?: string; branding: Branding; part?: PoExportPart; vendors?: Vendor[] }) {
  const slipMode = part === "packing-pending" ? "pending" : part === "packing-completed" || part === "packing-transport" ? "completed" : undefined;
  const slipTr = part === "packing-transport" ? transportIndex : undefined;
  const srOf = originalSr(poIn);
  const po = slipMode ? packingView(poIn, slipMode, srOf, slipTr) : poIn;
  const groups = groupsFor(part).filter((g) => po.lines.some((l) => l.group === g.key));
  const partial = part === "components" || part === "hardware" || !!slipMode;
  const details = poDetailSections(po, { vendor, customer, quoteNumber, branding });
  const card = (title: string) => {
    const sec = details.find((d) => d.title === title);
    if (!sec) return null;
    const short: Record<string, string> = { "Shutter Raw Material": "Raw Material", "Cabinet Raw Material": "Raw Material", "Internal Brand & Colour": "Internal", "External Brand & Colour": "External" };
    const extra = title === "Shutter Details" ? po.material.additionalExternal?.shutter : title === "Cabinet Details" ? po.material.additionalExternal?.cabinet : undefined;
    const rows = [
      ...(title === "Customer Details" ? sec.rows.filter(([k]) => k !== "Mobile" && k !== "Address") : sec.rows),
      ...(extra && extra.length ? ([["Additional External", extra.join("\n"), po.material.additionalColors?.[title === "Shutter Details" ? "shutter" : "cabinet"] ?? {}]] as InfoRow[]) : []),
    ]
      .filter(([, v]) => v)
      .map(([k, v, c]) => [title === "Shutter Details" || title === "Cabinet Details" ? (short[k] ?? k) : k, v, c] as InfoRow);
    return <Info title={title} rows={rows} />;
  };

  const cutList = part === "cutlist" && (
    <table className="w-full border-collapse text-[10px]">
      <thead><Header group="carcass" headers={cutListHeaders(po)} /></thead>
      <tbody>
        {(() => {
          const rows = cutListRows(po);
          const n = (v: string | number | undefined) => Number(v) || 0;
          const blocks: (string | number)[][][] = [];
          if (po.material.proforma) {
            for (const r of rows) {
              const last = blocks[blocks.length - 1];
              const same = last && [10, 7, 12, 11].every((k) => String(last[0][k]) === String(r[k]));
              if (same) last.push(r);
              else blocks.push([r]);
            }
          } else blocks.push(rows);
          return blocks.map((block, bi) => (
            <Fragment key={bi}>
              {block.map((r, i) => (
                <tr key={i} className={i % 2 ? "bg-light-600" : ""}>
                  {r.map((v, j) => (
                    <td
                      key={j}
                      className={`${cell} ${typeof v === "number" && j > 0 ? "text-right po-num" : ""} ${po.material.proforma && v !== "" ? (j === 3 ? RED_FILL : j === r.length - 1 ? "bg-error-200 text-error" : "") : ""}`}
                    >
                      {typeof v === "string" ? <Nums>{v}</Nums> : v}
                    </td>
                  ))}
                </tr>
              ))}
              {po.material.proforma && (
                <>
                  <tr className="font-semibold bg-grey-transparent">
                    <td className={`${cell} text-right`} colSpan={8}>TOTAL</td>
                    <td className={`${cell} text-right po-num`}>{block.reduce((t, r) => t + n(r[8]), 0)}</td>
                    <td className={`${cell} text-right po-num`}>{block.reduce((t, r) => t + n(r[9]), 0).toFixed(2)}</td>
                    <td className={cell} colSpan={4} />
                  </tr>
                  <tr aria-hidden>
                    <td className="h-3" colSpan={14} />
                  </tr>
                </>
              )}
            </Fragment>
          ));
        })()}
      </tbody>
    </table>
  );

  return (
    <div className="flex flex-col gap-4 bg-white p-6 font-heading text-[11px] text-grey-900 [&_*]:font-heading">
      <div className="flex flex-col items-end gap-2">
        <div className="flex w-full items-center justify-between gap-6 border-b-2 p-4" style={{ borderColor: LETTERHEAD }}>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-xl font-bold uppercase tracking-wide" style={{ color: LETTERHEAD }}>{branding.companyName}</h1>
            <p className="text-grey-600"><Nums>{branding.address}</Nums></p>
            <p className="text-grey-600">
              <Nums>{branding.email}</Nums> &nbsp;·&nbsp; <Nums>{branding.phone}</Nums> &nbsp;·&nbsp; GST <Nums>{COMPANY_GST}</Nums>
            </p>
          </div>
          <div className="isolate inline-flex shrink-0" style={{ backgroundColor: "var(--pdf-logo, #9E7676)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={branding.logoDataUrl || "/the-furn-logo.png"} alt="" className="h-16 w-auto mix-blend-lighten" />
          </div>
        </div>
        <div className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-5 py-2 ${workOrder ? "" : "bg-primary text-white"}`} style={workOrder ? { color: "#9E7676" } : undefined}>
          <span className="po-title-bold text-base font-bold uppercase tracking-wider">
            {part === "ledger" ? "Hardware Product Ledger" : workOrder ? "Production Work Order" : po.material.proforma && (part === "components" || slipMode) ? "Packing Slip" : part === "components" || part === "hardware" ? "Material Slip" : po.material.proforma ? "Proforma Invoice" : "Purchase Order"}
          </span>
          {part !== "cabinets" && part !== "ledger" && !(po.material.proforma && part === "components") && <span className="po-title-bold text-[13px] font-bold">· {part === "packing-transport" ? psLabel(po.poNumber, transportIndex) : PART_LABEL[part]}</span>}
          {workOrder ? (
            <span className="po-title-bold po-num text-base font-bold uppercase tracking-wider">: {po.poNumber || "Number not set"}</span>
          ) : (
            <span className="po-title-bold text-[13px] font-bold">· <Nums>{po.poNumber || "Number not set"}</Nums></span>
          )}
        </div>
      </div>

      {part === "ledger" ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-2">
            {details.filter((sec) => sec.title === "Customer Details").map((sec) => (
              <Info key={sec.title} title={sec.title} rows={sec.rows} />
            ))}
            {card(po.material.proforma ? "Dealer Details" : "Vendor Details")}
            {card(po.material.proforma ? "Proforma Details" : "Purchase Order Details")}
          </div>
        </div>
      ) : partial ? (
        <div className="grid grid-cols-3 gap-3">
          {po.material.proforma && (part === "components" || !!slipMode) && card("Dealer Details")}
          {details.filter((sec) => sec.title === "Customer Details").map((sec) => (
            <Info key={sec.title} title={sec.title} rows={sec.rows} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {card(po.material.proforma ? "Dealer Details" : "Vendor Details")}
          {card("Shutter Details")}
          {card("Cabinet Details")}
          {card(po.material.proforma ? "Proforma Details" : "Purchase Order Details")}
        </div>
      )}

      {!cutList && groups.length > 1 && (
        <div className="flex flex-wrap items-center gap-4 text-[10px] text-grey-600">
          {groups.map((g) => (
            <span key={g.key} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-sm ${THEME[g.key].band}`} />
              {g.label}
            </span>
          ))}
        </div>
      )}

      {part === "cabinets" && <CabinetSummaryTable po={po} noComponentCabinets={noComponentCabinets} vendor={vendor} vendors={vendors} workOrder={workOrder} />}
      {cutList}
      {part === "ledger" && <LedgerTable po={po} vendors={vendors} />}

      {!cutList && groups.map((g) => {
        const lines = po.lines.filter((l) => l.group === g.key);
        const title = `${g.code}. ${g.label}`;
        return g.key === "hardware" ? (
          <HardwareTable key={g.key} title={title} lines={lines} po={po} vendors={vendors} merged={part === "hardware"} />
        ) : (
          <PanelTable key={g.key} group={g.key} title={title} lines={lines} po={po} hideRows={noComponentCabinets} slip={!!po.material.proforma && (part === "components" || !!slipMode)} slipMode={slipMode} srOf={srOf} slipTr={slipTr} />
        );
      })}

      {po.material.proforma && part === "cabinets" && (() => {
        const t = poTotals(po);
        const inr = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const rows: [string, string, boolean?][] = [
          ["Sub Total", inr(t.amount)],
          ...(po.discountPct ? ([[`Discount (${po.discountPct}%)`, `- ${inr(t.discount)}`]] as [string, string][]) : []),
          ["Taxable Amount", inr(t.taxable)],
          ...(po.gstMode === "intra" ? ([["CGST @ 9%", inr(t.centralGst)], ["SGST @ 9%", inr(t.stateGst)]] as [string, string][]) : ([["IGST @ 18%", inr(t.igst)]] as [string, string][])),
          ...(po.roundOff ? ([["Round Off", inr(po.roundOff)]] as [string, string][]) : []),
          ["Grand Total", inr(t.final), true],
        ];
        return (
          <div className="flex items-start justify-between gap-4 break-inside-avoid">
            <div className="min-h-24 flex-1 rounded-lg border border-grey-100 p-3">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-grey-500">Additional Remarks</p>
              <p className="whitespace-pre-wrap">{po.remarks || "—"}</p>
            </div>
            {workOrder && (
              <table className="w-80 shrink-0 border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th className="border border-grey-200 bg-light-600 px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wider text-grey-700">Summary</th>
                    <th className="border border-grey-200 bg-light-600 px-2 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wider text-grey-700">Sq.Ft</th>
                  </tr>
                </thead>
                <tbody>
                  {PO_GROUPS.filter((g) => g.key !== "hardware").map((g) => (
                    <tr key={g.key}>
                      <td className="border border-grey-200 px-2 py-1">{g.code}. {g.label}</td>
                      <td className="border border-grey-200 px-2 py-1 text-right po-num">{po.lines.filter((l) => l.group === g.key).reduce((n, l) => n + l.sqft, 0).toFixed(3)}</td>
                    </tr>
                  ))}
                  <tr className="bg-light-600 font-bold">
                    <td className="border border-grey-200 px-2 py-1">Total Sq.Ft</td>
                    <td className="border border-grey-200 px-2 py-1 text-right po-num">{po.lines.reduce((n, l) => n + (l.group === "hardware" ? 0 : l.sqft), 0).toFixed(3)}</td>
                  </tr>
                </tbody>
              </table>
            )}
            {!workOrder && (
            <div className="flex shrink-0 items-start gap-4">
            <table className="w-96 border-collapse text-[11px]">
              <thead>
                <tr>
                  <th className="border border-grey-200 bg-light-600 px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wider text-grey-700">Productwise Total</th>
                  <th className="border border-grey-200 bg-light-600 px-2 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wider text-grey-700">Sq.Ft</th>
                  <th className="border border-grey-200 bg-light-600 px-2 py-1.5 text-right text-[10px] font-semibold uppercase tracking-wider text-grey-700">Amount</th>
                </tr>
              </thead>
              <tbody>
                {PO_GROUPS.map((g) => {
                  const gl = po.lines.filter((l) => l.group === g.key);
                  return (
                    <tr key={g.key}>
                      <td className="border border-grey-200 px-2 py-1">{g.code}. {g.label}</td>
                      <td className="border border-grey-200 px-2 py-1 text-right po-num">{g.key === "hardware" ? "-" : inr(gl.reduce((n, l) => n + l.sqft, 0))}</td>
                      <td className="border border-grey-200 px-2 py-1 text-right po-num">{inr(gl.reduce((n, l) => n + lineAmount(l), 0))}</td>
                    </tr>
                  );
                })}
                <tr className="bg-light-600 font-bold">
                  <td className="border border-grey-200 px-2 py-1">Grand Total</td>
                  <td className="border border-grey-200 px-2 py-1 text-right po-num">{inr(po.lines.reduce((n, l) => n + (l.group === "hardware" ? 0 : l.sqft), 0))}</td>
                  <td className="border border-grey-200 px-2 py-1 text-right po-num">{inr(t.amount)}</td>
                </tr>
              </tbody>
            </table>
            <table className="w-80 border-collapse text-[11px]">
              <thead>
                <tr><th colSpan={2} className="border border-grey-200 bg-light-600 px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wider text-grey-700">Amount Summary</th></tr>
              </thead>
              <tbody>
                {rows.map(([label, value, strong]) => (
                  <tr key={label} className={strong ? "font-bold" : ""}>
                    <td className={`border border-grey-200 px-2 py-1 ${strong ? "bg-light-600" : ""}`}>{label}</td>
                    <td className={`border border-grey-200 px-2 py-1 text-right po-num ${strong ? "bg-light-600" : ""}`}>{strong ? "\u20B9 " : ""}{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            )}
          </div>
        );
      })()}

      {!(po.material.proforma && part === "cabinets") && (
      <div className="flex items-start justify-between gap-6 break-inside-avoid">
        <div className="flex-1 rounded-lg border border-grey-100 p-3">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-grey-500">Additional Remarks</p>
          <p className="whitespace-pre-wrap">{po.remarks || "—"}</p>
        </div>
      </div>
      )}

      {template && !partial && !cutList && part !== "ledger" && !workOrder && (
        <div className="flex flex-col gap-3">
          <ClauseList title="Notes" items={template.notes} />
          <ClauseList title="Terms" items={template.terms} />
          <ClauseList title="Payment Terms" items={template.paymentTerms} />
          {template.banking.bankName && (
            <Info
              title="Bank Details"
              rows={[
                ["Bank", template.banking.bankName],
                ["Branch", template.banking.branch],
                ["Account Name", template.banking.accountName],
                ["Account No", template.banking.accountNumber],
                ["IFSC", template.banking.ifscCode],
              ]}
            />
          )}
        </div>
      )}

      {workOrder ? (
        <div className="mt-6 grid grid-cols-4 gap-8 break-inside-avoid">
          {["Prepared By", "Checked By", "Received By", template?.signature.signatureTitle || "Authorised Signature"].map((t) => (
            <div key={t} className="flex flex-col items-center gap-12 pt-1">
              <p className="text-[14px] font-semibold">&nbsp;</p>
              <p className="w-full border-t border-grey-700 pt-1 text-center">{t}</p>
            </div>
          ))}
        </div>
      ) : (
      <div className="mt-6 flex justify-end break-inside-avoid">
        <div className="flex w-80 flex-col items-center gap-12">
          <p className="text-[14px] font-semibold">For, {template?.signature.companyName || branding.companyName}</p>
          <div className="flex w-full flex-col items-center gap-1 pt-1 text-center">
            <p>{template?.signature.signatureTitle || "Authorised Signature"}</p>
            {template?.signature.additionalFooterText && <p className="text-[10px] text-grey-500">{template.signature.additionalFooterText}</p>}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
