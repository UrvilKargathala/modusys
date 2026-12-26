import assert from "node:assert/strict";
import {
  asksProduct,
  canStartProject,
  cleanFileChoice,
  cleanProjectName,
  fileChoiceLabel,
  fileChoiceProblem,
  sameProjectName,
  suggestDocType,
  TASK_DOC_TYPES,
} from "./task-docs";

assert.equal(TASK_DOC_TYPES.length, 7);
assert.deepEqual(TASK_DOC_TYPES.filter((d) => asksProduct(d.key)).map((d) => d.key), ["measurement", "design", "production"]);
assert.equal(asksProduct("nope"), false);

assert.equal(suggestDocType("a.jpg", "image"), "measurement");
assert.equal(suggestDocType("a.mp4", "video"), "measurement");
assert.equal(suggestDocType("Kitchen 2D.DWG", "document"), "design");
assert.equal(suggestDocType("quote.pdf", "document"), null);

assert.equal(fileChoiceProblem({}), "Pick a file type");
assert.equal(fileChoiceProblem({ docType: "toString" }), "Pick a file type");
assert.equal(fileChoiceProblem({ docType: "design" }), "Pick a product");
assert.equal(fileChoiceProblem({ docType: "design", product: "sofa" }), "Pick a product");
assert.equal(fileChoiceProblem({ docType: "design", product: "tv-unit" }), null);
assert.equal(fileChoiceProblem({ docType: "proforma" }), null);

assert.deepEqual(cleanFileChoice({ docType: "design", product: "kitchen" }), { docType: "design", product: "kitchen" });
assert.deepEqual(cleanFileChoice({ docType: "proforma", product: "kitchen" }), { docType: "proforma", product: null });

assert.equal(cleanProjectName("  3BHK   Residential Interior "), "3BHK Residential Interior");
assert.ok(sameProjectName("3bhk  interior", "3BHK Interior "));

assert.deepEqual(["staff", "no-role", "admin", "super-admin"].map((r) => canStartProject(r, 0)), [true, true, true, true]);
assert.deepEqual(["staff", "no-role", "admin", "super-admin"].map((r) => canStartProject(r, 1)), [false, false, true, true]);

assert.equal(fileChoiceLabel({ docType: "measurement", product: "kitchen", projectName: "3BHK" }), "Measurement · Kitchen · 3BHK");
assert.equal(fileChoiceLabel({ docType: null, product: null, projectName: null }), "");

console.log("task-docs: ok");
