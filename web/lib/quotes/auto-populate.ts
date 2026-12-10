import { findFurnitureMatch, isAluminiumProfileRawMaterial, resolveHardwareForUnit, resolveLineItemDimensions, type ShutterFinishOverrides } from "@/lib/quotes/quote-pricing";
import type { QuoteCabinet } from "@shared/models/quote";
import type { FurnitureLineItem, UnitType, UnitTypeHardware } from "@shared/models/unit-type";
import { rateAfterDiscount, type FurniturePriceItem, type HardwarePriceItem } from "@shared/models/pricing";

export function cloneLineItem(item: FurnitureLineItem): FurnitureLineItem {
  return { ...item, id: `qli-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
}
export function cloneHardware(item: UnitTypeHardware, hardwareItems: HardwarePriceItem[]): UnitTypeHardware {
  const clone = { ...item, id: `qhw-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  const matched = hardwareItems.find((h) => h.id === item.hardwareItemId);
  if (matched) {
    if (!clone.articleNo) clone.articleNo = matched.articleNo;
    if (!clone.brandId) clone.brandId = matched.brandId;
    if (!clone.description) clone.description = matched.description;
    if (!clone.levelTypeId) clone.levelTypeId = matched.levelTypeId;
  }
  return clone;
}

export function buildCabinetsFromUnitType(
  unitType: UnitType,
  cabinetTypeName: (id: string) => string,
  unitDims: { width: number; depth: number; height: number; qty: number },
  hardwareItems: HardwarePriceItem[],
  furnitureItems: FurniturePriceItem[]
): QuoteCabinet[] {
  const resolve = (item: FurnitureLineItem) => {
    const resolved = resolveLineItemDimensions(cloneLineItem(item), unitDims);
    if (resolved.rateOverride === undefined) {
      const match = findFurnitureMatch(item, furnitureItems);
      if (match) resolved.rateOverride = match.rate;
    }
    return resolved;
  };
  const resolveHw = (item: UnitTypeHardware) => {
    const resolved = resolveHardwareForUnit(cloneHardware(item, hardwareItems), unitDims);
    if (resolved.rateOverride === undefined) {
      const match = hardwareItems.find((h) => h.id === item.hardwareItemId);
      if (match) resolved.rateOverride = rateAfterDiscount(match);
    }
    return resolved;
  };
  if (unitType.cabinetTypeLinks.length === 0) {
    return [{
      id: `qc-${Date.now()}-0-${Math.random().toString(36).slice(2, 8)}`,
      cabinetTypeId: "",
      label: "",
      components: unitType.components.map(resolve),
      externalFinishes: unitType.externalFinishes.map(resolve),
      hardware: unitType.hardware.map(resolveHw),
      panels: unitType.otherPanels.map(resolve),
    }];
  }
  return unitType.cabinetTypeLinks.map((link, index) => ({
    id: `qc-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    cabinetTypeId: link.cabinetTypeId,
    label: cabinetTypeName(link.cabinetTypeId),
    components: unitType.components.filter((c) => c.sourceLinkId === link.id).map(resolve),
    externalFinishes: index === 0 ? unitType.externalFinishes.map(resolve) : [],
    hardware: index === 0 ? unitType.hardware.map(resolveHw) : [],
    panels: index === 0 ? unitType.otherPanels.map(resolve) : [],
  }));
}

export type AutoPopulateContext = {
  cabinetTypeName: (id: string) => string;
  hardwareItems: HardwarePriceItem[];
  furnitureItems: FurniturePriceItem[];
  shutterFinishId: string;
  shutterFinishOverrides?: ShutterFinishOverrides;
};

export function autoPopulateCabinets(
  unitType: UnitType,
  unitDims: { width: number; depth: number; height: number; qty: number },
  ctx: AutoPopulateContext
): QuoteCabinet[] {
  const { shutterFinishId, shutterFinishOverrides: o, furnitureItems } = ctx;
  const cabinets = buildCabinetsFromUnitType(unitType, ctx.cabinetTypeName, unitDims, ctx.hardwareItems, furnitureItems);
  const hasOverrides = shutterFinishId || (o && Object.values(o).some(Boolean));
  if (!hasOverrides) return cabinets;
  const withListRate = (f: FurnitureLineItem) => ({ ...f, rateOverride: findFurnitureMatch(f, furnitureItems)?.rate });
  return cabinets.map((c) => ({
    ...c,
    externalFinishes: c.externalFinishes.map((f) =>
      isAluminiumProfileRawMaterial(f.rawMaterialTypeId)
        ? f
        : withListRate({
            ...f,
            ...(o?.shutterFinishThicknessId && { thicknessId: o.shutterFinishThicknessId }),
            ...(o?.shutterFinishRawMaterialId && { rawMaterialTypeId: o.shutterFinishRawMaterialId }),
            ...(o?.shutterFinishInternalColourId && { internalColourId: o.shutterFinishInternalColourId }),
            ...((o?.shutterFinishExternalColourId || shutterFinishId) && {
              externalColourId: o?.shutterFinishExternalColourId || shutterFinishId,
            }),
          })
    ),
  }));
}
