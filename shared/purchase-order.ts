export type VendorContact = { name: string; phone: string };

export type Vendor = {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  gst: string;
  code: string;
  contacts: VendorContact[];
  emails: string[];
  kind?: "vendor" | "dealer";
  category?: string;
  area?: string;
  salesPerson?: string;
  createdAt: string;
};

export const MFG_STEPS = [["pressing", "Pressing"], ["cutting", "Cutting"], ["edgeBand", "Edge Band"], ["drilling", "Drilling"], ["manual", "Manual Work"], ["assembly", "Assembly"], ["qc", "Quality Check"], ["packing", "Packing"]] as const;
export type MfgStep = (typeof MFG_STEPS)[number][0];

export type PoGroup = "carcass" | "shutter" | "other-panel" | "hardware";

export const PO_GROUPS: { key: PoGroup; code: string; label: string }[] = [
  { key: "carcass", code: "A", label: "Cabinet Components" },
  { key: "shutter", code: "B", label: "Shutter" },
  { key: "other-panel", code: "C", label: "Other Panel" },
  { key: "hardware", code: "D", label: "Hardware" },
];

export type PurchaseOrderLine = {
  id: string;
  lineKey?: string;
  group: PoGroup;
  srNo: number;
  position: number;
  description: string;
  designType: string;
  width: number;
  depth: number;
  height: number;
  qty: number;
  sqft: number;
  internalColour: string;
  externalColour: string;
  material: string;
  articleNo: string;
  brand: string;
  category: string;
  unit: string;
  rate: number;
  discountPct?: number;
  remarks: string;
  vendorId?: string;
};

export type GstMode = "intra" | "inter";

export type PoStatus = string;
export const DIRECT_PO_STATUSES: PoStatus[] = ["pending", "confirmed", "in-production", "delivered"];
export const PO_STATUSES: PoStatus[] = DIRECT_PO_STATUSES;
export const PO_STATUS_LABEL: Record<string, string> = { pending: "Pending", confirmed: "Confirmed", "in-production": "In Production", delivered: "Dispatched" };
const LEGACY_STATUS: Record<string, PoStatus> = { "part-completed": "in-production", completed: "delivered" };
export const asPoStatus = (s: unknown): PoStatus => {
  const t = typeof s === "string" ? s.trim().slice(0, 40) : "";
  if (!t) return "pending";
  const key = t.toLowerCase().replace(/\s+/g, "-");
  if (LEGACY_STATUS[key]) return LEGACY_STATUS[key];
  return DIRECT_PO_STATUSES.includes(key) ? key : t;
};
let renamedStatuses: Record<string, string> = {};
let hiddenStatuses: string[] = [];
export const setPoStatusSettings = (s: { poStatusLabels?: Record<string, string>; poHiddenStatuses?: string[] }) => {
  renamedStatuses = s.poStatusLabels ?? {};
  hiddenStatuses = s.poHiddenStatuses ?? [];
};
export const isFixedPoStatus = (s: string) => DIRECT_PO_STATUSES.includes(s) || s.toLowerCase() === "packing";
export const poStatusLabel = (s: string) => renamedStatuses[asPoStatus(s)] ?? PO_STATUS_LABEL[asPoStatus(s)] ?? asPoStatus(s);
export const isDeliveryDone = (s: string) => poStatusLabel(s).trim().toLowerCase().replace(/\s+/g, " ") === "delivery done";
export const poStatusList = (orders: { status: string }[], added: string[] = []): PoStatus[] =>
  [...new Set([...DIRECT_PO_STATUSES, ...added.map((a) => asPoStatus(a)), ...orders.map((o) => asPoStatus(o.status))])].filter(
    (st) => !hiddenStatuses.includes(st) || orders.some((o) => asPoStatus(o.status) === st)
  );
const PO_STATUS_STYLES: Record<string, string> = {
  pending: "border border-warning bg-warning-200 font-semibold text-grey-900",
  confirmed: "border border-indigo bg-indigo-200 font-semibold text-grey-900",
  "in-production": "border border-warning bg-warning-200 font-semibold text-grey-900",
  delivered: "border border-teal bg-teal-200 font-semibold text-grey-900",
};
export const poStatusStyle = (s: string) => PO_STATUS_STYLES[asPoStatus(s)] ?? "border border-grey-200 bg-grey-100 font-semibold text-grey-900";
export const PO_STATUS_STYLE = new Proxy(PO_STATUS_STYLES, { get: (t, k: string) => t[k] ?? poStatusStyle(k) }) as Record<string, string>;

