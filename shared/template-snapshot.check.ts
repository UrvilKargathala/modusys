import assert from "node:assert";
import { categoryLabel, snapshotCounts, snapshotTables, toSnapshotData } from "./template-snapshot";

assert.deepEqual(toSnapshotData(null).materialItems, []);
assert.deepEqual(toSnapshotData({ materialItems: "bad", unitTypes: [{ id: "u" }] }).materialItems, []);
assert.equal(toSnapshotData({ unitTypes: [{ id: "u" }] }).unitTypes.length, 1);
assert.equal(categoryLabel("raw-material-type"), "Raw Material Type");

const data = toSnapshotData({
  materialItems: [
    { id: "t18", category: "thickness", name: "18 mm" },
    { id: "ply", category: "raw-material-type", name: "Plywood" },
    { id: "white", category: "internal-colour", name: "White" },
    { id: "hettich", category: "brand", name: "Hettich" },
    { id: "nos", category: "unit", name: "Nos" },
    { id: "gone", category: "brand", name: "Old Brand", deleted: true },
  ],
  furniturePrices: [
    { id: "f1", thicknessId: "t18", rawMaterialTypeId: "ply", internalColourId: "white", externalColourId: "missing", rate: 145.5 },
    { id: "f2", thicknessId: "t18", rawMaterialTypeId: "ply", internalColourId: "white", externalColourId: "white", rate: 99, deleted: true },
  ],
  hardwarePrices: [{ id: "h1", articleNo: "A-1", categoryId: "x", brandId: "hettich", unitId: "nos", mrp: 200, discountPct: 25 }],
  unitTypes: [{ id: "u1", name: "Base Unit", shortCode: "BU", components: [1, 2], hardware: [1], cabinetTypeLinks: [] }],
  cabinetTypes: [{ id: "c1", name: "Carcass", shortCode: "CC", active: false, components: [1, 2, 3] }],
  quoteTemplates: [{ id: "singleton", notes: ["First note", ""], terms: [{ text: "Pay on time" }] }],
});

assert.deepEqual(snapshotCounts(data), { materialItems: 5, prices: 2, unitTypes: 1, cabinetTypes: 1 });

const material = snapshotTables(data, "material-spec")[0];
assert.equal(material.rows.length, 5);
assert.deepEqual(material.rows[0], ["Brand", "Hettich", ""]);

const [furniture, hardware, purchase] = snapshotTables(data, "pricing-list");
assert.deepEqual(furniture.rows, [["18 mm", "Plywood", "White", "", "", "", "145.5"]]);
assert.deepEqual(hardware.rows, [["A-1", "", "Hettich", "Nos", "", "200", "25", "150"]]);
assert.deepEqual(purchase.rows, []);

assert.deepEqual(snapshotTables(data, "unit-type")[0].rows, [["Base Unit", "BU", "", "", "Yes", "0", "2", "1"]]);
assert.deepEqual(snapshotTables(data, "cabinet-type")[0].rows, [["Carcass", "CC", "", "No", "3", ""]]);

const template = snapshotTables(data, "template");
assert.deepEqual(template.map((t) => t.label), ["Quote Notes", "Quote Terms", "Quote Payment Terms"]);
assert.deepEqual(template[0].rows, [["First note"]]);
assert.deepEqual(template[1].rows, [["Pay on time"]]);

console.log("template-snapshot.check ok");
