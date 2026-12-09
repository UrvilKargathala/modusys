import { mockMaterialItems, type MaterialCategoryKey } from "./material-spec";
import { mockCabinetTypes } from "./cabinet-type";
import { mockHardwarePriceItems } from "./pricing-list";

function findMaterialId(category: MaterialCategoryKey, name: string): string {
  const found = mockMaterialItems.find((m) => m.category === category && m.name === name);
  if (!found) throw new Error(`Seed error: no ${category} named "${name}" in Material Library`);
  return found.id;
}

function findCabinetTypeId(shortCode: string): string {
  const found = mockCabinetTypes.find((c) => c.shortCode === shortCode);
  if (!found) throw new Error(`Seed error: no Cabinet Type with short code "${shortCode}"`);
  return found.id;
}

function findHardwareItemId(articleNo: string): string {
  const found = mockHardwarePriceItems.find((h) => h.articleNo === articleNo);
  if (!found) throw new Error(`Seed error: no Hardware Price List item "${articleNo}"`);
  return found.id;
}

export type FurnitureLineItem = {
  id: string;
  componentTypeId?: string;
  sourceLinkId?: string;
  isExtra?: boolean;
  isCustomized?: boolean;
  widthFormula: string;
  heightFormula: string;
  widthNote?: string;
  heightNote?: string;
  thicknessId: string;
  rawMaterialTypeId: string;
  internalColourId: string;
  externalColourId: string;
  levelTypeId?: string;
  qty: number;
  rateOverride?: number;
};

export type UnitTypeCabinetTypeLink = {
  id: string;
  cabinetTypeId: string;
};

export type UnitTypeHardware = {
  id: string;
  categoryId: string;
  hardwareItemId: string;
  qtyFormula: string;
  qtyNote?: string;
  articleNo?: string;
  brandId?: string;
  description?: string;
  levelTypeId?: string;
  rateOverride?: number;
};

export type UnitType = {
  id: string;
  name: string;
  shortCode: string;
  active: boolean;
  brandId: string;
  description: string;
  cabinetTypeLinks: UnitTypeCabinetTypeLink[];
  components: FurnitureLineItem[];
  externalFinishes: FurnitureLineItem[];
  otherPanels: FurnitureLineItem[];
  hardware: UnitTypeHardware[];
  countComponents?: boolean;
  deleted?: boolean;
  createdAt: string;
};

let lineSeedId = 0;
function lineItem(input: Omit<FurnitureLineItem, "id">): FurnitureLineItem {
  lineSeedId += 1;
  return { ...input, id: `utc-${lineSeedId}` };
}

let hardwareSeedId = 0;
function hardwareLine(input: Omit<UnitTypeHardware, "id">): UnitTypeHardware {
  hardwareSeedId += 1;
  return { ...input, id: `uth-${hardwareSeedId}` };
}

let unitTypeSeedId = 0;
function unitType(input: Omit<UnitType, "id" | "createdAt">): UnitType {
  unitTypeSeedId += 1;
  return { ...input, id: `ut-${unitTypeSeedId}`, createdAt: new Date(Date.now() - unitTypeSeedId * 86_400_000).toISOString() };
}

export const mockUnitTypes: UnitType[] = [
  unitType({
    name: "Base Unit With 3 Tandem Drawers",
    shortCode: "BU3TBL-CLPT",
    active: true,
    brandId: findMaterialId("brand", "The Furn"),
    description: "",
    cabinetTypeLinks: [{ id: "utl-1", cabinetTypeId: findCabinetTypeId("BC") }],
    components: [
      lineItem({
        componentTypeId: findMaterialId("furniture-component", "Panel"),
        sourceLinkId: "utl-1",
        widthFormula: "W-36",
        heightFormula: "H-40",
        thicknessId: findMaterialId("thickness", "18mm"),
        rawMaterialTypeId: findMaterialId("raw-material-type", "BWP Ply"),
        internalColourId: findMaterialId("internal-colour", "White"),
        externalColourId: findMaterialId("external-colour", "Matte Charcoal"),
        qty: 2,
      }),
    ],
    externalFinishes: [
      lineItem({
        widthFormula: "W-4",
        heightFormula: "H-4",
        thicknessId: findMaterialId("thickness", "18mm"),
        rawMaterialTypeId: findMaterialId("raw-material-type", "BWP Ply"),
        internalColourId: findMaterialId("internal-colour", "Ivory"),
        externalColourId: findMaterialId("external-colour", "Glossy White"),
        qty: 1,
      }),
    ],
    otherPanels: [],
    hardware: [
      hardwareLine({
        categoryId: findMaterialId("category", "Tandem Runner"),
        hardwareItemId: findHardwareItemId("HTC-TR-450"),
        qtyFormula: "3",
      }),
      hardwareLine({
        categoryId: findMaterialId("category", "Hinges"),
        hardwareItemId: findHardwareItemId("BLM-CLIP-110"),
        qtyFormula: "H/450",
      }),
    ],
  }),
];
