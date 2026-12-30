import assert from "node:assert/strict";
import { isSavePress } from "./save-shortcut";

const press = (p: Partial<Parameters<typeof isSavePress>[0]>) =>
  isSavePress({ key: "s", code: "KeyS", metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...p });

assert.equal(press({ metaKey: true }), true, "Cmd+S on a Mac");
assert.equal(press({ ctrlKey: true }), true, "Ctrl+S on Windows");
assert.equal(press({ ctrlKey: true, key: "S" }), true, "Ctrl+S with Caps Lock on");
assert.equal(press({ metaKey: true, key: "સ" }), true, "Cmd+S on a Gujarati keyboard");
assert.equal(press({}), false, "typing the letter s");
assert.equal(press({ metaKey: true, shiftKey: true }), false, "Cmd+Shift+S stays with the browser");
assert.equal(press({ ctrlKey: true, altKey: true }), false, "AltGr combinations type characters");
assert.equal(press({ ctrlKey: true, key: "o" }), false, "another letter on the S key");
assert.equal(press({ ctrlKey: true, key: "a", code: "KeyA" }), false, "Ctrl+A");
console.log("save-shortcut checks passed");
