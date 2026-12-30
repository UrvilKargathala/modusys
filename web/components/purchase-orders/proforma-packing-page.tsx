"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { nextWorkOrderNo, withWorkOrder, workOrderView, workOrdersOf } from "@/lib/purchase-orders/pi-progress";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Boxes, Check, Download, FileText, History, Pencil, Layers, Plus, Printer, Ruler, RotateCcw, Save, Scissors, Send, Store, Tag, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SpecTable, L, V } from "@/components/quotes/create/spec-table";
import { PoWhereSelect } from "@/components/purchase-orders/po-where-select";
import { CUT_SHEET, ProformaCutList, cutGroups, printWithLetterhead, sheetsNeeded, type CutRow } from "@/components/purchase-orders/proforma-cutlist";
import { hardwareKey } from "@/components/purchase-orders/po-hardware-tab";
import { SelectField } from "@/components/shared/select-field";
import { useMaterialItems } from "@/lib/store/material-spec-store";
import { Input } from "@/components/ui/input";
import { toastStore } from "@/lib/store/toast-store";
import { purchaseOrdersStore, usePurchaseOrders } from "@/lib/store/purchase-orders-store";
import { useAllVendors } from "@/lib/store/vendors-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useQuotes } from "@/lib/store/quotes-store";
import { usePurchaseTemplateSettings } from "@/lib/store/quote-template-store";
import { useCurrentUser } from "@/lib/auth/session";
import { MFG_STEPS, asPoStatus, mergeProcurement, mostUsed, poStatusLabel, type ExtraHardware, type ProcItem, type MfgStep, type PoMaterial, type PurchaseOrder } from "@shared/purchase-order";
import { PoHardwareSelect } from "@/components/purchase-orders/po-hardware-select";
import { formatPoDate } from "@/components/purchase-orders/po-dates";
import { MfgHistoryDialog, componentRows, pieceLabelOf } from "@/components/purchase-orders/mfg-history-dialog";
import { cn } from "@/lib/utils";
import { cutListHeaders, poDetailSections, psLabel } from "@/lib/purchase-orders/purchase-order-export";
import { typedNote } from "@/lib/capital-first";
import { unsaved } from "@/lib/unsaved/unsaved-store";
import { useUnsaved } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

