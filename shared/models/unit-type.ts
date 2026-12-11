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
  categoryId?: string;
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
