import type { FurnitureLineItem, UnitTypeHardware } from "./unit-type";
import type { StatusKey } from "../status";

export type QuoteCabinet = {
  id: string;
  cabinetTypeId: string;
  label: string;
  components: FurnitureLineItem[];
  externalFinishes: FurnitureLineItem[];
  hardware: UnitTypeHardware[];
  panels: FurnitureLineItem[];
  carcassWidth?: number;
  carcassDepth?: number;
  carcassHeight?: number;
  carcassQty?: number;
  cabinetName?: string;
};

export type QuoteUnit = {
  id: string;
  spaceId: string;
  unitTypeId: string | null;
  width: number;
  depth: number;
  height: number;
  qty: number;
  autoPopulated: boolean;
  collapsed: boolean;
  cabinets: QuoteCabinet[];
  remark: string;
};

export type Quote = {
  id: string;
  quoteNumber: string;
  date: string;
  customerId: string | null;
  architectId: string | null;
  revision: number;
  propertyTypeId: string;
  salesExecutiveId: string;
  designerId: string;
  siteEngineerId: string;
  productTypeId: string;
  status: StatusKey;
  markupMultiplier: number;
  materialDescriptionId: string;
  shutterFinishId: string;
  shutterFinishThicknessId: string;
  shutterFinishRawMaterialId: string;
  shutterFinishInternalColourId: string;
  shutterFinishExternalColourId: string;
  shutterFinishes: ShutterFinish[];
  handleTypeId: string;
  hingesTypeId: string;
  clientResponsibilityId: string;
  tandemDrawerTypeId: string;
  units: QuoteUnit[];
  specialDiscountPct: number;
  installationFreightIncluded: boolean;
  installationFreightCost: number;
  remark: string;
  finishOptions: FinishOption[];
  createdAt: string;
  updatedAt: string;
};

export type ShutterFinish = {
  id: string;
  thicknessId: string;
  rawMaterialId: string;
  internalColourId: string;
  externalColourId: string;
};

export type FinishOption = {
  id: string;
  option: string;
  externalColourId: string;
  tandemDrawerTypeId: string;
  productTypeId?: string;
  price: number;
  remarks?: string;
  priceMode?: "live" | "locked";
};

export function blankQuoteUnit(): QuoteUnit {
  return {
    id: `qu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    spaceId: "",
    unitTypeId: null,
    width: 0,
    depth: 0,
    height: 0,
    qty: 1,
    autoPopulated: false,
    collapsed: false,
    cabinets: [],
    remark: "",
  };
}

export function blankQuote(quoteNumber: string, defaultMarkup: number): Quote {
  const now = new Date().toISOString();
  return {
    id: `q-${Date.now()}`,
    quoteNumber,
    date: now.slice(0, 10),
    customerId: null,
    architectId: null,
    revision: 0,
    propertyTypeId: "",
    salesExecutiveId: "",
    designerId: "",
    siteEngineerId: "",
    productTypeId: "",
    status: "draft",
    markupMultiplier: defaultMarkup,
    materialDescriptionId: "",
    shutterFinishId: "",
    shutterFinishThicknessId: "",
    shutterFinishRawMaterialId: "",
    shutterFinishInternalColourId: "",
    shutterFinishExternalColourId: "",
    shutterFinishes: [],
    handleTypeId: "",
    hingesTypeId: "",
    clientResponsibilityId: "",
    tandemDrawerTypeId: "",
    units: [],
    specialDiscountPct: 0,
    installationFreightIncluded: true,
    installationFreightCost: 0,
    remark: "",
    finishOptions: [],
    createdAt: now,
    updatedAt: now,
  };
}
