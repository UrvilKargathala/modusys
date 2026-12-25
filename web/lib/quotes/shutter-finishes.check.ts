import assert from "node:assert/strict";
import { blankQuote, type Quote, type ShutterFinish } from "@shared/models/quote";
import type { FurniturePriceItem } from "@shared/models/pricing";
import { blankShutterFinish, isShutterFinishBlank, mainShutterFinish, printedShutterFinishes, variantOfFinish } from "@/lib/quotes/shutter-finishes";
import { quoteChanges } from "@/lib/quotes/quote-changes";

const price = (id: string, patch: Partial<FurniturePriceItem> = {}) =>
  ({ id, variantId: id, thicknessId: "t", rawMaterialTypeId: "r", internalColourId: "i", externalColourId: "e", description: "", deleted: false, ...patch }) as FurniturePriceItem;
const finish = (id: string, patch: Partial<ShutterFinish> = {}): ShutterFinish => ({ id, thicknessId: "t", rawMaterialId: "r", internalColourId: "i", externalColourId: "e", ...patch });

const items = [price("deleted", { deleted: true }), price("v1"), price("v2", { externalColourId: "e2" })];
assert.equal(variantOfFinish(items, finish("a"))?.id, "v1");
assert.equal(variantOfFinish(items, finish("a", { externalColourId: "e2" }))?.id, "v2");
assert.equal(variantOfFinish(items, finish("a", { externalColourId: "e3" })), undefined);
assert.equal(variantOfFinish([price("blank", { thicknessId: "" })], finish("a", { thicknessId: "" })), undefined);

assert.ok(isShutterFinishBlank(blankShutterFinish()));
assert.notEqual(blankShutterFinish().id, blankShutterFinish().id);

const quote: Quote = { ...blankQuote("Q-1", 1), shutterFinishThicknessId: "t", shutterFinishRawMaterialId: "r", shutterFinishInternalColourId: "i", shutterFinishExternalColourId: "e" };
assert.equal(variantOfFinish(items, mainShutterFinish(quote))?.id, "v1");

const withExtras: Quote = { ...quote, shutterFinishes: [blankShutterFinish(), finish("x"), finish("y", { externalColourId: "e2" })] };
assert.deepEqual(printedShutterFinishes(withExtras).map((f) => f.id), ["x", "y"]);
assert.deepEqual(printedShutterFinishes({ ...quote, shutterFinishes: undefined } as unknown as Quote), []);

const names: Record<string, string> = { t: "18mm", r: "BWP Ply", i: "Laminate", e: "Suede", e2: "Acrylic" };
const changes = (a: Quote, b: Quote) => quoteChanges(a, b, (id) => names[id] ?? "", () => 0);
const one = { ...quote, shutterFinishes: [finish("x")] };
const old = { ...quote, shutterFinishes: undefined } as unknown as Quote;
assert.deepEqual(changes(old, quote), []);
assert.deepEqual(changes(old, one), ["Shutter Finish 2 added: 18mm · BWP Ply · Laminate · Suede"]);
assert.deepEqual(changes(one, { ...quote, shutterFinishes: [finish("x", { externalColourId: "e2" })] }), [
  "Shutter Finish 2: 18mm · BWP Ply · Laminate · Suede → 18mm · BWP Ply · Laminate · Acrylic",
]);
assert.deepEqual(changes(one, quote), ["Shutter Finish 2 removed: 18mm · BWP Ply · Laminate · Suede"]);

const swapped = { ...quote, shutterFinishes: [finish("x", { externalColourId: "e2" })] };
assert.equal(quoteChanges(one, swapped, () => "", () => 0).length, 1);

console.log("shutter finishes ok");