export type PurchaseOrder = {
  id: string;
  poNumber: string;
  poDate: string;
  requiredDate: string;
  vendorId: string;
  vendorName: string;
  quoteId: string | null;
  customerId: string | null;
  discountPct: number;
  material: PoMaterial;
  gstMode: GstMode;
  status: PoStatus;
  roundOff: number;
  remarks: string;
  createdAt: string;
  lines: PurchaseOrderLine[];
};

export const SQMM_PER_SQFT = 92_903.04;

export function panelSqft(width: number, height: number, qty: number): number {
  return (width * height * qty) / SQMM_PER_SQFT;
}

export type PoCabinet = {
  label: string;
  unitName: string;
  space: string;
  width: number;
  depth: number;
  height: number;
  qty: number;
  cabinetTypeId: string;
  unitQty: number;
  designType?: string;
  remark?: string;
  design?: string;
  cabinetName?: string;
  vendorId?: string;
  internalColour?: string;
  externalColour?: string;
  material?: string;
  componentsVisible?: boolean;
};

export type PoMaterial = {
  direct?: boolean;
  proforma?: boolean;
  approxDeliveryDate?: string;
  highlight?: boolean;
  highlightColor?: string;
  orderType?: string;
  vendorPiNo?: string;
  refCode?: string;
  vendorPiDate?: string;
  vendorPiAmount?: number;
  productTypeId?: string;
  shutterRawMaterial: string;
  otherRawMaterial: string;
  cabinetRawMaterial: string;
  finishes?: Partial<Record<"shutterInternalColour" | "shutterExternalColour" | "cabinetInternalColour" | "cabinetExternalColour", string>>;
  cabinetOtherRawMaterial: string;
  internalColours: string[];
  externalColours: string[];
  cabinets: Record<string, PoCabinet>;
  brandVendors?: Record<string, string>;
  dimNotes?: Record<string, string>;
  additionalExternal?: { shutter?: string[]; cabinet?: string[] };
  otherPanelSort?: { key: "description" | "depth"; dir: "asc" | "desc" };
  finishColors?: { shutter?: Record<string, string>; cabinet?: Record<string, string> };
  statusLog?: { status: string; date: string; note: string; amount?: number; advance?: number; balance?: number }[];
  finishEntries?: { id: string; where: string; rawMaterial: string; internal: string; external: string }[];
  production?: Record<string, { pieces: { done: boolean; note: string }[] }>;
  manufacturing?: Record<string, { pieces: { done: boolean; note: string; steps?: Partial<Record<MfgStep, boolean>>; dates?: Partial<Record<MfgStep, string>> }[] }>;
  stepDates?: Partial<Record<MfgStep, { end?: string }>>;
  mfgHistory?: { at: string; by: string; step: MfgStep; action: "tick" | "untick" | "end"; pieces: { key: string; k: number; label: string }[]; date?: string }[];
  packingSent?: string;
  fromPoId?: string;
  workOrders?: WorkOrder[];
  workOrderNo?: string;
  workOrderDate?: string;
  fromRequirement?: { roId: string; lines: string[] };
  edgeBandCombos?: Record<string, { band: string; where: string; bandW?: string; bandH?: string }>;
  edgeBandCodes?: Record<string, Partial<{ top: string; bottom: string; lh: string; rh: string }>>;
  edgeBandGrain?: Record<string, "h" | "v" | "n">;
  usedEdgeBand?: Record<string, { width?: string; thickness?: string; wastage?: string }>;
  extraHardware?: ExtraHardware[];
  cutListEdits?: Record<string, Partial<{ w: number; h: number; name: string; remarks: string; grain: "h" | "v" | "n"; top: string; bottom: string; lh: string; rh: string; fields: Record<string, string> }>>;
  cutListHistory?: { at: string; by: string; id: string; sr: string; piece: string; field: string; from: string; to: string }[];
  edgeBandSides?: Record<string, Partial<{ top: boolean; bottom: boolean; lh: boolean; rh: boolean }>>;
  edgeBandColours?: { id: string; where: string; internal: string; external: string }[];
  transport?: { name: string; lr: string; date?: string; boxes: number; amount?: number; invoiceNo?: string; invoiceDate?: string; localName?: string; localBoxes?: number; localAmount?: number; labour?: number }[];
  packing?: Record<string, { pieces: { done: boolean; note: string; seq?: number; tr?: number }[] }>;
  additionalColors?: { shutter?: Record<string, string>; cabinet?: Record<string, string> };
  hardwareStock?: Record<string, { stock?: number; receipts?: { id: string; vendorId?: string; billNo: string; qty: number; date: string; remark: string }[] }>;
};

