import assert from "node:assert/strict";
import { pipelineStages, retiredStages } from "./constants/pipelineStages";
import { driveFileName, driveFolderPath, drivePhotoLabel, driveProjectFolderName, driveStatusFolder, groupByStatusFolder } from "./drive-folders";

for (const s of [...pipelineStages, ...retiredStages]) assert.ok(driveStatusFolder(s.key), s.key);
assert.deepEqual(
  ["upcoming-inquiry", "quotation", "onsite-marking", "manufacturing", "ready-to-dispatch", "site-completed", "cancel-order"].map(driveStatusFolder),
  ["01. Inquiry", "01. Inquiry", "02. Ongoing", "03. Production", "04. Installation", "05. Completed", "06. Cancelled"],
);
assert.equal(driveStatusFolder("custom-follow-up"), null);
assert.equal(driveStatusFolder("toString"), null);

assert.equal(driveProjectFolderName({ name: "Urvil Kargathala", srNo: 42, customerCode: "UK" }, "3BHK Residential Interior"), "Urvil Kargathala - 3BHK Residential Interior - 0042-UK");
assert.equal(driveProjectFolderName({ name: " A/B  Shah ", srNo: 7, customerCode: "" }, ""), "A B Shah - 0007");

const person = (id: string, name: string, stage: string) => ({ id, name, srNo: 1, customerCode: "", stage, projectName: "" });
assert.deepEqual(groupByStatusFolder([person("a", "Zed", "quotation"), person("b", "Amit", "upcoming-inquiry"), person("c", "Neha", "cancel-order"), person("d", "Om", "custom-x")]), [
  { folder: "01. Inquiry", customers: [{ id: "b", folderName: "Amit - 0001" }, { id: "d", folderName: "Om - 0001" }, { id: "a", folderName: "Zed - 0001" }] },
  { folder: "06. Cancelled", customers: [{ id: "c", folderName: "Neha - 0001" }] },
]);

const received = "01. Received Data";
const generated = "02. Generated Data";
assert.deepEqual(driveFolderPath("measurement", "kitchen"), [received, "Measurements", "Kitchen Measurement"]);
assert.deepEqual(driveFolderPath("architect", null), [received, "Architect Files"]);
assert.deepEqual(driveFolderPath("design", "tv-unit"), [generated, "Drawings", "TV Unit Design"]);
assert.deepEqual(driveFolderPath("selection", null), [generated, "Selections", "Material Selection"]);
assert.deepEqual(driveFolderPath("approval", null), [generated, "PDF Documents", "Customer Approval"]);
assert.deepEqual(driveFolderPath("proforma", null), [generated, "PI", "Proforma Invoice"]);
assert.deepEqual(driveFolderPath("production", "wardrobe"), [generated, "Production Documents", "Wardrobe Production"]);
assert.equal(driveFolderPath("design", null), null);
assert.equal(driveFolderPath(null, null), null);
assert.deepEqual(
  [drivePhotoLabel("measurement", "kitchen"), drivePhotoLabel("architect", null), drivePhotoLabel("selection", null), drivePhotoLabel("design", "other")],
  ["Kitchen Site", "Architect", "Material Selection", "Other Design"],
);

const addedAt = new Date("2026-12-25T19:00:00Z");
const photo = { name: "IMG_1.JPG", type: "image" as const, addedAt };
assert.equal(driveFileName(photo, "Kitchen Site", []), "2026-12-26 Kitchen Site Photo 01.jpg");
assert.equal(driveFileName(photo, "Kitchen Site", ["2026-12-26 Kitchen Site Photo 09.png", "2026-12-25 Kitchen Site Photo 20.jpg"]), "2026-12-26 Kitchen Site Photo 10.jpg");
assert.equal(driveFileName({ name: "v.mov", type: "video", addedAt }, "Kitchen Site", ["2026-12-26 Kitchen Site Photo 01.jpg"]), "2026-12-26 Kitchen Site Video 01.mov");

const dwg = { name: "Kitchen 2D.dwg", type: "document" as const, addedAt };
assert.equal(driveFileName(dwg, "Kitchen Site", []), "Kitchen 2D.dwg");
assert.equal(driveFileName(dwg, "Kitchen Site", ["kitchen 2d.dwg", "Kitchen 2D (2).dwg"]), "Kitchen 2D (3).dwg");

console.log("drive-folders: ok");
