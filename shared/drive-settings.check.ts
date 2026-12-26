import assert from "node:assert/strict";
import { DRIVE_CHOSEN_MAX, DRIVE_OFF, driveOnFor, driveSettingsProblem, sameDriveSettings, toDriveSettings } from "./drive-settings";

assert.deepEqual(toDriveSettings(null), DRIVE_OFF);
assert.deepEqual(toDriveSettings({ mode: "nonsense", customerIds: ["a"] }), DRIVE_OFF);
assert.deepEqual(toDriveSettings({ mode: "chosen", customerIds: ["a", "a", "b"] }), { mode: "chosen", customerIds: ["a", "b"] });

assert.equal(driveOnFor({ mode: "off", customerIds: ["a"] }, "a"), false);
assert.equal(driveOnFor({ mode: "chosen", customerIds: ["a"] }, "a"), true);
assert.equal(driveOnFor({ mode: "chosen", customerIds: ["a"] }, "b"), false);
assert.equal(driveOnFor({ mode: "everyone", customerIds: [] }, "b"), true);

assert.equal(driveSettingsProblem(DRIVE_OFF), null);
assert.equal(driveSettingsProblem({ mode: "everyone", customerIds: [] }), null);
assert.equal(driveSettingsProblem({ mode: "chosen", customerIds: [] }), "Pick at least one customer");
assert.ok(driveSettingsProblem({ mode: "chosen", customerIds: Array.from({ length: DRIVE_CHOSEN_MAX + 1 }, (_, i) => String(i)) }));

assert.equal(sameDriveSettings({ mode: "chosen", customerIds: ["a", "b"] }, { mode: "chosen", customerIds: ["b", "a"] }), true);
assert.equal(sameDriveSettings({ mode: "chosen", customerIds: ["a"] }, { mode: "chosen", customerIds: ["b"] }), false);
assert.equal(sameDriveSettings(DRIVE_OFF, { mode: "everyone", customerIds: [] }), false);

console.log("drive-settings: ok");
