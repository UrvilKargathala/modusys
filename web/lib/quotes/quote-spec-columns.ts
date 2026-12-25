import type { FurniturePriceItem } from "@shared/models/pricing";
import type { Quote, ShutterFinish } from "@shared/models/quote";
import { mainShutterFinish, variantOfFinish } from "@/lib/quotes/shutter-finishes";

type Lookups = { nameOf: (id: string) => string; prices: FurniturePriceItem[] };
type SpecColumn = { key: string; head: string; values: (q: Quote, l: Lookups) => string[] };

const finishes = (q: Quote): ShutterFinish[] => [mainShutterFinish(q), ...(q.shutterFinishes ?? [])];
const named = (pick: (q: Quote) => string) => (q: Quote, l: Lookups) => [l.nameOf(pick(q))];
const perFinish = (pick: (f: ShutterFinish, l: Lookups) => string) => (q: Quote, l: Lookups) => finishes(q).map((f) => pick(f, l));

export const QUOTE_SPEC_COLUMNS: SpecColumn[] = [
  { key: "cabinetDescription", head: "Cabinet Description", values: named((q) => q.materialDescriptionId) },
  { key: "variantId", head: "Variant ID", values: perFinish((f, l) => variantOfFinish(l.prices, f)?.variantId ?? "") },
  { key: "thickness", head: "Shutter Thickness", values: perFinish((f, l) => l.nameOf(f.thicknessId)) },
  { key: "rawMaterial", head: "Shutter Raw Material", values: perFinish((f, l) => l.nameOf(f.rawMaterialId)) },
  { key: "internalColour", head: "Internal Colour", values: perFinish((f, l) => l.nameOf(f.internalColourId)) },
  { key: "externalColour", head: "External Colour", values: perFinish((f, l) => l.nameOf(f.externalColourId)) },
  { key: "finishDescription", head: "Shutter Description", values: perFinish((f, l) => variantOfFinish(l.prices, f)?.description ?? "") },
  { key: "handle", head: "Handle", values: named((q) => q.handleTypeId) },
  { key: "hinges", head: "Hinges", values: named((q) => q.hingesTypeId) },
  { key: "tandemDrawer", head: "Tandem Drawer Type", values: named((q) => q.tandemDrawerTypeId) },
  { key: "propertyType", head: "Property Type", values: named((q) => q.propertyTypeId) },
  { key: "space", head: "Space", values: (q, l) => [[...new Set(q.units.map((u) => l.nameOf(u.spaceId)).filter(Boolean))].join(", ")] },
  { key: "salesExecutive", head: "Sales Executive", values: named((q) => q.salesExecutiveId) },
  { key: "designer", head: "Designer", values: named((q) => q.designerId) },
  { key: "siteEngineer", head: "Site Engineer", values: named((q) => q.siteEngineerId) },
];

export function quoteSpecValues(key: string, quote: Quote, lookups: Lookups): string[] {
  const values = QUOTE_SPEC_COLUMNS.find((c) => c.key === key)?.values(quote, lookups).map((v) => v.trim()) ?? [];
  return values.some(Boolean) ? values.map((v) => v || "—") : [];
}