function UsedColourSelect({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  const list = [...new Set([...options, value].filter(Boolean))];
  return (
    <SelectField value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full rounded-lg border border-grey-100 bg-card px-3 text-sm font-body text-grey-900 outline-none focus:border-primary">
      <option value="">Select colour</option>
      {list.map((c) => <option key={c} value={c}>{c}</option>)}
    </SelectField>
  );
}

type FieldEdit = { value: string; onChange: (v: string) => void; type?: "date"; placeholder?: string };
function LockedFields({ rows, edits }: { rows: [string, string][]; edits?: Record<string, FieldEdit> }) {
  const cell = (k: string, v: string) =>
    edits?.[k] ? (
      <input aria-label={k} type={edits[k].type ?? "text"} value={edits[k].value} onChange={(e) => edits[k].onChange(e.target.value)} placeholder={edits[k].placeholder} className="w-full rounded-md border border-grey-100 bg-white px-2 py-1 font-number text-grey-900 outline-none focus:border-primary" />
    ) : (
      <span className="block whitespace-pre-line px-1 py-1 font-number text-grey-900">{v || "—"}</span>
    );
  const trs: React.ReactNode[] = [];
  for (let i = 0; i < rows.length; i += 2) {
    const a = rows[i];
    const c = rows[i + 1];
    trs.push(
      <tr key={i}>
        <L>{a[0]}</L>
        <V>{cell(a[0], a[1])}</V>
        {c ? (
          <>
            <L>{c[0]}</L>
            <V>{cell(c[0], c[1])}</V>
          </>
        ) : (
          <td colSpan={2} />
        )}
      </tr>
    );
  }
  return <SpecTable>{trs}</SpecTable>;
}

function MaterialDetailsLocked({ po }: { po: PurchaseOrder }) {
  type Entry = NonNullable<PoMaterial["finishEntries"]>[number];
  const common = (groups: string[], k: "internalColour" | "externalColour") => mostUsed(po.lines.filter((l) => groups.includes(l.group)).map((l) => l[k]).filter(Boolean));
  const entries: Entry[] =
    po.material.finishEntries?.map((e) => ({ ...e, where: e.where === "shutter" ? "Shutter" : e.where === "cabinets" || e.where === "All Cabinets" ? "Carcass" : e.where })) ?? [
      { id: "fe-shutter", where: "Shutter", rawMaterial: po.material.shutterRawMaterial, internal: common(["shutter"], "internalColour"), external: common(["shutter"], "externalColour") },
      { id: "fe-cabinets", where: "Carcass", rawMaterial: po.material.cabinetRawMaterial, internal: common(["carcass", "other-panel"], "internalColour"), external: common(["carcass", "other-panel"], "externalColour") },
    ];
  const inPart = (e: Entry, part: "raw" | "primary" | "secondary") =>
    part === "secondary" ? e.id.startsWith("s-")
    : e.id.startsWith("s-") ? false
    : part === "raw" ? e.id.startsWith("r-") || (!e.id.startsWith("p-") && !!e.rawMaterial)
    : e.id.startsWith("p-") || (!e.id.startsWith("r-") && !!(e.internal || e.external));
  const list = (v: string) => v.split("||").map((x) => x.trim()).filter(Boolean).join(", ");
  const where = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean).join(", ");
  const table = (title: string, part: "raw" | "primary" | "secondary") => {
    const rows = entries.filter((e) => inPart(e, part));
    if (rows.length === 0) return null;
    const heads = part === "raw" ? ["Raw Material", "Use For"] : ["Use For", "Internal Colour", "External Colour"];
    return (
      <div className="po-dense finish-table flex flex-col gap-2">
        <h3 className="font-heading text-base font-semibold text-grey-900">{title}</h3>
        <div className="overflow-x-auto rounded-lg border border-grey-100 bg-white">
          <table className="w-full text-left">
            <thead><tr>{heads.map((h) => <th key={h} className="px-4 py-2 text-left font-body font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className="border-t border-grey-100">
                  {part === "raw" ? (
                    <><td className="px-4 py-2 font-body text-grey-900">{e.rawMaterial || "—"}</td><td className="px-4 py-2 font-body text-grey-900">{where(e.where) || "—"}</td></>
                  ) : (
                    <><td className="px-4 py-2 font-body text-grey-900">{where(e.where) || "—"}</td><td className="px-4 py-2 font-body text-grey-900">{list(e.internal) || "—"}</td><td className="px-4 py-2 font-body text-grey-900">{list(e.external) || "—"}</td></>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  if (!entries.some((e) => e.rawMaterial || e.internal || e.external)) return null;
  return (
    <section className="flex flex-col gap-4">
      <div className="grid items-start gap-x-6 gap-y-4 xl:grid-cols-2">
        {table("Raw Material Detail", "raw")}
        {table("Primary Color Selection", "primary")}
        {table("Secondary Color Selection", "secondary")}
      </div>
    </section>
  );
}

type BandNeed = { code: string; width: string; len: number; pct: number; total: number; bandWidth: string; bandThk: string };
function MaterialProcurement({ po, cutRows, bands, branding, extra, onSend }: { po: PurchaseOrder; cutRows: CutRow[]; bands: BandNeed[]; branding: { companyName: string; logoDataUrl?: string }; extra?: { rows: ExtraHardware[]; onChange: (rows: ExtraHardware[]) => void }; onSend?: (items: Omit<ProcItem, "stock" | "receipts">[]) => Promise<void> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [sending, setSending] = useState(false);
  const editExtra = (id: string, patch: Partial<ExtraHardware>) => extra?.onChange(extra.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addExtra = (kind: ExtraHardware["kind"]) => extra?.onChange([...extra.rows, { id: `xh-${Date.now()}`, kind, brand: "", category: "", description: "", articleNo: "", unit: "", qty: 1 }]);
  const boards = useMemo(
    () => cutGroups(cutRows).map(([key, g]) => ({
      key,
      first: g.rows[0],
      pieces: g.rows.reduce((n, r) => n + r.qty, 0),
      sqft: g.rows.reduce((n, r) => n + (r.w * r.h * r.qty) / 92903.04, 0),
      ...sheetsNeeded(g.rows),
    })),
    [cutRows]
  );
  const hardware = useMemo(() => {
    const sum = (loose: boolean) => {
      const m = new Map<string, { brand: string; category: string; description: string; articleNo: string; unit: string; qty: number }>();
      for (const l of po.lines) {
        const inCabinet = !!po.material.cabinets[String(l.srNo)];
        if (l.group !== "hardware" || inCabinet === loose) continue;
        const k = hardwareKey(l);
        const e = m.get(k) ?? { brand: l.brand, category: l.category, description: l.description, articleNo: l.articleNo, unit: l.unit, qty: 0 };
        e.qty += l.qty;
        m.set(k, e);
      }
      const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
      return [...m.values()].sort((a, b) => cmp(a.brand, b.brand) || cmp(a.category, b.category) || cmp(a.description, b.description));
    };
    return { cabinet: sum(false), misc: sum(true) };
  }, [po]);
  const q = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
  const th = "whitespace-nowrap px-4 py-2 text-left font-body font-semibold";
  const td = "px-4 py-2 font-body text-grey-900";
  const tdn = "px-4 py-2 text-right font-number text-grey-900";
  const table = (title: string, heads: string[], numCols: number, body: React.ReactNode, foot?: React.ReactNode, empty = "Nothing to buy.", action?: React.ReactNode) => (
    <div className="po-dense finish-table flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-base font-semibold text-grey-900">{title}</h3>
        {action}
      </div>
      <div className="overflow-x-auto rounded-lg border border-grey-100 bg-white">
        <table className="w-full text-left">
          <thead className="bg-[var(--table-head)]"><tr>{heads.map((h, i) => <th key={h} className={`${th} ${i >= heads.length - numCols ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>{body ?? <tr><td colSpan={heads.length} className="px-4 py-6 text-center text-grey-400">{empty}</td></tr>}</tbody>
          {foot}
        </table>
      </div>
    </div>
  );
  const cellInput = "h-7 w-full min-w-[80px] rounded-md border border-grey-100 bg-white px-2 text-sm font-body text-grey-900 outline-none focus:border-primary";
  const hwTable = (title: string, list: typeof hardware.cabinet, empty: string, kind: ExtraHardware["kind"]) => {
    const added = extra?.rows.filter((r) => r.kind === kind) ?? [];
    const rows = [
      ...list.map((h, i) => (
        <tr key={i} className="border-t border-grey-100">
          <td className={td}>{h.brand || "—"}</td><td className={td}>{h.category || "—"}</td><td className={td}>{h.description || "—"}</td><td className={`${td} font-number`}>{h.articleNo || "—"}</td><td className={td}>{h.unit || "—"}</td><td className={tdn}>{q(h.qty)}</td>
        </tr>
      )),
      ...added.map((r) => (
        <tr key={r.id} className="border-t border-grey-100 bg-primary-transparent/40">
          {(["brand", "category", "description", "articleNo"] as const).map((k) => (
            <td key={k} className="px-1 py-0.5">
              <PoHardwareSelect field={k} line={r} onChange={(f) => editExtra(r.id, { brand: f.brand ?? r.brand, category: f.category ?? r.category, description: f.description ?? r.description, articleNo: f.articleNo ?? r.articleNo, unit: f.unit ?? r.unit })} />
            </td>
          ))}
          <td className={td}>{r.unit || "—"}</td>
          <td className="px-2 py-1">
            <div className="flex items-center justify-end gap-1">
              <input type="number" min={0} aria-label={`Qty of added ${title}`} value={r.qty} onChange={(e) => editExtra(r.id, { qty: Math.max(0, Number(e.target.value) || 0) })} className={cn(cellInput, "min-w-[60px] w-20 text-right font-number")} />
              <button type="button" aria-label={`Remove added ${title} row`} onClick={() => extra!.onChange(extra!.rows.filter((x) => x.id !== r.id))} className="no-print rounded-md p-1 text-grey-400 hover:bg-error-transparent hover:text-error">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </td>
        </tr>
      )),
    ];
    return table(title, ["Brand", "Category", "Description", "Article No", "Unit", "Qty"], 1, rows.length ? rows : null, undefined, empty,
      extra ? (
        <Button type="button" size="sm" variant="outline" className="no-print" onClick={() => addExtra(kind)}>
          <Plus className="h-4 w-4" /> Add {title}
        </Button>
      ) : undefined);
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end gap-2">
        {onSend && (
          <Button type="button" size="sm" disabled={sending} onClick={async () => {
            const items: Omit<ProcItem, "stock" | "receipts">[] = [
              ...boards.map((b) => ({ key: `board|${b.key}`, kind: "board" as const, brand: "", category: "Board", articleNo: "", name: [b.first.material, b.first.thk ? `${b.first.thk} mm` : "", [b.first.internal, b.first.external].filter(Boolean).join(" / ")].filter(Boolean).join(" · "), unit: "Sheet", req: b.sheets })),
              ...bands.map((b) => ({ key: `band|${b.code}|${b.width}`, kind: "band" as const, brand: "", category: "Edge Band", articleNo: b.code, name: [b.code, b.bandWidth && b.bandThk ? `${b.bandWidth} x ${b.bandThk} mm` : "", b.width ? `for ${b.width} mm panel` : ""].filter(Boolean).join(" · "), unit: "Mtr", req: Math.round(b.total * 100) / 100 })),
              ...[...hardware.cabinet, ...hardware.misc, ...(extra?.rows ?? []).filter((r) => r.description || r.articleNo)].reduce((m, h) => {
                const key = `hw|${h.brand}|${h.articleNo}|${h.description}`;
                const e = m.get(key);
                m.set(key, e ? { ...e, req: e.req + h.qty } : { key, kind: "hardware" as const, brand: h.brand, category: h.category, articleNo: h.articleNo, name: h.description, unit: h.unit, req: h.qty });
                return m;
              }, new Map<string, Omit<ProcItem, "stock" | "receipts">>()).values(),
            ];
            setSending(true);
            try { await onSend(items); } finally { setSending(false); }
          }}>
            <Send className="h-4 w-4" /> Send to Procurement
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" onClick={() => ref.current && printWithLetterhead(ref.current, `Material Procurement ${po.poNumber}`, branding, po.poNumber, "Material Procurement")}>
          <Download className="h-4 w-4" /> PDF
        </Button>
      </div>
      <div ref={ref} className="flex flex-col gap-4">
        {table(
          "Boards",
          ["Material", "Thickness", "Internal Colour", "External Colour", "Pieces", "Area (Sq.Ft)", `Sheets (${CUT_SHEET.l} x ${CUT_SHEET.w})`],
          3,
          boards.length ? boards.map((b) => (
            <tr key={b.key} className="border-t border-grey-100">
              <td className={td}>{b.first.material || "—"}</td><td className={`${td} font-number`}>{b.first.thk ? `${b.first.thk} mm` : "—"}</td><td className={td}>{b.first.internal || "—"}</td><td className={td}>{b.first.external || "—"}</td>
              <td className={tdn}>{b.pieces}</td><td className={tdn}>{b.sqft.toFixed(2)}</td>
              <td className={`${tdn} font-semibold`}>{b.sheets}{b.unfit ? <span className="ml-1 font-normal text-error" title="Pieces bigger than the sheet">+{b.unfit} too big</span> : null}</td>
            </tr>
          )) : null,
          boards.length ? (
            <tfoot><tr className="border-t border-grey-100 bg-[var(--table-head)] font-semibold">
              <td className={td} colSpan={4}>Total</td>
              <td className={tdn}>{boards.reduce((n, b) => n + b.pieces, 0)}</td><td className={tdn}>{boards.reduce((n, b) => n + b.sqft, 0).toFixed(2)}</td><td className={tdn}>{boards.reduce((n, b) => n + b.sheets, 0)}</td>
            </tr></tfoot>
          ) : undefined,
          "No components with a width, height and quantity."
        )}
        {table(
          "Edge Band",
          ["Edge Band Code", "Panel Thickness", "Edge Band Width", "Edge Band Thickness", "Qty (Mtr)", "Wastage %", "Total Qty (Mtr)"],
          3,
          bands.length ? bands.map((b) => (
            <tr key={`${b.code}|${b.width}`} className="border-t border-grey-100">
              <td className={`${td} font-number font-semibold`}>{b.code}</td><td className={`${td} font-number`}>{b.width ? `${b.width} mm` : "—"}</td><td className={`${td} font-number`}>{b.bandWidth ? `${b.bandWidth} mm` : "—"}</td><td className={`${td} font-number`}>{b.bandThk ? `${b.bandThk} mm` : "—"}</td>
              <td className={tdn}>{(b.len / 1000).toFixed(2)}</td><td className={tdn}>{b.pct}</td><td className={`${tdn} font-semibold`}>{b.total.toFixed(2)}</td>
            </tr>
          )) : null,
          bands.length ? (
            <tfoot><tr className="border-t border-grey-100 bg-[var(--table-head)] font-semibold">
              <td className={td} colSpan={6}>Total</td><td className={tdn}>{bands.reduce((n, b) => n + b.total, 0).toFixed(2)}</td>
            </tr></tfoot>
          ) : undefined,
          "No edge band yet. Set it on the Edge Band tab."
        )}
        {hwTable("Hardware", hardware.cabinet, "No cabinet hardware on this order.", "cabinet")}
        {hwTable("Misc Hardware", hardware.misc, "No loose hardware on this order.", "misc")}

      </div>
    </div>
  );
}

type Piece = { done: boolean; note: string; seq?: number; tr?: number; steps?: Partial<Record<MfgStep, boolean>>; dates?: Partial<Record<MfgStep, string>> };
type Packing = Record<string, { pieces: Piece[] }>;

export function ProformaPackingPage({ id, mode = "packing", woId }: { id: string; mode?: "packing" | "production" | "manufacturing"; woId?: string }) {
  const isProd = mode === "production";
  const isMfg = mode === "manufacturing";
  const isPack = mode === "packing";
  const router = useRouter();
  const orders = usePurchaseOrders();
  const stored = orders.find((o) => o.id === id);
  const wo = useMemo(() => (stored && isProd ? (woId !== undefined ? workOrdersOf(stored).find((w) => w.id === woId) : workOrdersOf(stored)[0]) : stored && woId !== undefined ? workOrdersOf(stored).find((w) => w.id === woId) : undefined), [stored, isProd, woId]);
  const po = useMemo(() => (stored && (isProd || woId !== undefined) ? (wo ? workOrderView(stored, wo) : undefined) : stored), [stored, isProd, woId, wo]);
  const vendors = useAllVendors();
  const quoteNo = useQuoteNo();
  const customers = useCustomers();
  const quotes = useQuotes();
  const settings = usePurchaseTemplateSettings();
  const [packing, setPacking] = useState<Packing>({});
  const [dirty, setDirty] = useState(false);
  const user = useCurrentUser();
  const EDIT_F = ["Cabinet Type", "Cabinet Name", "Design", "Description", "Width", "Height", "Thk", "Qty", "Material", "Internal Brand & Colour", "External Brand & Colour", "Remarks"] as const;
  const [editKey, setEditKey] = useState<string | null>(null);
  const [rowDraft, setRowDraft] = useState<Partial<Record<(typeof EDIT_F)[number], string>>>({});
  useUnsaved(dirty || Object.keys(rowDraft).length > 0, isProd ? "this work order" : isMfg ? "this manufacturing page" : "this packing page");
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [refCodeEdit, setRefCodeEdit] = useState<string | null>(null);
  const [woNoEdit, setWoNoEdit] = useState<string | null>(null);
  const [woDateEdit, setWoDateEdit] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seeded, setSeeded] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [tab, setTab] = useState<"dealer" | "details" | "material" | "edge" | "cutlist" | "procurement">("dealer");
  const [edgeCombos, setEdgeCombos] = useState<NonNullable<PoMaterial["edgeBandCombos"]>>({});
  const editCombo = (key: string, patch: Partial<{ band: string; where: string; bandW: string; bandH: string }>) => { setEdgeCombos((m) => ({ ...m, [key]: { ...(m[key] ?? { band: "", where: "" }), ...patch } })); setDirty(true); };
  const [edgeSides, setEdgeSides] = useState<NonNullable<PoMaterial["edgeBandSides"]>>({});
  const widthsKey = `components-col-widths-${mode}`;
  const headRef = useRef<HTMLTableRowElement>(null);
  const [colW, setColW] = useState<number[] | null>(() => {
    try {
      const v = typeof window === "undefined" ? null : JSON.parse(window.localStorage.getItem(`components-col-widths-${mode}`) ?? "null");
      return Array.isArray(v) && v.every((n) => typeof n === "number") ? v : null;
    } catch { return null; }
  });
  const startResize = (i: number, e: React.PointerEvent) => {
    e.preventDefault();
    const cells = headRef.current ? Array.from(headRef.current.children) : [];
    const base = cells.map((c) => Math.round(c.getBoundingClientRect().width));
    if (!base.length) return;
    const startX = e.clientX;
    const startW = base[i];
    let latest = base;
    setColW(base);
    const move = (ev: PointerEvent) => {
      latest = base.map((w, j) => (j === i ? Math.max(48, startW + ev.clientX - startX) : w));
      setColW(latest);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      try { window.localStorage.setItem(widthsKey, JSON.stringify(latest)); } catch { }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const resetWidths = () => { setColW(null); try { window.localStorage.removeItem(widthsKey); } catch { } };
  const [bandWidths, setBandWidths] = useState<NonNullable<PoMaterial["usedEdgeBand"]>>({});
  const [edgeGrain, setEdgeGrain] = useState<NonNullable<PoMaterial["edgeBandGrain"]>>({});
  const [edgeCodes, setEdgeCodes] = useState<NonNullable<PoMaterial["edgeBandCodes"]>>({});
  const [extraHw, setExtraHw] = useState<ExtraHardware[]>([]);
  const [stepDates, setStepDates] = useState<NonNullable<PoMaterial["stepDates"]>>({});
  type PickRef = { step: MfgStep; key: string; k: number };
  const [askBatch, setAskBatch] = useState<{ ids: PickRef[]; counts: Partial<Record<MfgStep, number>> } | null>(null);
  const [untickAsk, setUntickAsk] = useState<{ next: Packing; step: MfgStep; count: number } | null>(null);
  const [askDate, setAskDate] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [mfgHistOpen, setMfgHistOpen] = useState(false);
  const [packAsk, setPackAsk] = useState<{ next: Packing; counts: Partial<Record<MfgStep, number>>; ids: PickRef[] } | null>(null);
  const [packingSent, setPackingSent] = useState<string | undefined>(undefined);
  const SIDES = [["top", "Width-1"], ["bottom", "Width-2"], ["lh", "Height-1"], ["rh", "Height-2"]] as const;
  const LEGACY_SIDE: Record<string, string> = { Top: "Width-1", Bottom: "Width-2", LH: "Height-1", RH: "Height-2" };
  const whereOf = (w: string) => w.split(",").map((x) => x.trim()).filter(Boolean).map((x) => LEGACY_SIDE[x] ?? x);
  const [edgeColours, setEdgeColours] = useState<NonNullable<PoMaterial["edgeBandColours"]>>([]);
  const usedColours = useMemo(() => {
    const uniq = (v: (string | undefined)[]) => [...new Set(v.map((x) => (x ?? "").trim()).filter(Boolean))];
    const rowsUsed = (po?.lines ?? []).filter((l) => l.group !== "hardware");
    return { internal: uniq(rowsUsed.map((l) => l.internalColour)), external: uniq(rowsUsed.map((l) => l.externalColour)) };
  }, [po]);
  const WHERE_OPTIONS = ["Width-1", "Width-2", "Height-1", "Height-2"];
  const addEdgeColour = () => { setEdgeColours((list) => [...list, { id: `ec-${Date.now()}`, where: "", internal: "", external: "" }]); setDirty(true); };
  const editEdgeColour = (id: string, patch: Partial<NonNullable<PoMaterial["edgeBandColours"]>[number]>) => { setEdgeColours((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r))); setDirty(true); };
  const [slipPick, setSlipPick] = useState("");
  const [boxPick, setBoxPick] = useState("");
  const [transport, setTransport] = useState<NonNullable<PoMaterial["transport"]>>([]);
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteTransport, setDeleteTransport] = useState<number | null>(null);
  const transportNames = useMaterialItems("proforma-transport");
  const productTypes = useMaterialItems("proforma-product-type");

  useEffect(() => {
    if (po && seeded !== `${po.id}|${wo?.id ?? ""}`) {
      setPacking((isProd ? po.material.production : isMfg ? po.material.manufacturing : po.material.packing) ?? {});
      setEdgeCombos(po.material.edgeBandCombos ?? {});
      setEdgeColours(po.material.edgeBandColours ?? []);
      setEdgeSides(po.material.edgeBandSides ?? {});
      setEdgeCodes(po.material.edgeBandCodes ?? {});
      setEdgeGrain(po.material.edgeBandGrain ?? {});
      setBandWidths(po.material.usedEdgeBand ?? {});
      setExtraHw(po.material.extraHardware ?? []);
      setStepDates(po.material.stepDates ?? {});
      setPackingSent(po.material.packingSent);
      setTransport(po.material.transport?.length ? po.material.transport : [{ name: "", lr: "", date: "", boxes: 0 }]);
      setSeeded(`${po.id}|${wo?.id ?? ""}`);
    }
  }, [po, seeded, isProd, isMfg, wo]);

  const headers = useMemo(() => (po ? cutListHeaders(po, true) : []), [po]);
  const rows = useMemo(() => (po ? componentRows(po, isProd || isMfg) : []), [po, isProd, isMfg]);

  const edgeGroups = useMemo(() => {
    const ti = headers.indexOf("Thk");
    const ii = headers.indexOf("Internal Brand & Colour");
    const ei = headers.indexOf("External Brand & Colour");
    const m = new Map<string, { thk: string; internal: string; external: string }>();
    for (const r of rows) {
      const thk = String(r.cells[ti] ?? "").trim();
      const internal = String(r.cells[ii] ?? "").trim();
      const external = String(r.cells[ei] ?? "").trim();
      m.set(`${thk}|${internal}|${external}`, { thk, internal, external });
    }
    return [...m.entries()];
  }, [headers, rows]);

  const grainOf = (key: string) => { const g = edgeGrain[key]; return g === "n" ? undefined : g; };
  const cutSize = (key: string, cells: (string | number)[]) => {
    const at = (h: string) => String(cells[headers.indexOf(h)] ?? "").trim();
    const combo = edgeCombos[`${at("Thk")}|${at("Internal Brand & Colour")}|${at("External Brand & Colour")}`];
    const where = whereOf(combo?.where ?? "");
    const on = (s: "top" | "bottom" | "lh" | "rh", label: string) => (edgeSides[key]?.[s] ?? (!!combo && where.includes(label))) ? 1 : 0;
    const edited = po?.material.cutListEdits?.[key];
    const w = edited?.w ?? (Number(at("Width")) || 0);
    const h = edited?.h ?? (Number(at("Height")) || 0);
    const dw = (Number(combo?.bandW) || 0) * (on("top", "Width-1") + on("bottom", "Width-2"));
    const dh = (Number(combo?.bandH) || 0) * (on("lh", "Height-1") + on("rh", "Height-2"));
    return { w: w - dw > 0 ? w - dw : w, h: h - dh > 0 ? h - dh : h, dw, dh, tooBig: w - dw <= 0 || h - dh <= 0 };
  };

  const cutRows = useMemo<CutRow[]>(() => {
    const at = (cells: (string | number)[], h: string) => String(cells[headers.indexOf(h)] ?? "").trim();
    return rows.map(({ key, cells }) => {
      const combo = edgeCombos[`${at(cells, "Thk")}|${at(cells, "Internal Brand & Colour")}|${at(cells, "External Brand & Colour")}`];
      const where = whereOf(combo?.where ?? "");
      const side = (s: "top" | "bottom" | "lh" | "rh", label: string) => {
        const on = edgeSides[key]?.[s] ?? (!!combo && where.includes(label));
        return { on, code: on ? (edgeCodes[key]?.[s] ?? combo?.band ?? "").trim() : "" };
      };
      const ed = po?.material.cutListEdits?.[key];
      const sideOf = (s: "top" | "bottom" | "lh" | "rh", label: string) => (ed?.[s] !== undefined ? { on: !!ed[s]?.trim(), code: (ed[s] ?? "").trim() } : side(s, label));
      const fv = (h: string) => ed?.fields?.[h] ?? at(cells, h);
      return {
        id: key, sr: at(cells, "Sr"), name: ed?.name ?? at(cells, "Description"), info: [fv("Cabinet Type"), fv("Cabinet Name"), fv("Design")].filter((x) => x && x !== "-").join(" · "), w: cutSize(key, cells).w, h: cutSize(key, cells).h, grain: ed?.grain !== undefined ? (ed.grain === "n" ? undefined : ed.grain) : grainOf(key), extra: { cabinetType: fv("Cabinet Type"), cabinetName: fv("Cabinet Name"), design: fv("Design"), remarks: ed?.remarks ?? at(cells, "Remarks"), thk: fv("Thk"), material: fv("Material"), internal: fv("Internal Brand & Colour"), external: fv("External Brand & Colour") }, fw: ed?.w ?? (Number(at(cells, "Width")) || 0), fh: ed?.h ?? (Number(at(cells, "Height")) || 0), qty: Number(fv("Qty")) || 0,
        thk: fv("Thk"), material: fv("Material"), internal: fv("Internal Brand & Colour"), external: fv("External Brand & Colour"),
        sides: { top: sideOf("top", "Width-1"), bottom: sideOf("bottom", "Width-2"), lh: sideOf("lh", "Height-1"), rh: sideOf("rh", "Height-2") },
      };
    });
  }, [rows, headers, edgeCombos, edgeSides, edgeCodes, edgeGrain, po?.material.cutListEdits]); // eslint-disable-line react-hooks/exhaustive-deps

  const edgeQty = (comboKey: string, band: string) => {
    if (!band.trim()) return 0;
    const wi = headers.indexOf("Width");
    const hi = headers.indexOf("Height");
    const qi = headers.indexOf("Qty");
    const ti = headers.indexOf("Thk");
    const ii = headers.indexOf("Internal Brand & Colour");
    const ei = headers.indexOf("External Brand & Colour");
    const where = whereOf(edgeCombos[comboKey]?.where ?? "");
    let total = 0;
    for (const r of rows) {
      const k = `${String(r.cells[ti] ?? "").trim()}|${String(r.cells[ii] ?? "").trim()}|${String(r.cells[ei] ?? "").trim()}`;
      if (k !== comboKey) continue;
      const w = Number(r.cells[wi]) || 0;
      const h = Number(r.cells[hi]) || 0;
      const q = Number(r.cells[qi]) || 0;
      const on = (side: "top" | "bottom" | "lh" | "rh", label: string) =>
        (edgeSides[r.key]?.[side] ?? where.includes(label)) && (edgeCodes[r.key]?.[side] ?? band).trim().toLowerCase() === band.trim().toLowerCase();
      total += ((on("top", "Width-1") ? w : 0) + (on("bottom", "Width-2") ? w : 0) + (on("lh", "Height-1") ? h : 0) + (on("rh", "Height-2") ? h : 0)) * q;
    }
    return total;
  };

  const usedBands = () => {
    const at = (cells: (string | number)[], h: string) => String(cells[headers.indexOf(h)] ?? "").trim();
    const m = new Map<string, { code: string; width: string; len: number }>();
    for (const { key, cells } of rows) {
      const combo = edgeCombos[`${at(cells, "Thk")}|${at(cells, "Internal Brand & Colour")}|${at(cells, "External Brand & Colour")}`];
      const where = whereOf(combo?.where ?? "");
      const w = Number(at(cells, "Width")) || 0;
      const h = Number(at(cells, "Height")) || 0;
      const q = Number(at(cells, "Qty")) || 0;
      for (const [side, label, len] of [["top", "Width-1", w], ["bottom", "Width-2", w], ["lh", "Height-1", h], ["rh", "Height-2", h]] as const) {
        if (!(edgeSides[key]?.[side] ?? (!!combo && where.includes(label)))) continue;
        const code = (edgeCodes[key]?.[side] ?? combo?.band ?? "").trim();
        if (!code) continue;
        const width = at(cells, "Thk");
        const k = `${code}|${width}`;
        const e = m.get(k) ?? { code, width, len: 0 };
        e.len += len * q;
        m.set(k, e);
      }
    }
    return [...m.values()].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  };

  const edgeExtras = (comboKey: string, band: string) => {
    const wi = headers.indexOf("Width");
    const hi = headers.indexOf("Height");
    const qi = headers.indexOf("Qty");
    const ti = headers.indexOf("Thk");
    const ii = headers.indexOf("Internal Brand & Colour");
    const ei = headers.indexOf("External Brand & Colour");
    const where = whereOf(edgeCombos[comboKey]?.where ?? "");
    const out = new Map<string, { sides: Set<string>; len: number }>();
    for (const r of rows) {
      const k = `${String(r.cells[ti] ?? "").trim()}|${String(r.cells[ii] ?? "").trim()}|${String(r.cells[ei] ?? "").trim()}`;
      if (k !== comboKey) continue;
      const w = Number(r.cells[wi]) || 0;
      const h = Number(r.cells[hi]) || 0;
      const q = Number(r.cells[qi]) || 0;
      for (const [side, label, size] of [["top", "Width-1", w], ["bottom", "Width-2", w], ["lh", "Height-1", h], ["rh", "Height-2", h]] as const) {
        if (!(edgeSides[r.key]?.[side] ?? where.includes(label))) continue;
        const code = (edgeCodes[r.key]?.[side] ?? band).trim();
        if (!code || code.toLowerCase() === band.trim().toLowerCase()) continue;
        const e = out.get(code) ?? { sides: new Set<string>(), len: 0 };
        e.sides.add(label);
        e.len += size * q;
        out.set(code, e);
      }
    }
    return [...out.entries()];
  }

  if (!po) return <p className="p-6 text-sm font-body text-grey-500">{purchaseOrdersStore.isLoaded() ? "Not found." : "Loading…"}</p>;
  const isProforma = !!po.material.proforma;
  const base = isProforma ? `/proforma-invoices/${mode}` : `/purchase-orders?tab=${mode}`;
  const pageTitle = isProd ? "Production Work Order" : isMfg ? "Manufacturing" : "Packing & Dispatch";
  const dealerTitle = isProforma ? "Dealer Details" : "Vendor Details";
  const detailsTitle = isProforma ? "Proforma Details" : "Purchase Order Details";

  const vendor = vendors.find((v) => v.id === po.vendorId);
  const customer = customers.find((c) => c.id === po.customerId);
  const quote = quotes.find((q) => q.id === po.quoteId);
  const quoteNumber = quote && quoteNo(quote);
  const sections = poDetailSections(po, { vendor, vendors, customer, quoteNumber, branding: settings.branding });

  const qtyOf = (cells: (string | number)[]) => Math.max(0, Number(cells[8]) || 0);
  const currentTr = Math.max(0, transport.length - 1);
  const maxSeq = (all: Packing, tr: number) => Math.max(0, ...Object.values(all).flatMap((v) => v.pieces.map((x) => (x.done && (x.tr ?? 0) === tr ? x.seq ?? 0 : 0))));
  const piecesOf = (key: string, qty: number): Piece[] => Array.from({ length: qty }, (_, k) => packing[key]?.pieces?.[k] ?? { done: false, note: "" });
  const setPiece = (key: string, qty: number, k: number, patch: Partial<Piece>) => {
    setPacking((p) => {
      const cur = Array.from({ length: qty }, (_, i) => p[key]?.pieces?.[i] ?? { done: false, note: "" });
      cur[k] = { ...cur[k], ...patch };
      if (patch.done === false) { delete cur[k].seq; delete cur[k].tr; }
      return { ...p, [key]: { pieces: cur } };
    });
    setDirty(true);
  };
  const withStep = (x: Piece, step: MfgStep, on: boolean): Piece => {
    const steps = { ...x.steps, [step]: on };
    const dates = { ...x.dates };
    if (!on) delete dates[step];
    return { ...x, steps, dates, done: MFG_STEPS.every(([s]) => steps[s]) };
  };
  const stepAt = (step: MfgStep, d: -1 | 1) => MFG_STEPS[MFG_STEPS.findIndex(([s]) => s === step) + d]?.[0];
  const canTick = (x: Piece, step: MfgStep, on: boolean) => {
    const prev = stepAt(step, -1);
    const next = stepAt(step, 1);
    return on ? !prev || !!x.steps?.[prev] : !next || !x.steps?.[next];
  };
  const finishedIn = (p: Packing, step: MfgStep) => {
    const all = rows.reduce((n, r) => n + qtyOf(r.cells), 0);
    return all > 0 && rows.reduce((n, r) => n + Array.from({ length: qtyOf(r.cells) }, (_, i) => p[r.key]?.pieces?.[i]).filter((x) => x?.steps?.[step]).length, 0) === all;
  };
  const afterTicks = (next: Packing) => setStepDates((d) => Object.fromEntries(Object.entries(d).filter(([s]) => finishedIn(next, s as MfgStep))));
  const pickId = (step: MfgStep, key: string, k: number) => `${step}|${key}#${k}`;
  const setStep = (key: string, qty: number, k: number, step: MfgStep, on: boolean) => {
    const cur = Array.from({ length: qty }, (_, i) => packing[key]?.pieces?.[i] ?? { done: false, note: "" });
    if (!canTick(cur[k], step, on)) return;
    if (on) return pick([pickId(step, key, k)]);
    if (picked.has(pickId(step, key, k))) return pick([pickId(step, key, k)]);
    cur[k] = withStep(cur[k], step, on);
    setUntickAsk({ next: { ...packing, [key]: { pieces: cur } }, step, count: 1 });
  };
  const setStepAll = (step: MfgStep, on: boolean) => {
    const ids = pickable(step);
    if (ids.length > 0) return setPicked((cur) => { const n = new Set(cur); for (const id of ids) if (on) n.add(id); else n.delete(id); return n; });
    if (on) return;
    const next = { ...packing };
    let count = 0;
    for (const r of visibleRows) next[r.key] = { pieces: Array.from({ length: qtyOf(r.cells) }, (_, i) => packing[r.key]?.pieces?.[i] ?? { done: false, note: "" }).map((x) => (x.steps?.[step] && canTick(x, step, false) ? (count++, withStep(x, step, false)) : x)) };
    if (count > 0) setUntickAsk({ next, step, count });
  };
  const pickable = (step: MfgStep) => visibleRows.flatMap((r) => piecesOf(r.key, qtyOf(r.cells)).flatMap((x, k) => (!x.steps?.[step] && canTick(x, step, true) ? [pickId(step, r.key, k)] : [])));
  const pick = (ids: string[]) =>
    setPicked((cur) => {
      const next = new Set(cur);
      const off = ids.length > 0 && ids.every((id) => cur.has(id));
      for (const id of ids) if (off) next.delete(id); else next.add(id);
      return next;
    });
  const confirmPicked = () => {
    const next = { ...packing };
    const counts: Partial<Record<MfgStep, number>> = {};
    const ids: PickRef[] = [];
    for (const [step] of MFG_STEPS) {
      for (const id of picked) {
        if (!id.startsWith(`${step}|`)) continue;
        const rest = id.slice(step.length + 1);
        const at = rest.lastIndexOf("#");
        const key = rest.slice(0, at);
        const k = Number(rest.slice(at + 1));
        const r = rows.find((x) => x.key === key);
        if (!r) continue;
        const cur = Array.from({ length: qtyOf(r.cells) }, (_, i) => next[key]?.pieces?.[i] ?? { done: false, note: "" });
        if (!cur[k] || cur[k].steps?.[step] || !canTick(cur[k], step, true)) continue;
        cur[k] = withStep(cur[k], step, true);
        next[key] = { pieces: cur };
        counts[step] = (counts[step] ?? 0) + 1;
        ids.push({ step, key, k });
      }
    }
    if (Object.keys(counts).length === 0) return;
    if (counts.packing) return setPackAsk({ next, counts, ids });
    setPicked(new Set());
    setPacking(next);
    setDirty(true);
    afterTicks(next);
    askDateFor(ids, counts);
  };
  const askDateFor = (ids: PickRef[], counts: Partial<Record<MfgStep, number>>) => {
    setAskBatch({ ids, counts });
    setAskDate(new Date().toISOString().slice(0, 10));
  };
  const saveBatchDate = () => {
    if (!askBatch || !askDate) return;
    const next = { ...packing };
    for (const { step, key, k } of askBatch.ids) {
      const r = rows.find((x) => x.key === key);
      if (!r) continue;
      const cur = Array.from({ length: qtyOf(r.cells) }, (_, i) => next[key]?.pieces?.[i] ?? { done: false, note: "" });
      if (!cur[k]?.steps?.[step]) continue;
      cur[k] = { ...cur[k], dates: { ...cur[k].dates, [step]: askDate } };
      next[key] = { pieces: cur };
    }
    setPacking(next);
    const ends = Object.keys(askBatch.counts).filter((s) => finishedIn(next, s as MfgStep));
    if (ends.length) setStepDates((d) => ({ ...d, ...Object.fromEntries(ends.map((s) => [s, { end: askDate }])) }));
    setDirty(true);
    setAskBatch(null);
  };
  const onlyPacking = picked.size > 0 && [...picked].every((id) => id.startsWith("packing|"));
  const stepStart = (step: MfgStep) => {
    const prev = stepAt(step, -1);
    return prev ? stepDates[prev]?.end : wo?.mfgStart;
  };
  const ready = (key: string, k: number) => {
    if (!(isPack && wo)) return true;
    const st = po.material.manufacturing?.[key]?.pieces?.[k]?.steps;
    return !!st?.packing || (!!po.material.packingSent && !!st?.qc);
  };
  const stepCount = (step: MfgStep) => rows.reduce((n, r) => n + piecesOf(r.key, qtyOf(r.cells)).filter((x) => x.steps?.[step]).length, 0);
  const totalQty = rows.reduce((n, r) => n + Array.from({ length: qtyOf(r.cells) }, (_, k) => ready(r.key, k)).filter(Boolean).length, 0);
  type PieceLike = { done: boolean; seq?: number; tr?: number };
  const matches = (x: PieceLike) =>
    (filter === "all" || (filter === "pending" ? !x.done : x.done)) &&
    (!slipPick || (x.done && String(x.tr ?? 0) === slipPick)) &&
    (!boxPick || (x.done && String(x.seq ?? "") === boxPick));
  const visibleRows = rows.filter((r) => piecesOf(r.key, qtyOf(r.cells)).some((x, k) => ready(r.key, k) && matches(x)));
  const boxNumbers = [...new Set(rows.flatMap((r) => piecesOf(r.key, qtyOf(r.cells))).filter((x) => x.done && x.seq && (!slipPick || String(x.tr ?? 0) === slipPick)).map((x) => x.seq as number))].sort((a, b) => a - b);
  const totalPacked = rows.reduce((n, r) => n + piecesOf(r.key, qtyOf(r.cells)).filter((x) => x.done).length, 0);

  const numberGroup = () => {
    setPacking((p) => {
      const max = maxSeq(p, currentTr);
      const next = { ...p };
      for (const r of rows) {
        const cur = Array.from({ length: qtyOf(r.cells) }, (_, i) => p[r.key]?.pieces?.[i] ?? { done: false, note: "" });
        next[r.key] = { pieces: cur.map((x) => (x.done && !x.seq ? { ...x, seq: max + 1, tr: currentTr } : x)) };
      }
      return next;
    });
    setDirty(true);
  };
  const unnumbered = rows.reduce((n, r) => n + piecesOf(r.key, qtyOf(r.cells)).filter((x) => x.done && !x.seq).length, 0);
  const finishBox = () => {
    const max = maxSeq(packing, currentTr);
    const seq = unnumbered > 0 ? max + 1 : max;
    if (unnumbered > 0) {
      setPacking((p) => {
        const next = { ...p };
        for (const r of rows) {
          const cur = Array.from({ length: qtyOf(r.cells) }, (_, i) => p[r.key]?.pieces?.[i] ?? { done: false, note: "" });
          next[r.key] = { pieces: cur.map((x) => (x.done && !x.seq ? { ...x, seq, tr: currentTr } : x)) };
        }
        return next;
      });
    }
    setTransport((t) => [...(t.length ? t.map((x, i) => (i === t.length - 1 ? { ...x, boxes: seq } : x)) : [{ name: "", lr: "", date: "", boxes: seq }]), { name: "", lr: "", date: "", boxes: 0 }]);
    setDirty(true);
  };
  const shareNote = (editedSeq: number | undefined, editedTr: number | undefined, note: string) => {
    setPacking((p) => {
      const next = { ...p };
      for (const r of rows) {
        const qty = qtyOf(r.cells);
        const cur = Array.from({ length: qty }, (_, i) => p[r.key]?.pieces?.[i] ?? { done: false, note: "" });
        next[r.key] = { pieces: cur.map((x) => (x.done && x.seq === editedSeq && (x.tr ?? 0) === (editedTr ?? 0) ? { ...x, note } : x)) };
      }
      return next;
    });
    setDirty(true);
  };

  const showAction = isProd && tab === "edge";
  const extraCols = isProd ? (showAction ? 6 : 5) : isMfg ? MFG_STEPS.length + 1 : 1;
  const sqFt = (key: string, cells: (string | number)[]) => {
    const cs = cutSize(key, cells);
    const qty = Number(po.material.cutListEdits?.[key]?.fields?.Qty ?? cells[headers.indexOf("Qty")]) || 0;
    return (Math.round((cs.w * cs.h * qty) / 92903.04 * 100) / 100).toFixed(2);
  };

  const saveRow = async (key: string, cells: (string | number)[]) => {
    const row = rows.find((r) => r.key === key);
    if (!row) return;
    const ed = po.material.cutListEdits?.[key];
    const at = (h: string) => String(cells[headers.indexOf(h)] ?? "").trim();
    const cur: Record<(typeof EDIT_F)[number], string> = { "Cabinet Type": ed?.fields?.["Cabinet Type"] ?? at("Cabinet Type"), "Cabinet Name": ed?.fields?.["Cabinet Name"] ?? at("Cabinet Name"), Design: ed?.fields?.Design ?? at("Design"), Thk: ed?.fields?.Thk ?? at("Thk"), Qty: ed?.fields?.Qty ?? at("Qty"), Material: ed?.fields?.Material ?? at("Material"), "Internal Brand & Colour": ed?.fields?.["Internal Brand & Colour"] ?? at("Internal Brand & Colour"), "External Brand & Colour": ed?.fields?.["External Brand & Colour"] ?? at("External Brand & Colour"), Description: ed?.name ?? at("Description"), Width: String(+cutSize(key, cells).w.toFixed(2)), Height: String(+cutSize(key, cells).h.toFixed(2)), Remarks: ed?.remarks ?? at("Remarks") };
    const changes: { id: string; sr: string; piece: string; field: string; from: string; to: string; store?: number }[] = [];
    for (const f of EDIT_F) {
      const to = (rowDraft[f] ?? cur[f]).trim();
      if (rowDraft[f] === undefined || to === cur[f]) continue;
      if ((f === "Width" || f === "Height" || f === "Thk") && !(Number(to) > 0)) { toastStore.show(`${f} must be a number above 0`, "error"); return; }
      if (f === "Qty" && !(Number.isInteger(Number(to)) && Number(to) >= 0)) { toastStore.show("Qty must be a whole number", "error"); return; }
      const cs = cutSize(key, cells);
      changes.push({ id: key, sr: at("Sr"), piece: at("Description"), field: f, from: cur[f], to, ...(f === "Width" ? { store: Number(to) + cs.dw } : f === "Height" ? { store: Number(to) + cs.dh } : {}) });
    }
    if (changes.length && !(await saveCutEdits(changes))) return;
    setEditKey(null);
    setRowDraft({});
  };

  const saveCutEdits = async (changes: { id: string; sr: string; piece: string; field: string; from: string; to: string; store?: number }[]) => {
    const KEY: Record<string, "w" | "h" | "name" | "remarks" | "grain" | "top" | "bottom" | "lh" | "rh"> = { Width: "w", Height: "h", Description: "name", Remarks: "remarks", Grain: "grain", "Width-1": "top", "Width-2": "bottom", "Height-1": "lh", "Height-2": "rh" };
    const edits: NonNullable<PoMaterial["cutListEdits"]> = { ...(po.material.cutListEdits ?? {}) };
    for (const c of changes) {
      const k = KEY[c.field];
      const cur: Record<string, unknown> = { ...(edits[c.id] ?? {}) };
      if (!k) { cur.fields = { ...((cur.fields as Record<string, string> | undefined) ?? {}), [c.field]: c.to }; edits[c.id] = cur; continue; }
      cur[k] = k === "w" || k === "h" ? c.store ?? Number(c.to) : k === "grain" ? (c.to === "Horizontal" ? "h" : c.to === "Vertical" ? "v" : "n") : c.to;
      edits[c.id] = cur;
    }
    const at = new Date().toISOString();
    const by = user.name || user.email || "";
    try {
      const cut = { cutListEdits: edits, cutListHistory: [...(po.material.cutListHistory ?? []), ...changes.map(({ store: _s, ...c }) => ({ at, by, ...c }))] };
      await purchaseOrdersStore.update(po.id, { material: stored && wo ? withWorkOrder(stored, wo.id, { state: cut }) : { ...po.material, ...cut } });
      toastStore.show("Cut list saved", "success");
      return true;
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not save the cut list", "error");
      return false;
    }
  };

  const woDateShown = woDateEdit ?? (wo?.date || new Date().toISOString().slice(0, 10));
  const woNoShown = woNoEdit ?? (wo?.no || nextWorkOrderNo(woDateShown, productTypes.find((m) => m.id === po.material.productTypeId)?.description, orders));

  const pieceLabel = (key: string, k: number) => pieceLabelOf(po, rows, key, k);
  const historyEntries = () => {
    const at = new Date().toISOString();
    const by = user.name || user.email || "";
    const saved = po.material.manufacturing ?? {};
    const out: NonNullable<PoMaterial["mfgHistory"]> = [];
    for (const [step] of MFG_STEPS) {
      const on: { key: string; k: number; label: string }[] = [];
      const off: typeof on = [];
      for (const r of rows) {
        for (let k = 0; k < qtyOf(r.cells); k++) {
          const before = !!saved[r.key]?.pieces?.[k]?.steps?.[step];
          const after = !!packing[r.key]?.pieces?.[k]?.steps?.[step];
          if (before !== after) (after ? on : off).push({ key: r.key, k, label: pieceLabel(r.key, k) });
        }
      }
      if (on.length) out.push({ at, by, step, action: "tick", pieces: on });
      if (off.length) out.push({ at, by, step, action: "untick", pieces: off });
      const endBefore = po.material.stepDates?.[step]?.end ?? "";
      const endAfter = stepDates[step]?.end ?? "";
      if (endBefore !== endAfter) out.push({ at, by, step, action: "end", pieces: [], date: endAfter || undefined });
    }
    return [...(po.material.mfgHistory ?? []), ...out];
  };

  const save = async (): Promise<boolean> => {
    setBusy(true);
    try {
      const ref = refCodeEdit !== null ? { refCode: refCodeEdit.trim() || undefined } : {};
      const woMaterial = () => {
        const m = withWorkOrder(stored!, wo!.id, { no: woNoShown.trim(), date: woDateShown, state: { production: packing, edgeBandCombos: edgeCombos, edgeBandColours: edgeColours, edgeBandSides: edgeSides, edgeBandCodes: edgeCodes, edgeBandGrain: edgeGrain, usedEdgeBand: bandWidths, extraHardware: extraHw } });
        return { ...m, ...ref };
      };
      await purchaseOrdersStore.update(po.id, { material: isProd ? woMaterial() : isMfg ? (wo ? { ...withWorkOrder(stored!, wo.id, { state: { manufacturing: packing, stepDates, packingSent, mfgHistory: historyEntries() } }), ...ref } : { ...po.material, ...ref, manufacturing: packing, stepDates, packingSent, mfgHistory: historyEntries() }) : (wo ? { ...withWorkOrder(stored!, wo.id, { state: { packing, transport } }), ...ref } : { ...po.material, ...ref, packing, transport }) });
      setDirty(false);
      toastStore.show(isProd ? "Work order saved" : isMfg ? "Manufacturing saved" : "Packing saved", "success");
      return true;
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : isProd ? "Could not save the work order" : isMfg ? "Could not save manufacturing" : "Could not save packing", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const shown = headers.map((h, i) => ({ h, i }));

  return (
    <div className="-mx-2 flex flex-col gap-2 lg:-mx-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-2">
        <div className="flex items-center gap-3">
          <Link href={base} className="rounded-md p-1.5 text-grey-500 hover:bg-light-600 hover:text-primary" aria-label={`Back to ${pageTitle}`}>
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-heading text-2xl font-semibold text-grey-900">{pageTitle}{isProd && woNoShown ? <> <span className="font-number">{woNoShown}</span></> : wo?.no ? <> <span className="font-number">{wo.no}</span></> : null} <span className="font-number text-lg font-normal text-grey-600">({po.poNumber})</span></h1>
            <p className="text-sm font-body text-grey-500">Status: {poStatusLabel(asPoStatus(po.status))}. {isProd ? "Edge band, cut list and the material to buy for this order." : isMfg ? "Tick each step as a piece passes it; only the ticks and notes can be changed." : "Only the packed ticks and notes can be changed."}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void unsaved.leave(() => router.push(base))}>
            <X className="h-4 w-4" /> {dirty ? "Cancel" : "Close"}
          </Button>
          <Button {...SAVE_BUTTON} type="button" size="sm" disabled={busy || (!dirty && !isProd)} onClick={async () => { if (await save()) router.push(base); }}>
            <Save className="h-4 w-4" /> {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <Dialog open={historyKey !== null} onOpenChange={(o) => { if (!o) setHistoryKey(null); }}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>Edit history</DialogTitle></DialogHeader>
          {(po.material.cutListHistory ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm font-body text-grey-400">No changes saved yet.</p>
          ) : (
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full border-collapse text-left font-body text-xs">
                <thead className="bg-[var(--table-head)] text-grey-900">
                  <tr>{["When", "Who", "Piece", "Field", "From", "To"].map((h) => <th key={h} className="whitespace-nowrap border border-grey-100 px-2 py-1 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {[...(po.material.cutListHistory ?? [])].reverse().map((h, i) => (
                    <tr key={i} className="text-grey-800">
                      <td className="whitespace-nowrap border border-grey-100 px-2 py-1 font-number">{new Date(h.at).toLocaleString("en-GB")}</td>
                      <td className="border border-grey-100 px-2 py-1">{h.by || "—"}</td>
                      <td className="border border-grey-100 px-2 py-1">{[h.sr, h.piece].filter(Boolean).join(" ")}</td>
                      <td className="border border-grey-100 px-2 py-1">{h.field}</td>
                      <td className="border border-grey-100 px-2 py-1 font-number">{h.from || "—"}</td>
                      <td className="border border-grey-100 px-2 py-1 font-number">{h.to || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={untickAsk !== null} onOpenChange={(o) => !o && setUntickAsk(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove the {MFG_STEPS.find(([s]) => s === untickAsk?.step)?.[1]} tick?</DialogTitle>
          </DialogHeader>
          <p className="text-sm font-body text-grey-700">
            <span className="font-number">{untickAsk?.count ?? 0}</span> {untickAsk?.count === 1 ? "piece goes" : "pieces go"} back to before {MFG_STEPS.find(([s]) => s === untickAsk?.step)?.[1]}, and {untickAsk?.count === 1 ? "its" : "their"} {MFG_STEPS.find(([s]) => s === untickAsk?.step)?.[1]} date is removed.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUntickAsk(null)}>No</Button>
            <Button
              type="button"
              onClick={() => {
                if (!untickAsk) return;
                const { next } = untickAsk;
                setUntickAsk(null);
                setPacking(next);
                setDirty(true);
                afterTicks(next);
              }}
            >
              Yes, remove
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {isMfg && <MfgHistoryDialog po={po} title={wo?.no} open={mfgHistOpen} onOpenChange={setMfgHistOpen} />}
      <Dialog open={packAsk !== null} onOpenChange={(o) => !o && setPackAsk(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{packAsk && Object.keys(packAsk.counts).every((s) => s === "packing") ? "Send to Packing?" : "Confirm the ticks?"}</DialogTitle>
          </DialogHeader>
          <ul className="flex flex-col gap-1 text-sm font-body text-grey-700">
            {MFG_STEPS.filter(([s]) => packAsk?.counts[s]).map(([s, label]) => (
              <li key={s}>
                <span className="font-semibold text-grey-900">{label}:</span> <span className="font-number">{packAsk!.counts[s]}</span> {packAsk!.counts[s] === 1 ? "piece" : "pieces"}
                {s === "packing" ? (packAsk!.counts[s] === 1 ? " goes" : " go") + " on to Packing & Dispatch" : " done"}
              </li>
            ))}
          </ul>
          <p className="text-xs font-body text-grey-500">Saved with Save. No keeps them picked here.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPackAsk(null)} title="The pieces stay picked">No</Button>
            <Button
              type="button"
              onClick={() => {
                if (!packAsk) return;
                const { next, ids, counts } = packAsk;
                setPackAsk(null);
                setPicked(new Set());
                setPacking(next);
                setDirty(true);
                afterTicks(next);
                askDateFor(ids, counts);
              }}
            >
              {packAsk && Object.keys(packAsk.counts).every((s) => s === "packing") ? "Yes, send" : "Yes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={askBatch !== null} onOpenChange={(o) => !o && setAskBatch(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{MFG_STEPS.filter(([s]) => askBatch?.counts[s]).map(([, label]) => label).join(", ")} done</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-0.5 text-sm font-body text-grey-700">
              {MFG_STEPS.filter(([s]) => askBatch?.counts[s]).map(([s, label]) => (
                <li key={s}><span className="font-semibold text-grey-900">{label}:</span> <span className="font-number">{askBatch!.counts[s]}</span> {askBatch!.counts[s] === 1 ? "piece" : "pieces"}{s === "packing" ? " sent to Packing" : ""}</li>
              ))}
            </ul>
            <label className="flex flex-col gap-1.5 text-sm font-body text-grey-700">
              Date
              <Input type="date" value={askDate} onChange={(e) => setAskDate(e.target.value)} className="font-number" />
            </label>
            <p className="text-xs font-body text-grey-500">The date these pieces passed. Once every piece has a step, this is its End date and the next step starts then.</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAskBatch(null)}>Skip</Button>
              <Button {...SAVE_BUTTON} type="button" disabled={!askDate} onClick={saveBatchDate}>Save date</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title={isMfg ? "Reset all manufacturing?" : "Reset all packing?"}
        description={isMfg ? "This unticks every step of every piece and clears all manufacturing notes. It is only saved when you press Save." : "This unticks every box and clears all packing notes and box numbers. It is only saved when you press Save."}
        onConfirm={() => {
          setPacking(Object.fromEntries(rows.map((r) => [r.key, { pieces: Array.from({ length: qtyOf(r.cells) }, () => ({ done: false, note: "" })) }])));
          setDirty(true);
          setResetOpen(false);
        }}
      />
      <ConfirmDialog
        open={deleteTransport !== null}
        onOpenChange={(o) => !o && setDeleteTransport(null)}
        title={`Delete transport ${deleteTransport !== null ? String(deleteTransport + 1).padStart(3, "0") : ""}?`}
        description="This removes the transport row. It is only saved when you press Save."
        onConfirm={() => {
          if (deleteTransport === null) return;
          setTransport((r) => r.filter((_, j) => j !== deleteTransport));
          setDirty(true);
          setDeleteTransport(null);
        }}
      />

      <div className="rounded-xl border border-grey-100 bg-card">
        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-t-xl border-b border-grey-100 bg-card px-3">
          {([
            ["dealer", dealerTitle, Store],
            ["details", detailsTitle, FileText],
            ["material", "Material Details", Layers],
            ...(isProd ? ([["edge", "Edge Band", Ruler], ["cutlist", "Cut List", Scissors], ["procurement", "Material Procurement", Boxes]] as const) : []),
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-body font-medium transition-colors ${tab === key ? "border-primary text-primary" : "border-transparent text-grey-500 hover:text-grey-800"}`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
          {isProd && tab === "cutlist" && (
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("cutlist-pdf"))} aria-label="Download all groups of the Cut List as one PDF" title="One PDF with every group" className="-mb-px ml-auto flex shrink-0 items-center gap-2 border-b-2 border-transparent px-4 py-3 text-sm font-body font-medium text-grey-500 transition-colors hover:text-primary">
              <Download className="h-4 w-4" /> All Groups PDF
            </button>
          )}
        </div>
        <div className="px-2 py-2">
          <div role="tabpanel" className={tab === "dealer" ? "block" : "hidden"}>
            <LockedFields rows={sections.find((sec) => sec.title === dealerTitle)?.rows.filter(([k]) => k !== "GST No" && k !== "Contact" && k !== "Status") ?? []} />
          </div>
          <div role="tabpanel" className={tab === "details" ? "block" : "hidden"}>
            <LockedFields
              rows={[
                ...(isProd ? ([["Production Work Order No", ""], ["Work Order Date", ""]] as [string, string][]) : []),
                ...(sections.find((sec) => sec.title === detailsTitle)?.rows.filter(([k]) => k !== "GST No" && k !== "Contact" && k !== "Status") ?? []),
              ]}
              edits={{
                "Ref Code": { value: refCodeEdit ?? po.material.refCode ?? "", onChange: (v) => { setRefCodeEdit(v); setDirty(true); }, placeholder: "Type the reference code" },
                ...(isProd
                  ? {
                      "Production Work Order No": { value: woNoShown, onChange: (v: string) => { setWoNoEdit(v); setDirty(true); }, placeholder: "PWO-DDMMYY-code-NN" },
                      "Work Order Date": { value: woDateShown, onChange: (v: string) => { setWoDateEdit(v); setDirty(true); }, type: "date" as const },
                    }
                  : {}),
              }}
            />
          </div>
          <div role="tabpanel" className={tab === "material" ? "block" : "hidden"}>
            {po && <MaterialDetailsLocked po={po} />}
          </div>
          {isProd && tab === "cutlist" && (
            <div role="tabpanel"><ProformaCutList rows={cutRows} title={po.poNumber} branding={{ companyName: settings.branding.companyName, logoDataUrl: settings.branding.logoDataUrl ?? undefined }} /></div>
          )}
          {isProd && tab === "procurement" && (
            <div role="tabpanel"><MaterialProcurement po={po} cutRows={cutRows} onSend={stored && wo ? async (items) => {
              try {
                await purchaseOrdersStore.update(po.id, { material: withWorkOrder(stored, wo.id, { status: wo.status === "manufacturing" ? "manufacturing" : "procurement", procurement: mergeProcurement(wo.procurement, items) }) });
                toastStore.show(`Sent to Material Procurement (${items.length} items)`, "success");
              } catch (e) {
                toastStore.show(e instanceof Error ? e.message : "Could not send to procurement", "error");
              }
            } : undefined} extra={isProd ? { rows: extraHw, onChange: (rows) => { setExtraHw(rows); setDirty(true); } } : undefined} branding={{ companyName: settings.branding.companyName, logoDataUrl: settings.branding.logoDataUrl ?? undefined }} bands={usedBands().map((b) => {
              const k = `${b.code}|${b.width}`;
              const pct = bandWidths[k]?.wastage === undefined || bandWidths[k]?.wastage === "" ? 20 : Math.max(0, Number(bandWidths[k]?.wastage) || 0);
              return { ...b, pct, total: (b.len / 1000) * (1 + pct / 100), bandWidth: bandWidths[k]?.width ?? "", bandThk: bandWidths[k]?.thickness ?? "" };
            })} /></div>
          )}
          {isProd && (
            <div role="tabpanel" className={tab === "edge" ? "grid items-start gap-x-6 gap-y-4 xl:grid-cols-2" : "hidden"}>
              <div className="po-dense finish-table flex flex-col gap-2 xl:col-span-2">
                <h3 className="font-heading text-base font-semibold text-grey-900">Edge Band Detail</h3>
                <div className="overflow-x-auto rounded-lg border border-grey-100 bg-white">
                  <table className="w-full text-left">
                    <thead>
                      <tr>
                        {["Thickness", "Internal Colour", "External Colour", "Edge Band", "Where To Use", "Qty (Mtr)"].map((h) => <th key={h} className="px-4 py-2 text-center font-body font-semibold">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {edgeGroups.map(([key, g]) => {
                        const c = edgeCombos[key] ?? { band: "", where: "" };
                        return (
                          <Fragment key={key}>
                            <tr className="border-t border-grey-100">
                              <td className="px-4 py-2 text-center font-number text-grey-900">{g.thk ? `${g.thk} mm` : "—"}</td>
                              <td className="px-4 py-2 text-center font-body text-grey-900">{g.internal || "—"}</td>
                              <td className="px-4 py-2 text-center font-body text-grey-900">{g.external || "—"}</td>
                              <td className="px-1 py-1"><input value={c.band} onChange={(e) => editCombo(key, { band: e.target.value })} placeholder="Edge band" className="w-full rounded-md border border-transparent bg-transparent px-3 text-center text-xs outline-none hover:border-grey-100 focus:border-primary" /></td>
                              <td className="px-1 py-1"><PoWhereSelect value={whereOf(c.where)} options={WHERE_OPTIONS} onChange={(next) => editCombo(key, { where: next.join(",") })} /></td>
                              <td className="px-4 py-2 text-center font-number text-grey-900">{edgeQty(key, c.band) ? (edgeQty(key, c.band) / 1000).toFixed(2) : "—"}</td>
                            </tr>
                            {edgeExtras(key, c.band).map(([code, x]) => (
                              <tr key={`${key}|${code}`} className="border-t border-grey-100">
                                <td className="px-4 py-2 text-center font-number text-grey-900">{g.thk ? `${g.thk} mm` : "—"}</td>
                                <td className="px-4 py-2 text-center font-body text-grey-900">{g.internal || "—"}</td>
                                <td className="px-4 py-2 text-center font-body text-grey-900">{g.external || "—"}</td>
                                <td className="px-4 py-2 text-center font-number text-xs font-semibold text-grey-900">{code}</td>
                                <td className="px-4 py-2 text-center font-body text-xs text-grey-900">{["Width-1", "Width-2", "Height-1", "Height-2"].filter((l) => x.sides.has(l)).join(", ")}</td>
                                <td className="px-4 py-2 text-center font-number text-grey-900">{(x.len / 1000).toFixed(2)}</td>
                              </tr>
                            ))}
                          </Fragment>
                        );
                      })}
                      {edgeGroups.length === 0 && (
                        <tr><td colSpan={6} className="px-4 py-6 text-center text-grey-400">No components on this invoice.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="po-dense finish-table flex flex-col gap-2 xl:col-span-2">
                <h3 className="font-heading text-base font-semibold text-grey-900">Required Edge Band List</h3>
                <div className="overflow-x-auto rounded-lg border border-grey-100 bg-white">
                  <table className="w-full text-left">
                    <thead className="bg-[var(--table-head)]">
                      <tr>{["Edge Band Code", "Panel Thickness", "Edge Band Width", "Edge Band Thickness", "Qty (Mtr)", "Wastage %", "Wastage Qty (Mtr)", "Total Qty (Mtr)"].map((h) => <th key={h} className="px-4 py-2 text-center font-body font-semibold">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {usedBands().map((b) => (
                        <tr key={`${b.code}|${b.width}`} className="border-t border-grey-100">
                          <td className="px-4 py-2 text-center font-number font-semibold text-grey-900">{b.code}</td>
                          <td className="px-4 py-2 text-center font-number text-grey-900">{b.width ? `${b.width} mm` : "—"}</td>
                          {(["width", "thickness"] as const).map((f) => (
                            <td key={f} className="px-1 py-1">
                              <input type="number" min={0} step="any" inputMode="decimal" aria-label={`Edge band ${f} of ${b.code}`} placeholder="mm" value={bandWidths[`${b.code}|${b.width}`]?.[f] ?? ""}
                                onChange={(e) => { const k = `${b.code}|${b.width}`; setBandWidths((m) => ({ ...m, [k]: { ...m[k], [f]: e.target.value } })); setDirty(true); }}
                                className="w-full rounded-md border border-transparent bg-transparent px-3 text-center text-xs outline-none hover:border-grey-100 focus:border-primary" />
                            </td>
                          ))}
                          <td className="px-4 py-2 text-center font-number text-grey-900">{(b.len / 1000).toFixed(2)}</td>
                          {(() => {
                            const k = `${b.code}|${b.width}`;
                            const pct = bandWidths[k]?.wastage === undefined || bandWidths[k]?.wastage === "" ? 20 : Math.max(0, Number(bandWidths[k]?.wastage) || 0);
                            const qty = b.len / 1000;
                            return (
                              <>
                                <td className="px-1 py-1">
                                  <input type="number" min={0} step="any" inputMode="decimal" aria-label={`Wastage percent of ${b.code}`} value={bandWidths[k]?.wastage ?? "20"} onChange={(e) => { setBandWidths((m) => ({ ...m, [k]: { ...m[k], wastage: e.target.value } })); setDirty(true); }}
                                    className="w-full rounded-md border border-transparent bg-transparent px-3 text-center text-xs outline-none hover:border-grey-100 focus:border-primary" />
                                </td>
                                <td className="px-4 py-2 text-center font-number text-grey-900">{(qty * pct / 100).toFixed(2)}</td>
                                <td className="px-4 py-2 text-center font-number font-semibold text-grey-900">{(qty + qty * pct / 100).toFixed(2)}</td>
                              </>
                            );
                          })()}
                        </tr>
                      ))}
                      {usedBands().length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-grey-400">No edge band used yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {isPack && (
      <section className="flex flex-col gap-2">
        <h2 className="px-2 font-heading text-base font-semibold text-grey-900">Packing and Transport Details</h2>
        {transport.length === 0 ? (
          <p className="px-2 text-xs font-body text-grey-400">Transport rows are added automatically when you press Finish box.</p>
        ) : (
          <div className="overflow-x-auto text-xs font-body [&_tbody_tr]:h-8 [&_td]:align-middle [&_tr>*:first-child]:pl-2 [&_tr>*:last-child]:pr-2">
            <table className="w-full text-left">
              <thead className="bg-[var(--table-head)] text-grey-900">
                <tr>
                  {["No", "Packing Slip No", "Transport Name", "LR Number", "Date", "Number of Boxes", "Actions"].map((h) => (
                    <th key={h} className={`whitespace-nowrap px-2 py-1 font-semibold ${h === "Actions" ? "text-right" : ""}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transport.map((t, i) => {
                  const field = "h-7 w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 font-number text-xs text-grey-900 outline-none hover:border-grey-100 focus:border-primary focus:bg-card";
                  const patch = (p: Partial<(typeof transport)[number]>) => { setTransport((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x))); setDirty(true); };
                  return (
                    <tr key={i} className="hover:bg-light-600/60">
                      <td className="px-2 py-0.5 font-number text-grey-500">{String(i + 1).padStart(3, "0")}</td>
                      <td className="whitespace-nowrap px-2 py-0.5 font-number font-semibold text-grey-700">{psLabel(po.poNumber, i)}</td>
                      <td className="w-[26%] px-2 py-0.5">
                        <SelectField aria-label="Transport Name" value={t.name} onChange={(e) => patch({ name: e.target.value })} className={field.replace("font-number", "font-body")}>
                          <option value="">Select transport…</option>
                          {transportNames.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
                        </SelectField>
                      </td>
                      <td className="w-[18%] px-2 py-0.5"><input aria-label="LR Number" value={t.lr} onChange={(e) => patch({ lr: e.target.value })} placeholder="LR number" className={field} /></td>
                      <td className="w-[14%] px-2 py-0.5"><input aria-label="Transport date" type="date" value={t.date ?? ""} onChange={(e) => patch({ date: e.target.value })} className={field} /></td>
                      <td className="w-[10%] px-2 py-0.5"><input aria-label="Number of Boxes" type="number" min={0} value={t.boxes || ""} onChange={(e) => patch({ boxes: Math.max(0, Math.round(Number(e.target.value) || 0)) })} className={`${field} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`} /></td>
                      <td className="px-2 py-0.5">
                        <div className="flex items-center justify-end gap-0.5">
                          <button type="button" aria-label="Print this packing slip" title="Print packing slip" onClick={() => window.open(`/purchase-orders/${po.id}/pdf?part=packing-transport&tr=${i}`, "_blank")} className="rounded-md p-1 text-grey-500 hover:bg-light-600 hover:text-primary"><Printer className="h-4 w-4" /></button>
                          <button type="button" aria-label="Print box stickers" title="Print box stickers" onClick={() => window.open(`/purchase-orders/${po.id}/stickers?tr=${i}`, "_blank")} className="rounded-md p-1 text-grey-500 hover:bg-light-600 hover:text-primary"><Tag className="h-4 w-4" /></button>
                          <button type="button" aria-label="Delete this transport" title="Delete" onClick={() => setDeleteTransport(i)} className="rounded-md p-1 text-grey-500 hover:bg-light-600 hover:text-error"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      )}
      {tab !== "cutlist" && tab !== "procurement" && (
      <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-grey-100 bg-white px-5 py-3 shadow-sm">
        <div className="flex min-w-60 flex-1 items-center gap-3">
          <span className="font-heading text-base font-semibold text-grey-900">Components</span>
          {isPack && (
            <>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-grey-100">
                <div className="h-full rounded-full bg-success" style={{ width: `${totalQty ? Math.round((totalPacked / totalQty) * 100) : 0}%` }} />
              </div>
              <span className="font-number text-sm text-grey-700">{totalPacked} / {totalQty} {isMfg ? "through all steps" : "packed"}</span>
            </>
          )}
        </div>
        {!isProd && (
        <div className="flex items-center gap-1">
          {([["all", "All", totalQty], ["pending", "Pending", totalQty - totalPacked], ["completed", "Completed", totalPacked]] as const).map(([k, label, n]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${filter === k ? "border-primary bg-primary-transparent text-primary" : "border-grey-100 bg-card text-grey-600 hover:bg-light-600"}`}
            >
              {label} <span className="font-number">({n})</span>
            </button>
          ))}
        </div>
        )}
        {isPack && (
          <Button type="button" size="sm" disabled={totalPacked === 0} onClick={finishBox}>
            <Check className="h-4 w-4" /> Finish box
          </Button>
        )}
        {showAction && (
          <Button type="button" size="sm" variant="outline" onClick={() => setHistoryKey("all")} aria-label="Edit history" title="History">
            <History className="h-4 w-4" /> History
          </Button>
        )}
        {isMfg && (
          <Button type="button" size="sm" variant="outline" onClick={() => setMfgHistOpen(true)} aria-label="Manufacturing history" title="Who ticked which pieces, and when">
            <History className="h-4 w-4" /> History
          </Button>
        )}
        {isMfg && picked.size > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-primary-transparent px-2 py-1">
            <span className="text-xs font-body font-semibold text-grey-900"><span className="font-number">{picked.size}</span> {picked.size === 1 ? "tick" : "ticks"} picked</span>
            <Button type="button" size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => setPicked(new Set())}>Clear</Button>
            {!onlyPacking && (
              <Button type="button" size="sm" className="h-6 px-2 text-xs" onClick={confirmPicked}>
                <Check className="h-3 w-3" /> Confirm
              </Button>
            )}
          </div>
        )}
        {isMfg && (() => {
          const n = [...picked].filter((id) => id.startsWith("packing|")).length;
          return (
            <Button type="button" size="sm" disabled={n === 0} onClick={confirmPicked} title={n ? undefined : "Tick pieces in the Packing column first"}>
              <Boxes className="h-4 w-4" /> Send to Packing{n ? <span className="font-number"> ({n})</span> : null}
            </Button>
          );
        })()}
        {!isProd && (
          <Button type="button" size="sm" variant="outline" disabled={isMfg ? !rows.some((r) => piecesOf(r.key, qtyOf(r.cells)).some((x) => x.steps && Object.values(x.steps).some(Boolean))) : totalPacked === 0} onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-grey-100 bg-white shadow-sm">
        <table
          className={`border-collapse text-left text-[12px] font-body ${colW && colW.length === shown.length + extraCols ? "table-fixed" : "w-full"}`}
          style={colW && colW.length === shown.length + extraCols ? { width: colW.reduce((a, b) => a + b, 0) } : undefined}
        >
          {colW && colW.length === shown.length + extraCols && <colgroup>{colW.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>}
          <thead className="bg-[var(--table-head)] text-grey-900">
            <tr ref={headRef}>
              {shown.map(({ h }, i) => <th key={h} className="relative overflow-hidden whitespace-nowrap border border-grey-100 px-2 py-2 font-semibold">{h}<span role="separator" aria-label={`Resize ${h}`} title="Drag to resize, double-click to reset" onPointerDown={(e) => startResize(i, e)} onDoubleClick={resetWidths} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-primary/40" /></th>)}
              {isProd && <th className="relative whitespace-nowrap border border-grey-100 px-2 py-2 text-center font-semibold">Grain<span role="separator" aria-label="Resize Grain" title="Drag to resize, double-click to reset" onPointerDown={(e) => startResize(shown.length, e)} onDoubleClick={resetWidths} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-primary/40" /></th>}
              {isProd && SIDES.map(([, label], k) => <th key={label} className="relative whitespace-nowrap border border-grey-100 px-2 py-2 text-center font-semibold">{label}<span role="separator" aria-label={`Resize ${label}`} title="Drag to resize, double-click to reset" onPointerDown={(e) => startResize(shown.length + 1 + k, e)} onDoubleClick={resetWidths} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-primary/40" /></th>)}
              {showAction && <th className="whitespace-nowrap border border-grey-100 px-2 py-2 text-center font-semibold">Action</th>}
              {isMfg && MFG_STEPS.map(([step, label]) => {
                const n = stepCount(step);
                const canPick = pickable(step);
                const allOn = (totalQty > 0 && n === totalQty) || (canPick.length > 0 && canPick.every((id) => picked.has(id)));
                const canAll = canPick.length > 0 || visibleRows.some((r) => piecesOf(r.key, qtyOf(r.cells)).some((x) => !!x.steps?.[step] !== !allOn && canTick(x, step, !allOn)));
                const start = stepStart(step);
                return (
                  <th key={step} className="whitespace-nowrap border border-grey-100 px-2 py-2 text-center font-semibold">
                    <div className="flex flex-col items-center gap-1">
                      <span>{label}</span>
                      <span className="flex items-center gap-1 font-number text-[11px] font-normal text-grey-600">
                        <input type="checkbox" aria-label={`${label} for every piece shown`} checked={allOn} disabled={!canAll} onChange={(e) => setStepAll(step, e.target.checked)} className="h-3.5 w-3.5 accent-primary disabled:opacity-40" />
                        {n}/{totalQty}
                      </span>
                      <span className="font-number text-[10px] font-normal text-grey-600" title="Start date: when the step before it ended">Start {start ? formatPoDate(start) : "—"}</span>
                      <span className="flex items-center gap-1 font-number text-[10px] font-normal text-grey-600">
                        End
                        {stepDates[step]?.end || allOn ? (
                          <input type="date" aria-label={`${label} end date`} value={stepDates[step]?.end ?? ""} onChange={(e) => { const end = e.target.value; setStepDates((d) => ({ ...d, [step]: { end } })); setDirty(true); }} className="h-5 w-[104px] rounded border border-grey-100 bg-white px-1 font-number text-[10px]" />
                        ) : "—"}
                      </span>
                    </div>
                  </th>
                );
              })}
              {isMfg && <th className="border border-grey-100 px-2 py-2 font-semibold">Note</th>}
              {!isPack ? null : (
              <th className="border border-grey-100 px-2 py-2 font-semibold">
                <div>Packing Box</div>
                <div className="mt-1 flex items-center gap-1 normal-case">
                  <select value={slipPick} onChange={(e) => { setSlipPick(e.target.value); setBoxPick(""); }} aria-label="Filter by packing slip" className="h-7 rounded-md border border-grey-100 bg-card px-1.5 text-[11px] font-normal text-grey-800 outline-none focus:border-primary">
                    <option value="">All slips</option>
                    {transport.map((_, i) => <option key={i} value={String(i)}>{psLabel(po.poNumber, i)}</option>)}
                  </select>
                  <select value={boxPick} onChange={(e) => setBoxPick(e.target.value)} aria-label="Filter by box number" className="h-7 rounded-md border border-grey-100 bg-card px-1.5 text-[11px] font-normal text-grey-800 outline-none focus:border-primary">
                    <option value="">All boxes</option>
                    {boxNumbers.map((n) => <option key={n} value={String(n)}>Box {n}</option>)}
                  </select>
                </div>
              </th>
              )}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map(({ key, cells }, idx) => {
              const qty = qtyOf(cells);
              const pieces = piecesOf(key, qty);
              const full = qty > 0 && pieces.every((x) => x.done);
              const cab = String(cells[0]).split(".")[0];
              const newCab = idx > 0 && String(visibleRows[idx - 1].cells[0]).split(".")[0] !== cab;
              return (
                <Fragment key={key}>
                {newCab && <tr aria-hidden><td colSpan={shown.length + extraCols} className="h-4 bg-light-600 p-0" /></tr>}
                <tr className={`align-top text-grey-800 ${full ? "bg-success-transparent" : ""}`}>
                  {shown.map(({ h, i }) => {
                    const work = isProd || isMfg;
                    const ed = work ? po.material.cutListEdits?.[key] : undefined;
                    const f = work && (EDIT_F as readonly string[]).includes(h) ? (h as (typeof EDIT_F)[number]) : null;
                    const value = f === "Description" ? ed?.name ?? cells[i] : f === "Remarks" ? ed?.remarks ?? cells[i] : f && f !== "Width" && f !== "Height" ? ed?.fields?.[f] ?? cells[i] : f === "Width" ? +cutSize(key, cells).w.toFixed(2) : f === "Height" ? +cutSize(key, cells).h.toFixed(2) : work && h === "Sq.Ft" ? sqFt(key, cells) : cells[i];
                    return (
                      <td key={h} className="overflow-hidden text-ellipsis whitespace-nowrap border border-grey-100 px-2 py-1.5 font-number">
                        {f && showAction && editKey === key ? (
                          <input aria-label={`${f} of row ${cells[0]}`} value={rowDraft[f] ?? String(value ?? "")} onChange={(e) => { const text = f === "Remarks" ? typedNote(e) : e.target.value; setRowDraft((d) => ({ ...d, [f]: text })); }} className="w-full min-w-12 rounded border border-grey-200 bg-white px-1 py-0.5 font-number text-xs" />
                        ) : value}
                      </td>
                    );
                  })}
                  {isProd && (
                    <td className="border border-grey-100 px-1 py-1">
                      <select
                        aria-label={`Grain of row ${cells[0]}`}
                        value={edgeGrain[key] ?? "n"}
                        onChange={(e) => { setEdgeGrain((m) => ({ ...m, [key]: e.target.value as "h" | "v" | "n" })); setDirty(true); }}
                        className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-center text-xs outline-none hover:border-grey-100 focus:border-primary"
                      >
                        <option value="n">None</option>
                        <option value="h">Horizontal ↔</option>
                        <option value="v">Vertical ↕</option>
                      </select>
                    </td>
                  )}
                  {isProd && SIDES.map(([side, label]) => {
                    const combo = edgeCombos[`${String(cells[headers.indexOf("Thk")] ?? "").trim()}|${String(cells[headers.indexOf("Internal Brand & Colour")] ?? "").trim()}|${String(cells[headers.indexOf("External Brand & Colour")] ?? "").trim()}`];
                    const fromCombo = !!combo && whereOf(combo.where).includes(label);
                    const on = edgeSides[key]?.[side] ?? fromCombo;
                    return (
                      <td key={side} className="border border-grey-100 px-2 py-1.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <input
                            type="checkbox"
                            aria-label={`${label} edge band of row ${cells[0]}`}
                            checked={on}
                            onChange={(e) => { setEdgeSides((m) => ({ ...m, [key]: { ...m[key], [side]: e.target.checked } })); setDirty(true); }}
                            className="h-4 w-4 accent-primary"
                          />
                          {on && (
                            <input
                              value={edgeCodes[key]?.[side] ?? combo?.band ?? ""}
                              onChange={(e) => { setEdgeCodes((m) => ({ ...m, [key]: { ...m[key], [side]: e.target.value } })); setDirty(true); }}
                              aria-label={`${label} edge band code of row ${cells[0]}`}
                              placeholder="Code"
                              className="w-14 rounded border border-transparent bg-transparent px-1 font-number text-[11px] font-semibold text-grey-700 outline-none hover:border-grey-200 focus:border-primary"
                            />
                          )}
                        </div>
                      </td>
                    );
                  })}
                  {showAction && (
                    <td className="border border-grey-100 px-2 py-1">
                      <div className="flex items-center justify-center gap-1">
                        {editKey === key ? (
                          <>
                            <button {...SAVE_BUTTON} type="button" aria-label={`Save row ${cells[0]}`} title="Save" onClick={() => void saveRow(key, cells)} className="rounded p-1 text-success hover:bg-light-600"><Check className="h-4 w-4" /></button>
                            <button type="button" aria-label={`Cancel editing row ${cells[0]}`} title="Cancel" onClick={() => { setEditKey(null); setRowDraft({}); }} className="rounded p-1 text-grey-500 hover:bg-light-600"><X className="h-4 w-4" /></button>
                          </>
                        ) : (
                          <button type="button" aria-label={`Edit row ${cells[0]}`} title="Edit" onClick={() => { setRowDraft({}); setEditKey(key); }} className="rounded p-1 text-grey-500 hover:bg-light-600 hover:text-primary"><Pencil className="h-4 w-4" /></button>
                        )}
                      </div>
                    </td>
                  )}
                  {isMfg && MFG_STEPS.map(([step, label]) => (
                    <td key={step} className="border border-grey-100 px-2 py-1">
                      <div className="flex flex-col items-center gap-1">
                        {pieces.map((pc, k) => (
                          <div key={k} className="flex h-7 items-center">
                            <input type="checkbox" aria-label={`Piece ${k + 1} of row ${cells[0]} ${label}`} checked={!!pc.steps?.[step] || picked.has(pickId(step, key, k))} disabled={!canTick(pc, step, !pc.steps?.[step])} title={canTick(pc, step, !pc.steps?.[step]) ? undefined : pc.steps?.[step] ? "Un-tick the next step first" : "Tick the step before this first"} onChange={(e) => setStep(key, qty, k, step, e.target.checked)} className="h-4 w-4 accent-primary disabled:cursor-not-allowed disabled:opacity-40" />
                          </div>
                        ))}
                      </div>
                    </td>
                  ))}
                  {isMfg && (
                    <td className="border border-grey-100 px-2 py-1">
                      <div className="flex flex-col gap-1">
                        {pieces.map((pc, k) => (
                          <div key={k} className="flex h-7 items-center gap-2">
                            <span className="w-6 shrink-0 text-right font-number text-[11px] text-grey-500">{k + 1}.</span>
                            <Input value={pc.note} onChange={(e) => setPiece(key, qty, k, { note: typedNote(e) })} aria-label={`Note for piece ${k + 1} of row ${cells[0]}`} placeholder="Note" className="h-7 min-w-40 text-xs" />
                          </div>
                        ))}
                      </div>
                    </td>
                  )}
                  {isPack && (
                  <td className="border border-grey-100 px-2 py-1">
                    <div className="flex flex-col gap-1">
                      {pieces.map((pc, k) => ({ pc, k })).filter(({ pc, k }) => ready(key, k) && matches(pc)).map(({ pc, k }) => (
                        <div key={k} className="flex items-center gap-2">
                          <input type="checkbox" aria-label={`Piece ${k + 1} of row ${cells[0]} packed`} checked={pc.done} onChange={(e) => setPiece(key, qty, k, { done: e.target.checked })} className="h-4 w-4 accent-primary" />
                          {pc.done && pc.seq ? <span className="whitespace-nowrap text-center font-number text-[11px] font-semibold text-primary">{pc.seq} · {psLabel(po.poNumber, pc.tr ?? 0)}</span> : null}
                          {pc.done && <Input value={pc.note} onFocus={() => { if (!pc.seq) numberGroup(); }} onChange={(e) => shareNote(pc.seq, pc.tr, typedNote(e))} placeholder="Note" className="h-7 min-w-48 text-xs" />}
                        </div>
                      ))}
                    </div>
                  </td>
                  )}
                </tr>
                </Fragment>
              );
            })}
            {visibleRows.length === 0 && (
              <tr><td colSpan={shown.length + extraCols} className="px-3 py-6 text-center text-grey-400">{rows.length === 0 ? "This invoice has no component rows yet." : filter === "pending" ? (isMfg ? "Every piece is through all steps." : "Everything is packed.") : isMfg ? "No piece is through all steps yet." : "Nothing is packed yet."}</td></tr>
            )}
          </tbody>
          {visibleRows.length > 0 && (
            <tfoot>
              <tr className="bg-[var(--table-head)] font-semibold text-grey-900">
                {shown.map(({ h, i }, k) => (
                  <td key={h} className="border border-grey-100 px-2 py-1.5 font-number">
                    {k === 0 ? "Total" : h === "Qty" ? visibleRows.reduce((n, r) => n + (Number((isProd || isMfg ? po.material.cutListEdits?.[r.key]?.fields?.Qty : undefined) ?? r.cells[i]) || 0), 0) : h === "Sq.Ft" ? visibleRows.reduce((n, r) => n + (isProd || isMfg ? Number(sqFt(r.key, r.cells)) : Number(r.cells[i]) || 0), 0).toFixed(2) : ""}
                  </td>
                ))}
                <td colSpan={extraCols} className="border border-grey-100" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      </>
      )}
    </div>
  );
}
