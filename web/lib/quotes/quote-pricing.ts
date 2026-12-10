import type { QuoteUnit } from "@shared/models/quote";
import { materialSpecStore } from "@/lib/store/material-spec-store";

export function isAluminiumProfileRawMaterial(rawMaterialTypeId?: string): boolean {
  if (!rawMaterialTypeId) return false;
  const item = materialSpecStore.getSnapshot().find((i) => i.id === rawMaterialTypeId);
  return item?.name.trim().toLowerCase() === "aluminium profile";
}

export * from "@shared/quote-pricing";

export type ShutterFinishOverrides = {
  shutterFinishId?: string;
  shutterFinishThicknessId?: string;
  shutterFinishRawMaterialId?: string;
  shutterFinishInternalColourId?: string;
  shutterFinishExternalColourId?: string;
};

export function applyShutterFinishToUnits(units: QuoteUnit[], overrides: ShutterFinishOverrides): QuoteUnit[] {
  return units.map((unit) => ({
    ...unit,
    cabinets: unit.cabinets.map((cabinet) => ({
      ...cabinet,
      externalFinishes: cabinet.externalFinishes.map((item) =>
        isAluminiumProfileRawMaterial(item.rawMaterialTypeId)
          ? item
          : {
              ...item,
              ...(overrides.shutterFinishThicknessId && { thicknessId: overrides.shutterFinishThicknessId }),
              ...(overrides.shutterFinishRawMaterialId && { rawMaterialTypeId: overrides.shutterFinishRawMaterialId }),
              ...(overrides.shutterFinishInternalColourId && { internalColourId: overrides.shutterFinishInternalColourId }),
              ...((overrides.shutterFinishExternalColourId || overrides.shutterFinishId) && {
                externalColourId: overrides.shutterFinishExternalColourId || overrides.shutterFinishId,
              }),
            }
      ),
    })),
  }));
}
