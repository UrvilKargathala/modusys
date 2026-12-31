export type SnapshotMaterial = { id: string; category: string; name: string; description?: string; deleted?: boolean };
export type SnapshotFurniturePrice = { id: string; thicknessId: string; rawMaterialTypeId: string; internalColourId: string; externalColourId: string; variantId?: string; brandId?: string; description?: string; rate: number; deleted?: boolean; vendorId?: string };
export type SnapshotHardwarePrice = { id: string; articleNo: string; categoryId: string; brandId: string; unitId: string; levelTypeId?: string; description?: string; mrp: number; discountPct?: number; deleted?: boolean };
export type SnapshotCabinetType = { id: string; name: string; shortCode: string; active?: boolean; brandId?: string; description?: string; components?: unknown; deleted?: boolean };
export type SnapshotUnitType = { id: string; name: string; shortCode: string; active?: boolean; categoryId?: string; brandId?: string; description?: string; components?: unknown; hardware?: unknown; cabinetTypeLinks?: unknown; deleted?: boolean };
export type SnapshotPanelSpec = { id: string; brand: string; product: string; length: number; height: number; description?: string; panels?: unknown };
export type SnapshotQuoteTemplate = { id: string; notes?: unknown; terms?: unknown; paymentTerms?: unknown };

export type TemplateSnapshotData = {
  materialItems: SnapshotMaterial[];
  furniturePrices: SnapshotFurniturePrice[];
  hardwarePrices: SnapshotHardwarePrice[];
  purchaseFurniturePrices: SnapshotFurniturePrice[];
  cabinetTypes: SnapshotCabinetType[];
  unitTypes: SnapshotUnitType[];
  panelCalcSpecs: SnapshotPanelSpec[];
  quoteTemplates: SnapshotQuoteTemplate[];
};

export const SNAPSHOT_KEYS = ["materialItems", "furniturePrices", "hardwarePrices", "purchaseFurniturePrices", "cabinetTypes", "unitTypes", "panelCalcSpecs", "quoteTemplates"] as const;

export function toSnapshotData(value: unknown): TemplateSnapshotData {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const out = {} as Record<(typeof SNAPSHOT_KEYS)[number], unknown[]>;
  for (const key of SNAPSHOT_KEYS) out[key] = Array.isArray(v[key]) ? (v[key] as unknown[]) : [];
  return out as unknown as TemplateSnapshotData;
}

export const snapshotCounts = (d: TemplateSnapshotData) => ({
  materialItems: d.materialItems.filter((x) => !x.deleted).length,
  prices: d.furniturePrices.filter((x) => !x.deleted).length + d.hardwarePrices.filter((x) => !x.deleted).length + d.purchaseFurniturePrices.filter((x) => !x.deleted).length,
  unitTypes: d.unitTypes.filter((x) => !x.deleted).length,
  cabinetTypes: d.cabinetTypes.filter((x) => !x.deleted).length,
});

export type SnapshotTab = "material-spec" | "pricing-list" | "unit-type" | "cabinet-type" | "template";
export const SNAPSHOT_TABS: SnapshotTab[] = ["material-spec", "pricing-list", "unit-type", "cabinet-type", "template"];
export type SnapshotTable = { key: string; label: string; columns: string[]; numeric: number[]; rows: string[][] };

const size = (v: unknown) => (Array.isArray(v) ? v.length : 0);
const money = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "");
const yesNo = (v: boolean | undefined) => (v === false ? "No" : "Yes");
const lines = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? String((x as { text?: unknown; title?: unknown }).text ?? (x as { title?: unknown }).title ?? "") : "")).filter((s) => s.trim() !== "") : [];

export const categoryLabel = (category: string) =>
  category
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");

export function snapshotTables(d: TemplateSnapshotData, tab: SnapshotTab): SnapshotTable[] {
  const names = new Map(d.materialItems.map((m) => [m.id, m.name]));
  const name = (id: string | undefined) => (id ? names.get(id) ?? "" : "");
  const live = <T extends { deleted?: boolean }>(rows: T[]) => rows.filter((r) => !r.deleted);

  if (tab === "material-spec") {
    return [
      {
        key: "material-spec",
        label: "Material Spec",
        columns: ["Category", "Name", "Description"],
        numeric: [],
        rows: live(d.materialItems)
          .map((m) => [categoryLabel(m.category), m.name, m.description ?? ""])
          .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])),
      },
    ];
  }
  if (tab === "pricing-list") {
    const furniture = (rows: SnapshotFurniturePrice[]) => live(rows).map((f) => [name(f.thicknessId), name(f.rawMaterialTypeId), name(f.internalColourId), name(f.externalColourId), name(f.variantId), name(f.brandId), money(f.rate)]);
    const furnitureColumns = ["Thickness", "Raw Material", "Internal Colour", "External Colour", "Variant", "Brand", "Rate"];
    return [
      { key: "furniture-prices", label: "Furniture", columns: furnitureColumns, numeric: [6], rows: furniture(d.furniturePrices) },
      {
        key: "hardware-prices",
        label: "Hardware",
        columns: ["Article No", "Category", "Brand", "Unit", "Description", "MRP", "Discount %", "Rate"],
        numeric: [5, 6, 7],
        rows: live(d.hardwarePrices).map((h) => [h.articleNo, name(h.categoryId), name(h.brandId), name(h.unitId), h.description ?? "", money(h.mrp), money(h.discountPct ?? 0), money(h.mrp * (1 - (h.discountPct ?? 0) / 100))]),
      },
      { key: "purchase-furniture-prices", label: "Purchase Furniture", columns: furnitureColumns, numeric: [6], rows: furniture(d.purchaseFurniturePrices) },
    ];
  }
  if (tab === "unit-type") {
    return [
      {
        key: "unit-types",
        label: "Unit Type",
        columns: ["Name", "Short Code", "Category", "Brand", "Active", "Cabinet Types", "Components", "Hardware"],
        numeric: [5, 6, 7],
        rows: live(d.unitTypes).map((u) => [u.name, u.shortCode, name(u.categoryId), name(u.brandId), yesNo(u.active), String(size(u.cabinetTypeLinks)), String(size(u.components)), String(size(u.hardware))]),
      },
    ];
  }
  if (tab === "cabinet-type") {
    return [
      {
        key: "cabinet-types",
        label: "Cabinet Type",
        columns: ["Name", "Short Code", "Brand", "Active", "Components", "Description"],
        numeric: [4],
        rows: live(d.cabinetTypes).map((c) => [c.name, c.shortCode, name(c.brandId), yesNo(c.active), String(size(c.components)), c.description ?? ""]),
      },
    ];
  }
  return d.quoteTemplates.flatMap((t) => {
    const kind = t.id === "purchase" ? "Purchase" : "Quote";
    return [
      { key: `${t.id}-notes`, label: `${kind} Notes`, columns: ["Note"], numeric: [], rows: lines(t.notes).map((s) => [s]) },
      { key: `${t.id}-terms`, label: `${kind} Terms`, columns: ["Term"], numeric: [], rows: lines(t.terms).map((s) => [s]) },
      { key: `${t.id}-payment-terms`, label: `${kind} Payment Terms`, columns: ["Payment term"], numeric: [], rows: lines(t.paymentTerms).map((s) => [s]) },
    ];
  });
}
