import type { FurniturePriceItem } from "@shared/models/pricing";
import type { Quote, ShutterFinish } from "@shared/models/quote";

const KEYS = ["thicknessId", "rawMaterialId", "internalColourId", "externalColourId"] as const;

export const blankShutterFinish = (): ShutterFinish => ({
  id: `sf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  thicknessId: "",
  rawMaterialId: "",
  internalColourId: "",
  externalColourId: "",
});

export const mainShutterFinish = (quote: Quote): ShutterFinish => ({
  id: "main",
  thicknessId: quote.shutterFinishThicknessId,
  rawMaterialId: quote.shutterFinishRawMaterialId,
  internalColourId: quote.shutterFinishInternalColourId,
  externalColourId: quote.shutterFinishExternalColourId,
});

export const isShutterFinishComplete = (finish: ShutterFinish) => KEYS.every((k) => !!finish[k]);

export const isShutterFinishBlank = (finish: ShutterFinish) => KEYS.every((k) => !finish[k]);

export function variantOfFinish(items: FurniturePriceItem[], finish: ShutterFinish): FurniturePriceItem | undefined {
  if (!isShutterFinishComplete(finish)) return undefined;
  return items.find(
    (i) =>
      !i.deleted &&
      i.thicknessId === finish.thicknessId &&
      i.rawMaterialTypeId === finish.rawMaterialId &&
      i.internalColourId === finish.internalColourId &&
      i.externalColourId === finish.externalColourId
  );
}

export const printedShutterFinishes = (quote: Quote): ShutterFinish[] => (quote.shutterFinishes ?? []).filter((f) => !!f.externalColourId);
