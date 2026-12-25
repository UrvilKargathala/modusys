import assert from "node:assert/strict";
import { uniqueFileNames, zipFileName } from "./zip-names";

assert.deepEqual(uniqueFileNames(["wall.jpg", "wall.jpg", "WALL.JPG", "plan.dwg"]), ["wall.jpg", "wall (2).jpg", "WALL (3).JPG", "plan.dwg"]);
assert.deepEqual(uniqueFileNames(["a.jpg", "a (2).jpg", "a.jpg"]), ["a.jpg", "a (2).jpg", "a (3).jpg"]);
assert.deepEqual(uniqueFileNames(["../../site/wall.jpg", "", "notes"]), ["site wall.jpg", "file", "notes"]);
assert.deepEqual(uniqueFileNames(["રસોડું.pdf"]), ["રસોડું.pdf"]);

assert.equal(zipFileName("Mehta, Vesu"), "Mehta, Vesu files.zip");
assert.equal(zipFileName("A/B: kitchen?"), "A B kitchen files.zip");
assert.equal(zipFileName("  "), "Modusys files.zip");

console.log("zip-names: ok");
