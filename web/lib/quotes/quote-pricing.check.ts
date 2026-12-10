import assert from "node:assert/strict";
import { hardwareQtyHint, resolveHardwareForUnit, unitQtyFactor } from "@/lib/quotes/quote-pricing";
import type { UnitTypeHardware } from "@shared/models/unit-type";

const unit = { width: 900, depth: 600, height: 750, qty: 1 };
const hw = (qtyFormula: string, extra: Partial<UnitTypeHardware> = {}): UnitTypeHardware => ({ id: "h", categoryId: "", hardwareItemId: "hi-1", qtyFormula, ...extra });

const resolved = resolveHardwareForUnit(hw("H/450"), unit);
assert.equal(resolved.qtyFormula, "2");
assert.equal(resolved.qtyNote, "H/450");
assert.equal(hardwareQtyHint(resolved, unit), "H/450 = 750/450 = 2");
const twice = resolveHardwareForUnit(hw("H/450"), { ...unit, qty: 2 });
assert.equal(hardwareQtyHint(twice, { ...unit, qty: 2 }), "H/450 = 750/450 = 1.67 × 2 = 3");
assert.equal(resolveHardwareForUnit(hw("4"), unit).qtyNote, undefined);
assert.equal(hardwareQtyHint({ ...resolved, qtyFormula: "5" }, unit), undefined);
assert.equal(hardwareQtyHint(hw("2"), unit, [hw("H/450")]), "H/450 = 750/450 = 2");

assert.equal(unitQtyFactor({ qty: 3, autoPopulated: true }), 1);
assert.equal(unitQtyFactor({ qty: 3, autoPopulated: false }), 3);
assert.equal(unitQtyFactor({ qty: 0 }), 1);

console.log("quote pricing ok");