export const brandKey = (brand: string) => brand.trim().toLowerCase();

export function brandVendorName(po: PurchaseOrder, vendors: { id: string; name: string }[], brand: string) {
  const id = po.material.brandVendors?.[brandKey(brand)] || po.vendorId;
  return vendors.find((v) => v.id === id)?.name ?? po.vendorName ?? "";
}

export const blankMaterial = (): PoMaterial => ({ shutterRawMaterial: "", otherRawMaterial: "", cabinetRawMaterial: "", cabinetOtherRawMaterial: "", internalColours: [], externalColours: [], cabinets: {} });

export function lineAmount(l: Pick<PurchaseOrderLine, "group" | "rate" | "sqft" | "qty" | "discountPct">): number {
  return l.group === "hardware" ? l.rate * (1 - (l.discountPct ?? 0) / 100) * l.qty : l.rate * l.sqft;
}

export const COMPANY_STATE = "Gujarat";
export const COMPANY_GST = "24AAZFT9177A1ZM";
export function gstModeFor(vendorState: string): GstMode {
  return vendorState.trim().toLowerCase() === COMPANY_STATE.toLowerCase() ? "intra" : "inter";
}

export function poTotals(po: Pick<PurchaseOrder, "lines" | "discountPct" | "gstMode" | "roundOff">) {
  const amount = po.lines.reduce((s, l) => s + lineAmount(l), 0);
  const discount = (amount * po.discountPct) / 100;
  const taxable = amount - discount;
  const stateGst = po.gstMode === "intra" ? taxable * 0.09 : 0;
  const centralGst = po.gstMode === "intra" ? taxable * 0.09 : 0;
  const igst = po.gstMode === "inter" ? taxable * 0.18 : 0;
  const final = taxable + stateGst + centralGst + igst + po.roundOff;
  return { amount, discount, taxable, stateGst, centralGst, igst, final };
}

export function customerCodeFrom(firstName = "", lastName = "") {
  const two = (w: string) => w.replace(/[^a-z]/gi, "").slice(0, 2);
  return (two(firstName) + two(lastName)).toUpperCase();
}

export function customerCode(c: { firstName?: string; lastName?: string; name: string }) {
  const words = c.name.trim().split(/\s+/);
  return c.lastName?.trim() ? customerCodeFrom(c.firstName || words[0], c.lastName) : customerCodeFrom(words[0], words.length > 1 ? words[words.length - 1] : "");
}

