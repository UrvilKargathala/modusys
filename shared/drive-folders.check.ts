import assert from "node:assert/strict";
import { pipelineStages, retiredStages, ticketStages } from "./constants/pipelineStages";
import { TASK_DOC_TYPES } from "./task-docs";
import {
  DRIVE_CUSTOMER_FOLDERS,
  DRIVE_SHARED_FOLDERS,
  DRIVE_STATUS_FOLDERS,
  driveFileName,
  driveFolderPath,
  drivePhotoLabel,
  driveProjectFolderName,
  driveStatusFolder,
  groupByStatusFolder,
  planStatusFolders,
  sameFolderName,
  wantsSubfolders,
} from "./drive-folders";

for (const s of [...pipelineStages, ...retiredStages]) assert.ok(driveStatusFolder(s.key), s.key);
assert.deepEqual(
  ticketStages.map((s) => driveStatusFolder(s.key)),
  ticketStages.map((s, i) => `0${i + 1}. ${s.label}`),
);
assert.deepEqual(DRIVE_STATUS_FOLDERS, ticketStages.map((s) => driveStatusFolder(s.key)));
assert.deepEqual(
  ["website-inquiry", "upcoming-inquiry", "design", "onsite-measurements", "material-requirement-slip", "services"].map(driveStatusFolder),
  ["01. Inquiry", "01. Inquiry", "01. Inquiry", "03. Ongoing", "04. Production", "07. Installation"],
);

const old = ["01. Inquiry", "02. Ongoing", "03. Production", "04. Installation", "05. Completed", "06. Cancelled"].map((name, i) => ({ id: `f${i + 1}`, name }));
assert.deepEqual(planStatusFolders(old), [
  { name: "01. Inquiry", id: "f1", rename: false },
  { name: "02. Quotation", id: null, rename: false },
  { name: "03. Ongoing", id: "f2", rename: true },
  { name: "04. Production", id: "f3", rename: true },
  { name: "05. Manufacturing", id: null, rename: false },
  { name: "06. Ready To Dispatch", id: null, rename: false },
  { name: "07. Installation", id: "f4", rename: true },
  { name: "08. Completed", id: "f5", rename: true },
  { name: "09. Cancelled", id: "f6", rename: true },
]);
const ready = DRIVE_STATUS_FOLDERS.map((name, i) => ({ id: `n${i}`, name }));
assert.ok(planStatusFolders(ready).every((f, i) => f.id === `n${i}` && !f.rename));
assert.deepEqual(planStatusFolders([{ id: "hand", name: "quotation " }, { id: "right", name: "02. Quotation" }])[1], { name: "02. Quotation", id: "right", rename: false });
assert.deepEqual(planStatusFolders([{ id: "hand", name: "quotation " }])[1], { name: "02. Quotation", id: "hand", rename: true });
assert.equal(planStatusFolders([{ id: "x", name: "02. Quotation old" }])[1].id, null);
assert.equal(driveStatusFolder("custom-follow-up"), null);
assert.equal(driveStatusFolder("toString"), null);

assert.equal(driveProjectFolderName({ name: "Urvil Kargathala", srNo: 42, customerCode: "UK" }, "3BHK Residential Interior"), "Urvil Kargathala - 3BHK Residential Interior - 0042-UK");
assert.equal(driveProjectFolderName({ name: " A/B  Shah ", srNo: 7, customerCode: "" }, ""), "A B Shah - 0007");

const person = (id: string, name: string, stage: string) => ({ id, name, srNo: 1, customerCode: "", stage, projectName: "" });
assert.deepEqual(groupByStatusFolder([person("a", "Zed", "quotation"), person("b", "Amit", "upcoming-inquiry"), person("c", "Neha", "cancel-order"), person("d", "Om", "custom-x")]), [
  { folder: "01. Inquiry", customers: [{ id: "b", folderName: "Amit - 0001" }, { id: "d", folderName: "Om - 0001" }] },
  { folder: "02. Quotation", customers: [{ id: "a", folderName: "Zed - 0001" }] },
  { folder: "09. Cancelled", customers: [{ id: "c", folderName: "Neha - 0001" }] },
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

for (const { key } of TASK_DOC_TYPES.filter((d) => d.key !== "architect")) {
  const [top, second] = driveFolderPath(key, "kitchen")!;
  assert.ok(DRIVE_CUSTOMER_FOLDERS[top][second], `${key} must use a folder every customer gets`);
}
assert.deepEqual(DRIVE_CUSTOMER_FOLDERS, {
  [received]: { Measurements: {} },
  [generated]: { Drawings: {}, Selections: {}, "PDF Documents": {}, PI: {}, "Production Documents": {} },
});
assert.deepEqual(DRIVE_SHARED_FOLDERS, {
  "02. Price List & Catalogue": { Materials: {}, Hardware: {}, Catalogues: {} },
  "03. Social Media": {
    "01. Product Type": { Kitchen: {}, Wardrobe: {}, "TV Unit": {} },
    "02. The Furn Brochure & Catalogue": { Brochures: {}, "Product Catalogues": {}, "Marketing Designs": {} },
  },
});
assert.deepEqual(["upcoming-inquiry", "site-completed", "custom-x", "cancel-order"].map(wantsSubfolders), [true, true, true, false]);
assert.equal(sameFolderName("01. received data ", received), true);
assert.equal(sameFolderName("PI", "PDF Documents"), false);

const addedAt = new Date("2026-12-25T19:00:00Z");
const photo = { name: "IMG_1.JPG", type: "image" as const, addedAt };
assert.equal(driveFileName(photo, "Kitchen Site", []), "2026-12-26 Kitchen Site Photo 01.jpg");
assert.equal(driveFileName(photo, "Kitchen Site", ["2026-12-26 Kitchen Site Photo 09.png", "2026-12-25 Kitchen Site Photo 20.jpg"]), "2026-12-26 Kitchen Site Photo 10.jpg");
assert.equal(driveFileName({ name: "v.mov", type: "video", addedAt }, "Kitchen Site", ["2026-12-26 Kitchen Site Photo 01.jpg"]), "2026-12-26 Kitchen Site Video 01.mov");

const dwg = { name: "Kitchen 2D.dwg", type: "document" as const, addedAt };
assert.equal(driveFileName(dwg, "Kitchen Site", []), "Kitchen 2D.dwg");
assert.equal(driveFileName(dwg, "Kitchen Site", ["kitchen 2d.dwg", "Kitchen 2D (2).dwg"]), "Kitchen 2D (3).dwg");

console.log("drive-folders: ok");
