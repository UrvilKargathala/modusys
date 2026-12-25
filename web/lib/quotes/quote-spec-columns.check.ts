import assert from "node:assert/strict";
import type { FurniturePriceItem } from "@shared/models/pricing";
import { blankQuote, blankQuoteUnit } from "@shared/models/quote";
import { QUOTE_SPEC_COLUMNS, quoteSpecValues } from "@/lib/quotes/quote-spec-columns";

const names: Record<string, string> = { t6: "06mm", ply: "BWP Ply", white: "White", suede: "Suede", oak: "Oak", gola: "Gola ", kitchen: "Kitchen", bed: "Bedroom", u1: "Riya" };
const prices = [{ id: "p1", variantId: "06MM-SLB", description: "Suede both sides", thicknessId: "t6", rawMaterialTypeId: "ply", internalColourId: "white", externalColourId: "suede" }] as FurniturePriceItem[];
const lookups = { nameOf: (id: string) => names[id] ?? "", prices };
const unit = (spaceId: string) => ({ ...blankQuoteUnit(), spaceId });

const quote = {
  ...blankQuote("QT-251226-01", 1),
  shutterFinishThicknessId: "t6", shutterFinishRawMaterialId: "ply", shutterFinishInternalColourId: "white", shutterFinishExternalColourId: "suede",
  shutterFinishes: [{ id: "x", thicknessId: "", rawMaterialId: "", internalColourId: "", externalColourId: "oak" }],
  handleTypeId: "gola", salesExecutiveId: "u1",
  units: [unit("kitchen"), unit("bed"), unit("kitchen"), unit("")],
};
const value = (key: string) => quoteSpecValues(key, quote, lookups);

assert.deepEqual(value("variantId"), ["06MM-SLB", "—"]);
assert.deepEqual(value("externalColour"), ["Suede", "Oak"]);
assert.deepEqual(value("finishDescription"), ["Suede both sides", "—"]);
assert.deepEqual(value("handle"), ["Gola"]);
assert.deepEqual(value("salesExecutive"), ["Riya"]);
assert.deepEqual(value("space"), ["Kitchen, Bedroom"]);
assert.deepEqual(value("hinges"), []);
assert.deepEqual(value("unknown"), []);
assert.equal(new Set(QUOTE_SPEC_COLUMNS.map((c) => c.key)).size, QUOTE_SPEC_COLUMNS.length);

for (const c of QUOTE_SPEC_COLUMNS) assert.deepEqual(quoteSpecValues(c.key, blankQuote("QT-251226-02", 1), lookups), [], c.key);

console.log("quote-spec-columns: all checks passed");
