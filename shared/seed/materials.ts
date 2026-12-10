import type { MaterialCategoryKey, MaterialItem } from "../models/material";

let seedId = 0;

function item(category: MaterialCategoryKey, name: string, description = ""): MaterialItem {
  seedId += 1;
  return {
    id: `mat-${seedId}`,
    category,
    name,
    description,
    createdAt: new Date(Date.now() - seedId * 86_400_000).toISOString(),
  };
}

export const mockMaterialItems: MaterialItem[] = [
  item("raw-material-description", "18mm BWP Ply with White Suede Laminate", "Exterior grade, moisture resistant, matte finish"),
  item("raw-material-description", "16mm MDF with Textured Laminate", "Standard interior carcass material"),
  item("raw-material-description", "25mm Particle Board Pre-laminated", "Used for base units and shelving"),

  item("handle-type", "Profile Handle — Aluminium"),
  item("handle-type", "D-Handle — Stainless Steel"),
  item("handle-type", "Push-to-Open (Handleless)"),
  item("handle-type", "Knob Handle — Brass Finish"),

  item("hinges-type", "Soft-Close Concealed Hinge"),
  item("hinges-type", "Standard Concealed Hinge"),
  item("hinges-type", "Piano Hinge"),

  item("client-responsibility", "Electrical wiring for under-cabinet lighting"),
  item("client-responsibility", "Plumbing connections for sink unit"),
  item("client-responsibility", "Civil work / wall preparation"),

  item("property-type", "Apartment"),
  item("property-type", "Villa"),
  item("property-type", "Bungalow"),
  item("property-type", "Row House"),
  item("property-type", "Penthouse"),
  item("property-type", "Duplex"),
  item("property-type", "Commercial Office"),

  item("space", "Kitchen"),
  item("space", "Master Room"),
  item("space", "Son Room"),
  item("space", "Daughter Room"),
  item("space", "Kids Room"),

  item("sales-executive", "Chirag Patel"),
  item("sales-executive", "Soham Patel"),
  item("sales-executive", "Vipul Dodiya"),
  item("sales-executive", "Devangee Sailor"),

  item("designer", "Priti Thakur"),
  item("designer", "Henil Patel"),
  item("designer", "Meenal Deshpande"),
  item("designer", "Kavita Rao"),

  item("site-engineer", "Brijesh Mendapara"),
  item("site-engineer", "Vijay Bhaskar"),
  item("site-engineer", "Mihir Patel"),

  item("tandem-drawer-type", "Blum Antaro"),
  item("tandem-drawer-type", "Blum Legrabox"),
  item("tandem-drawer-type", "Ebco Slim"),
  item("tandem-drawer-type", "Grass Nova Pro"),
  item("tandem-drawer-type", "Grass Scala"),

  item("furniture-component", "Shutter"),
  item("furniture-component", "Panel"),
  item("furniture-component", "Back Panel"),
  item("furniture-component", "Shelf"),
  item("furniture-component", "Skirting"),

  item("raw-material-type", "BWP Ply", "Boiling waterproof plywood"),
  item("raw-material-type", "MDF", "Medium density fibreboard"),
  item("raw-material-type", "Particle Board", "Pre-laminated particle board"),
  item("raw-material-type", "Marine Ply", "High moisture resistance"),

  item("internal-colour", "White", "Suede finish laminate interior"),
  item("internal-colour", "Ivory", "Matte finish laminate interior"),
  item("internal-colour", "Grey Oak", "Woodgrain textured interior"),

  item("external-colour", "Matte Charcoal", "High-gloss resistant matte exterior"),
  item("external-colour", "Glossy White", "High-gloss acrylic exterior"),
  item("external-colour", "Walnut Wood Finish", "Textured woodgrain exterior laminate"),

  item("thickness", "16mm"),
  item("thickness", "18mm"),
  item("thickness", "25mm"),

  item("category", "Hinges"),
  item("category", "Tandem Runner"),
  item("category", "Lift Up"),
  item("category", "Kitchen Accessories"),
  item("category", "Handle"),
  item("category", "Kitchen Misc H/W"),
  item("category", "Light"),
  item("category", "Wardrobe Accessories"),
  item("category", "Qudro Runner"),
  item("category", "Accessories"),

  item("brand", "Blum"),
  item("brand", "Ebco"),
  item("brand", "Hettich"),
  item("brand", "Higold"),
  item("brand", "Kessebohmer"),
  item("brand", "Vita"),
  item("brand", "Nimmi"),
  item("brand", "Rehau"),
  item("brand", "Olive"),
  item("brand", "Astronea"),
  item("brand", "The Furn"),

  item("unit", "Set"),
  item("unit", "Pcs"),
  item("unit", "Mtr"),
  item("unit", "Inch"),
  item("unit", "R.ft"),
  item("unit", "Sq.ft"),
  item("unit", "MM"),

  item("level-type", "Primary"),
  item("level-type", "Secondary"),
];
