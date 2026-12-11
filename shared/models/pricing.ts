export type FurniturePriceItem = {
  id: string;
  thicknessId: string;
  rawMaterialTypeId: string;
  internalColourId: string;
  externalColourId: string;
  rate: number;
  variantId: string;
  description?: string;
  brandId?: string;
  deleted?: boolean;
  createdAt: string;
};

export type PurchaseFurniturePriceItem = FurniturePriceItem & { vendorId?: string };

export type HardwarePriceItem = {
  id: string;
  articleNo: string;
  categoryId: string;
  brandId: string;
  unitId: string;
  levelTypeId?: string;
  description: string;
  mrp: number;
  discountPct: number;
  deleted?: boolean;
  createdAt: string;
};

export function rateAfterDiscount(item: Pick<HardwarePriceItem, "mrp" | "discountPct">) {
  return item.mrp * (1 - item.discountPct / 100);
}
