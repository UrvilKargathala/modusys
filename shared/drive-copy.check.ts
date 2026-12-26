import assert from "node:assert/strict";
import { canRetryDrive, driveCopyLabel, driveCopyMoving, driveFolderLabel, driveRetryMinutes, type DriveCopy } from "./drive-copy";

const waits: number[] = [];
for (let tries = 1; ; tries++) {
  const wait = driveRetryMinutes(tries);
  if (wait === null) break;
  waits.push(wait);
}
assert.equal(waits[0], 1);
assert.ok(waits.every((w, i) => i === 0 || w >= waits[i - 1]));
const hours = waits.reduce((a, b) => a + b, 0) / 60;
assert.ok(hours > 20 && hours < 28, String(hours));

const all: DriveCopy[] = [
  { status: "waiting", problem: "" },
  { status: "running", problem: "" },
  { status: "waiting", problem: "x" },
  { status: "failed", problem: "x" },
  { status: "done", problem: "" },
  { status: "paused", problem: "x" },
];
assert.deepEqual(all.map(canRetryDrive), [false, false, true, true, false, false]);
assert.deepEqual(all.map(driveCopyMoving), [true, true, false, false, false, false]);
assert.deepEqual(all.map(driveCopyLabel), ["Waiting for Drive", "Copying to Drive", "Waiting for Drive, will try again", "Not in Drive", "In Drive", "Not in Drive yet, Drive is off for this customer"]);
assert.deepEqual(all.map(driveFolderLabel), ["Updating the Drive folder", "Updating the Drive folder", "Drive folder not updated yet, will try again", "Drive folder not updated", "Drive folder up to date", "Drive folder not updated, Drive is off for this customer"]);

console.log("drive-copy: ok");
