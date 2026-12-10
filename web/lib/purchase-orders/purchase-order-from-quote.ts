import type { Quote, QuoteCabinet } from "@shared/models/quote";
import type { MaterialItem } from "@shared/models/material";
import type { HardwarePriceItem } from "@shared/models/pricing";
import type { UnitType, FurnitureLineItem } from "@shared/models/unit-type";
import type { CabinetType } from "@shared/models/cabinet-type";
import { carcassUnitFor, evaluateFormula, unitQtyFactor } from "@/lib/quotes/quote-pricing";
import { panelSqft, type PoCabinet, type PoGroup, type PoMaterial, type PurchaseOrderLine } from "@shared/purchase-order";

export type PoLineDraft = Omit<PurchaseOrderLine, "id"> & { sourceId?: string };

type Ctx = { materials: MaterialItem[]; unitTypes: UnitType[]; hardwareItems: HardwarePriceItem[] };

const unitQty = (u: { qty: number; autoPopulated?: boolean }) => unitQtyFactor(u);

export function buildPoFromQuote(quote: Quote, { materials, unitTypes, hardwareItems }: Ctx): { material: PoMaterial; lines: PoLineDraft[] } {
  const name = (id?: string) => (id ? materials.find((m) => m.id === id)?.name ?? "" : "");
  const thickness = (id?: string) => parseFloat(name(id)) || 0;

  const cabinets: { cabinet: QuoteCabinet; unit: Quote["units"][number]; srNo: number }[] = [];
  let sr = 0;
  for (const unit of quote.units) for (const cabinet of unit.cabinets) cabinets.push({ cabinet, unit, srNo: ++sr });

  const lines: PoLineDraft[] = [];
  const panelRow = (group: PoGroup, item: FurnitureLineItem, dims: { width: number; depth: number; height: number }, c: (typeof cabinets)[number], fallback: string) => {
    const vars = { W: dims.width, D: dims.depth, H: dims.height };
    const qty = item.qty * unitQty(c.unit);
    const width = Math.round(evaluateFormula(item.widthFormula, vars));
    const height = Math.round(evaluateFormula(item.heightFormula, vars));
    if (!width || !height) return;
    lines.push({
      sourceId: item.id,
      group,
      srNo: c.srNo,
      position: lines.length,
      description: name(item.componentTypeId) || fallback,
      designType: "",
      width,
      depth: thickness(item.thicknessId),
      height,
      qty,
      sqft: panelSqft(width, height, qty),
      internalColour: "",
      externalColour: "",
      material: name(item.rawMaterialTypeId),
      articleNo: "",
      brand: "",
      category: "",
      unit: "",
      rate: 0,
      remarks: "",
    });
  };

  for (const c of cabinets) for (const i of c.cabinet.components) panelRow("carcass", i, carcassUnitFor(c.cabinet, c.unit), c, "Carcass");
  for (const c of cabinets) for (const i of c.cabinet.externalFinishes) panelRow("shutter", i, c.unit, c, "Shutter");
  for (const c of cabinets) for (const i of c.cabinet.panels) panelRow("other-panel", i, c.unit, c, "Panel");
  for (const c of cabinets) {
    for (const h of c.cabinet.hardware) {
      const matched = hardwareItems.find((x) => x.id === h.hardwareItemId);
      const qty = Math.round(evaluateFormula(h.qtyFormula, { W: c.unit.width, D: c.unit.depth, H: c.unit.height })) * unitQty(c.unit);
      if (!qty) continue;
      lines.push({
        sourceId: h.id,
        group: "hardware",
        srNo: c.srNo,
        position: lines.length,
        description: h.description ?? matched?.description ?? "",
        designType: "",
        width: 0,
        depth: 0,
        height: 0,
        qty,
        sqft: 0,
        internalColour: "",
        externalColour: "",
        material: "",
        articleNo: h.articleNo ?? matched?.articleNo ?? "",
        brand: name(h.brandId ?? matched?.brandId),
        category: name(h.categoryId),
        unit: name(matched?.unitId),
        rate: 0,
        remarks: "",
      });
    }
  }

  const cabinetInfo: Record<string, PoCabinet> = {};
  for (const c of cabinets) {
    const dims = carcassUnitFor(c.cabinet, c.unit);
    cabinetInfo[String(c.srNo)] = {
      label: c.cabinet.label,
      ...(c.cabinet.cabinetName ? { cabinetName: c.cabinet.cabinetName } : {}),
      unitName: unitTypes.find((u) => u.id === c.unit.unitTypeId)?.name ?? "",
      space: name(c.unit.spaceId),
      width: dims.width,
      depth: dims.depth,
      height: dims.height,
      qty: dims.qty,
      cabinetTypeId: c.cabinet.cabinetTypeId,
      unitQty: unitQty(c.unit),
    };
  }

  const distinct = (xs: string[]) => [...new Set(xs.filter(Boolean))];
  const shutters = lines.filter((l) => l.group === "shutter");
  const others = lines.filter((l) => l.group !== "shutter" && l.group !== "hardware");
  const material: PoMaterial = {
    cabinetRawMaterial: "",
    cabinetOtherRawMaterial: "",
    shutterRawMaterial: name(quote.shutterFinishRawMaterialId) || distinct(shutters.map((l) => l.material))[0] || "",
    otherRawMaterial: distinct(others.map((l) => l.material))[0] ?? "",
    internalColours: [],
    externalColours: [],
    cabinets: cabinetInfo,
  };
  return { material, lines };
}

