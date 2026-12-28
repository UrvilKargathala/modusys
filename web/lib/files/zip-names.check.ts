import assert from "node:assert/strict";
import { downloadPercent, downloadUrl, uniqueFileNames, zipFileName } from "./zip-names";

assert.deepEqual(uniqueFileNames(["wall.jpg", "wall.jpg", "WALL.JPG", "plan.dwg"]), ["wall.jpg", "wall (2).jpg", "WALL (3).JPG", "plan.dwg"]);
assert.deepEqual(uniqueFileNames(["a.jpg", "a (2).jpg", "a.jpg"]), ["a.jpg", "a (2).jpg", "a (3).jpg"]);
assert.deepEqual(uniqueFileNames(["../../site/wall.jpg", "", "notes"]), ["site wall.jpg", "file", "notes"]);
assert.deepEqual(uniqueFileNames(["રસોડું.pdf"]), ["રસોડું.pdf"]);

assert.equal(zipFileName("Mehta, Vesu"), "Mehta, Vesu files.zip");
assert.equal(zipFileName("A/B: kitchen?"), "A B kitchen files.zip");
assert.equal(zipFileName("  "), "Modusys files.zip");

assert.equal(downloadUrl("/api/files/media_1"), "/api/files/media_1?download=1");
assert.equal(downloadUrl("/api/files/msg_1?i=2&v=ab12"), "/api/files/msg_1?i=2&v=ab12&download=1");

assert.equal(downloadPercent([{ received: 0, total: 100 }, { received: 0, total: 0 }], false), 0);
assert.equal(downloadPercent([{ received: 50, total: 100 }, { received: 0, total: 0 }], false), 25);
assert.equal(downloadPercent([{ received: 100, total: 100 }, { received: 300, total: 300 }], false), 99);
assert.equal(downloadPercent([{ received: 100, total: 0 }], false), 0);
assert.equal(downloadPercent([{ received: 100, total: 100 }, { received: 0, total: 300 }], true), 25);

console.log("zip-names: ok");
