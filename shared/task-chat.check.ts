import assert from "node:assert/strict";
import { taskChatMessages, type ChatFile } from "./task-chat";

const f = (name: string, type: string): ChatFile => ({ name, type, key: `tasks/u/${name}`, sizeBytes: 10 });

assert.deepEqual(taskChatMessages("Measure", [], ["doer"]), []);

const mixed = taskChatMessages("Measure", [f("a.jpg", "image"), f("plan.pdf", "document"), f("b.png", "image"), f("site.mp4", "video"), f("k.dwg", "document")], ["doer", "helper"]);
assert.deepEqual(mixed.map((m) => m.kind), ["image", "pdf", "pdf", "pdf"]);
assert.deepEqual(mixed[0].imageNames, ["a.jpg", "b.png"]);
assert.deepEqual(mixed[0].imageKeys, ["tasks/u/a.jpg", "tasks/u/b.png"]);
assert.equal(mixed[0].text, "Measure");
assert.deepEqual(mixed.map((m) => m.mentionedUserIds), [["doer", "helper"], [], [], []]);
assert.deepEqual(mixed.slice(1).map((m) => [m.pdfKey, m.pdfName, m.pdfSize]), [
  ["tasks/u/plan.pdf", "plan.pdf", 10],
  ["tasks/u/site.mp4", "site.mp4", 10],
  ["tasks/u/k.dwg", "k.dwg", 10],
]);

const noPhotos = taskChatMessages("Measure", [f("plan.PDF", "document")], []);
assert.deepEqual(noPhotos.map((m) => [m.kind, m.text]), [["chat", "Measure"], ["pdf", undefined]]);
assert.deepEqual(noPhotos[0].mentionedUserIds, []);

console.log("task-chat: ok");
