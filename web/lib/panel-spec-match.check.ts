import assert from "node:assert/strict";
import { findPanelSpec } from "./panel-spec-match";

const spec = (id: string, brand: string, length: number, height: number, product = "Antaro Tandem") => ({ id, brand, product, length, height });
const specs = [
  spec("blum550", "Blum", 550, 100),
  spec("blum500", "Blum", 500, 100),
  spec("blumNoSize", "Blum", 0, 0),
  spec("noBrand", "", 0, 0),
  spec("movento", "", 0, 0, "Movento"),
];
const find = (brand: string, l: number, h: number, product = "Antaro Tandem") => findPanelSpec(specs, brand, product, l, h)?.id;

assert.equal(find("Blum", 550, 100), "blum550");
assert.equal(find("", 550, 100), "blum550");
assert.equal(find("Blum", 450, 100), "blumNoSize");
assert.equal(find("", 450, 100), "noBrand");
assert.equal(find("Hettich", 450, 100), "noBrand");
assert.equal(find("Hettich", 550, 100), "noBrand");
assert.equal(find("", 0, 0, "Movento"), "movento");
assert.equal(find("Blum", 0, 0, "Unknown"), undefined);
assert.equal(findPanelSpec([spec("blum550", "Blum", 550, 100)], "Blum", "Antaro Tandem", 450, 100), undefined);
console.log("panel spec match ok");