export function buildPoNumber(parts: { customer?: string; type?: string }, otherNumbers: string[]) {
  const running = otherNumbers.reduce((m, n) => {
    const r = /^(\d+)\//.exec(n.trim());
    return r ? Math.max(m, Number(r[1])) : m;
  }, 0) + 1;
  const mid = [parts.customer, parts.type].map((p) => (p ?? "").trim().toUpperCase()).filter(Boolean).join("-");
  const lead = mid ? `${mid}-` : "";
  const id = otherNumbers.reduce((m, n) => {
    const rest = n.trim().toUpperCase().replace(/^\d+\//, "");
    const k = rest.startsWith(lead) ? Number(rest.slice(lead.length)) : NaN;
    return Number.isInteger(k) && /^\d+\//.test(n.trim()) ? Math.max(m, k) : m;
  }, 0);
  return `${String(running).padStart(4, "0")}/${lead}${String(id + 1).padStart(2, "0")}`;
}

export function nextCopyNumber(original: string, otherNumbers: string[]) {
  const m = /^(.*)-(\d+)$/.exec(original.trim());
  if (!m) return "";
  const prefix = `${m[1]}-`.toUpperCase();
  const max = otherNumbers.reduce((hi, n) => {
    const u = n.toUpperCase();
    const id = u.startsWith(prefix) ? Number(u.slice(prefix.length)) : NaN;
    return Number.isInteger(id) ? Math.max(hi, id) : hi;
  }, Number(m[2]));
  return `${m[1]}-${String(max + 1).padStart(m[2].length, "0")}`;
}

export function mostUsed(values: string[]): string {
  const n = new Map<string, number>();
  for (const v of values) if (v) n.set(v, (n.get(v) ?? 0) + 1);
  let best = "";
  for (const [v, c] of n) if (c > (n.get(best) ?? 0)) best = v;
  return best;
}

export function highlightFor(po: PurchaseOrder, l: Pick<PurchaseOrderLine, "group" | "externalColour">): string | undefined {
  if (l.group === "hardware" || !l.externalColour) return undefined;
  const own = l.group === "shutter" ? "shutter" : "cabinet";
  const other = own === "shutter" ? "cabinet" : "shutter";
  for (const side of [own, other] as const) {
    if ((po.material.additionalExternal?.[side] ?? []).includes(l.externalColour)) {
      const c = po.material.additionalColors?.[side]?.[l.externalColour];
      if (c) return c;
    }
  }
  return po.material.finishColors?.[own]?.[`external|${l.externalColour}`];
}
export function highlightInternal(po: PurchaseOrder, l: Pick<PurchaseOrderLine, "group" | "internalColour">): string | undefined {
  if (l.group === "hardware" || !l.internalColour) return undefined;
  return po.material.finishColors?.[l.group === "shutter" ? "shutter" : "cabinet"]?.[`internal|${l.internalColour}`];
}

export function sortOtherPanel<T extends Pick<PurchaseOrderLine, "description" | "depth">>(rows: T[], sort?: PoMaterial["otherPanelSort"]): T[] {
  if (!sort) return rows;
  const d = sort.dir === "desc" ? -1 : 1;
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const c = sort.key === "depth" ? a.r.depth - b.r.depth : a.r.description.localeCompare(b.r.description, undefined, { sensitivity: "base", numeric: true });
      return c * d || a.i - b.i;
    })
    .map((x) => x.r);
}

export const WO_STATE_KEYS = ["production", "edgeBandCombos", "edgeBandColours", "edgeBandSides", "edgeBandCodes", "edgeBandGrain", "usedEdgeBand", "cutListEdits", "cutListHistory", "extraHardware", "manufacturing", "packing", "transport", "stepDates", "packingSent", "mfgHistory"] as const;
export type ExtraHardware = { id: string; kind: "cabinet" | "misc"; brand: string; category: string; description: string; articleNo: string; unit: string; qty: number };
export type WorkOrderState = Partial<Pick<PoMaterial, (typeof WO_STATE_KEYS)[number]>>;
export type WorkOrder = { id: string; no: string; date: string; lines: string[]; status?: WorkOrderStatus; mfgStart?: string; state?: WorkOrderState; procurement?: ProcItem[] };
export type ProcReceipt = { id: string; billNo: string; billDate: string; qty: number; amount: number; vendor: string; remark: string };
export type ProcItem = { key: string; kind: "board" | "band" | "hardware"; brand: string; category: string; articleNo: string; name: string; unit: string; req: number; stock: number; receipts: ProcReceipt[] };
export const procBalance = (i: ProcItem) => i.req - i.stock - i.receipts.reduce((n, r) => n + r.qty, 0);
export function mergeProcurement(old: ProcItem[] | undefined, fresh: Omit<ProcItem, "stock" | "receipts">[]): ProcItem[] {
  const prev = new Map((old ?? []).map((i) => [i.key, i]));
  const out: ProcItem[] = fresh.map((f) => ({ ...f, stock: prev.get(f.key)?.stock ?? 0, receipts: prev.get(f.key)?.receipts ?? [] }));
  const keys = new Set(fresh.map((f) => f.key));
  for (const i of old ?? []) if (!keys.has(i.key) && i.receipts.length) out.push({ ...i, req: 0 });
  return out;
}
export type WorkOrderStatus = "pending" | "procurement" | "manufacturing";
export const WO_STATUSES: { value: WorkOrderStatus; label: string; className: string }[] = [
  { value: "pending", label: "Pending", className: PO_STATUS_STYLES.pending },
  { value: "procurement", label: "Material Procurement", className: "border border-orange bg-orange-200 font-semibold text-grey-900" },
  { value: "manufacturing", label: "Send to Manufacturing", className: "border border-indigo bg-indigo-200 font-semibold text-grey-900" },
];
