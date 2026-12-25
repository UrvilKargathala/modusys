export type MaterialCategoryGroup = "specification" | "library" | "purchase-library" | "proforma-library";

export type MaterialCategoryKey =
  | "raw-material-description"
  | "handle-type"
  | "hinges-type"
  | "client-responsibility"
  | "product-type"
  | "property-type"
  | "space"
  | "sales-executive"
  | "designer"
  | "site-engineer"
  | "tandem-drawer-type"
  | "furniture-component"
  | "raw-material-type"
  | "internal-colour"
  | "external-colour"
  | "finish-material"
  | "panel-product"
  | "thickness"
  | "category"
  | "unit-category"
  | "brand"
  | "unit"
  | "level-type"
  | "purchase-internal"
  | "purchase-external"
  | "purchase-cabinet-type"
  | "purchase-product-type"
  | "purchase-order-type"
  | "purchase-order-status"
  | "purchase-finish-rule"
  | "proforma-internal"
  | "proforma-external"
  | "proforma-cabinet-type"
  | "proforma-product-type"
  | "proforma-order-type"
  | "proforma-order-status"
  | "proforma-dealer-category"
  | "proforma-dealer-area"
  | "proforma-sales-person"
  | "proforma-transport"
  | "proforma-finish-rule"
  | "city"
  | "state";

export type MaterialCategory = {
  key: MaterialCategoryKey;
  group: MaterialCategoryGroup;
  label: string;
  longDescription?: boolean;
  noDescription?: boolean;
  shortCode?: boolean;
  brandAndCode?: boolean;
  codeAndName?: boolean;
  finishRule?: boolean;
  statusColour?: boolean;
};

export const materialCategories: MaterialCategory[] = [
  { key: "product-type", group: "specification", label: "Product Type", shortCode: true },
  { key: "property-type", group: "specification", label: "Property Type", noDescription: true },
  { key: "space", group: "specification", label: "Space", noDescription: true },
  { key: "raw-material-description", group: "specification", label: "Cabinet Description", longDescription: true },
  { key: "handle-type", group: "specification", label: "Handle Type" },
  { key: "hinges-type", group: "specification", label: "Hinges Type" },
  { key: "client-responsibility", group: "specification", label: "Client Responsibility" },
  { key: "tandem-drawer-type", group: "specification", label: "Tandem Drawer Type", noDescription: true },
  { key: "sales-executive", group: "specification", label: "Sales Executive", noDescription: true },
  { key: "designer", group: "specification", label: "Designer", noDescription: true },
  { key: "site-engineer", group: "specification", label: "Site Engineer", noDescription: true },
  { key: "furniture-component", group: "library", label: "Furniture Component" },
  { key: "raw-material-type", group: "library", label: "Raw Material Type" },
  { key: "internal-colour", group: "library", label: "Internal Colours and Description" },
  { key: "external-colour", group: "library", label: "External Colours and Description" },
  { key: "finish-material", group: "library", label: "Finish Material", noDescription: true },
  { key: "thickness", group: "library", label: "Thickness" },
  { key: "category", group: "library", label: "Category", noDescription: true },
  { key: "unit-category", group: "library", label: "Unit Category", noDescription: true },
  { key: "brand", group: "library", label: "Brand", noDescription: true },
  { key: "unit", group: "library", label: "Unit", noDescription: true },
  { key: "level-type", group: "library", label: "Level Type", noDescription: true },
  { key: "purchase-internal", group: "purchase-library", label: "Colour", brandAndCode: true },
  { key: "purchase-cabinet-type", group: "purchase-library", label: "Cabinet Name", noDescription: true },
  { key: "purchase-product-type", group: "purchase-library", label: "Purchase Product Type", codeAndName: true },
  { key: "purchase-order-type", group: "purchase-library", label: "Purchase Order Type", noDescription: true },
  { key: "purchase-order-status", group: "purchase-library", label: "Purchase Order Status", noDescription: true, statusColour: true },
  { key: "purchase-finish-rule", group: "purchase-library", label: "Finish Rules", noDescription: true, finishRule: true },
  { key: "proforma-internal", group: "proforma-library", label: "Colour", brandAndCode: true },
  { key: "proforma-cabinet-type", group: "proforma-library", label: "Cabinet Name", noDescription: true },
  { key: "proforma-product-type", group: "proforma-library", label: "Proforma Product Type", codeAndName: true },
  { key: "proforma-order-type", group: "proforma-library", label: "Proforma Type", noDescription: true },
  { key: "proforma-order-status", group: "proforma-library", label: "Proforma Status", noDescription: true, statusColour: true },
  { key: "proforma-dealer-category", group: "proforma-library", label: "Dealer Category", noDescription: true },
  { key: "proforma-dealer-area", group: "proforma-library", label: "Dealer Area", noDescription: true },
  { key: "proforma-sales-person", group: "proforma-library", label: "Dealer Sales Person", noDescription: true },
  { key: "proforma-transport", group: "proforma-library", label: "Transport Details", noDescription: true },
  { key: "proforma-finish-rule", group: "proforma-library", label: "Finish Rules", noDescription: true, finishRule: true },
];

export const parseFinishRule = (description: string) => {
  const [where = "", internal = "", external = ""] = description.split("|");
  return { where, internal, external };
};

export function getMaterialCategory(key: MaterialCategoryKey) {
  return materialCategories.find((c) => c.key === key)!;
}

export type MaterialItem = {
  id: string;
  category: MaterialCategoryKey;
  name: string;
  description: string;
  deleted?: boolean;
  createdAt: string;
};

export const statusColourStyle = (hex?: string): { backgroundColor: string; borderColor: string; color: string } | undefined =>
  hex ? { backgroundColor: `${hex}40`, borderColor: hex, color: "#051021" } : undefined;

export const DEFAULT_PO_STATUSES = [
  { name: "Pending", description: "#EF1E1E" },
  { name: "Confirmed", description: "#3538C0" },
  { name: "In Production", description: "#E2B93B" },
  { name: "Delivered", description: "#0E9384" },
];
