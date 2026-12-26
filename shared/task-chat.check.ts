import assert from "node:assert/strict";
import { taskChatMessages, type ChatFile } from "./task-chat";

const f = (name: string, type: string): ChatFile => ({ name, type, key: `tasks/u/${name}`, sizeBytes: 10 });

assert.deepEqual(taskChatMessages("Measure", [], ["doer"]), []);

const mixed = taskChatMessages("Measure", [f("a.jpg", "image"), f("plan.pdf", "document"), f("b.png", "image"), f("site.mp4", "video"), f("k.dwg", "document")], ["doer", "helper"]);
assert.deepEqual(mixed.map((m) => m.kind), ["image", "pdf"]);
assert.deepEqual(mixed[0].imageNames, ["a.jpg", "b.png"]);
assert.deepEqual(mixed[0].imageKeys, ["tasks/u/a.jpg", "tasks/u/b.png"]);
assert.equal(mixed[0].text, "Measure\nIn Media: site.mp4, k.dwg");
assert.deepEqual(mixed.map((m) => m.mentionedUserIds), [["doer", "helper"], []]);
assert.equal(mixed[1].pdfKey, "tasks/u/plan.pdf");

const noPhotos = taskChatMessages("Measure", [f("plan.PDF", "document")], []);
assert.deepEqual(noPhotos.map((m) => [m.kind, m.text]), [["chat", "Measure"], ["pdf", undefined]]);
assert.deepEqual(noPhotos[0].mentionedUserIds, []);

console.log("task-chat: ok");