export function recalcCarcass({
  cabinetType,
  cabinet,
  lines,
  materials,
}: {
  cabinetType: CabinetType;
  cabinet: PoCabinet;
  lines: PurchaseOrderLine[];
  materials: MaterialItem[];
}): { lines: PurchaseOrderLine[]; recalculated: number } {
  const name = (id?: string) => (id ? materials.find((m) => m.id === id)?.name ?? "" : "");
  const vars = { W: cabinet.width, D: cabinet.depth, H: cabinet.height };
  const seen = new Map<string, number>();
  let recalculated = 0;
  const out = lines.map((l) => {
    const nth = seen.get(l.description) ?? 0;
    seen.set(l.description, nth + 1);
    const comp = cabinetType.components.filter((c) => (name(c.componentTypeId) || "Carcass") === l.description)[nth];
    if (!comp) return l;
    const width = Math.round(evaluateFormula(comp.widthFormula, vars));
    const height = Math.round(evaluateFormula(comp.heightFormula, vars));
    if (!width || !height) return l;
    const qty = comp.qty * Math.max(1, cabinet.qty) * Math.max(1, cabinet.unitQty);
    recalculated++;
    return { ...l, width, height, qty, sqft: panelSqft(width, height, qty) };
  });
  return { lines: out, recalculated };
}

export function quoteCabinetInfo(quote: Quote): Map<number, { cabinetTypeId: string; unitQty: number }> {
  const out = new Map<number, { cabinetTypeId: string; unitQty: number }>();
  let sr = 0;
  for (const unit of quote.units) for (const cabinet of unit.cabinets) out.set(++sr, { cabinetTypeId: cabinet.cabinetTypeId, unitQty: unitQty(unit) });
  return out;
}

export function buildCarcassFromType({
  cabinetType,
  cabinet,
  srNo,
  materials,
}: {
  cabinetType: CabinetType;
  cabinet: PoCabinet;
  srNo: number;
  materials: MaterialItem[];
}): PoLineDraft[] {
  const name = (id?: string) => (id ? materials.find((m) => m.id === id)?.name ?? "" : "");
  const vars = { W: cabinet.width, D: cabinet.depth, H: cabinet.height };
  const out: PoLineDraft[] = [];
  for (const comp of cabinetType.components) {
    const width = Math.round(evaluateFormula(comp.widthFormula, vars));
    const height = Math.round(evaluateFormula(comp.heightFormula, vars));
    if (!width || !height) continue;
    const qty = comp.qty * Math.max(1, cabinet.qty) * Math.max(1, cabinet.unitQty || 1);
    out.push({
      group: "carcass",
      srNo,
      position: 0,
      description: name(comp.componentTypeId) || "Carcass",
      designType: "",
      width,
      depth: parseFloat(name(comp.thicknessId)) || 0,
      height,
      qty,
      sqft: panelSqft(width, height, qty),
      internalColour: cabinet.internalColour ?? "",
      externalColour: cabinet.externalColour ?? "",
      material: cabinet.material || name(comp.rawMaterialTypeId),
      articleNo: "",
      brand: "",
      category: "",
      unit: "",
      rate: 0,
      remarks: "",
    });
  }
  return out;
}
