export type CabinetComponent = {
  id: string;
  componentTypeId: string;
  widthFormula: string;
  heightFormula: string;
  thicknessId: string;
  rawMaterialTypeId: string;
  internalColourId: string;
  externalColourId: string;
  qty: number;
  remarks?: string;
};

export type CabinetType = {
  id: string;
  name: string;
  shortCode: string;
  active: boolean;
  brandId: string;
  description: string;
  shortDescription?: string;
  components: CabinetComponent[];
  deleted?: boolean;
  createdAt: string;
};
