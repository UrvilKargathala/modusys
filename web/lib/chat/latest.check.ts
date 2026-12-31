import assert from "node:assert/strict";
import { latestRows, newRows } from "./latest";
import type { TeamItem } from "./team-chat";

const message = (id: string, at: string, over: object = {}) =>
  ({ type: "message", id, kind: "chat", senderId: "a", createdAt: `2026-12-29T09:00:${at}Z`, customerId: "c1", customerName: "Mehta", replyTo: null, canDelete: false, tasks: [], ...over }) as unknown as TeamItem;

const items = [
  { type: "service", id: "s1", work: "Hinge change", createdById: "b", createdAt: "2026-12-29T08:00:00.000Z", customerId: null, customerName: "Shah", files: [] } as unknown as TeamItem,
  message("m1", "00.000", { kind: "image", text: "Check this", imageUrls: ["1", "2"] }),
  message("m2", "00.001", { kind: "pdf", pdfUrl: "x", pdfName: "Plan.pdf" }),
  message("m3", "00.002", { text: "Other person", senderId: "b" }),
  message("m4", "05.000", { kind: "pdf", pdfUrl: "x", pdfName: "Plan.pdf" }),
  message("m5", "09.000", { kind: "image", imageUrls: ["1"], customerId: null, customerName: "" }),
];

assert.deepEqual(latestRows(items, 9).map((r) => [r.id, r.text, r.files]), [
  ["m5", "Photo", 1],
  ["m4", "Plan.pdf", 1],
  ["m3", "Other person", 0],
  ["m1", "Check this", 3],
  ["s1", "Service: Hinge change", 0],
]);
assert.deepEqual(latestRows(items, 2).map((r) => r.id), ["m5", "m4"]);
assert.deepEqual(latestRows([], 5), []);

const ids = (userId: string, lastReadAt: string | null, limit = 3) => newRows(items, userId, lastReadAt, limit).map((r) => r.id);
assert.deepEqual(ids("me", "2026-12-29T09:00:04.000Z"), ["m5", "m4"]);
assert.deepEqual(ids("a", "2026-12-29T07:00:00.000Z"), ["m3", "s1"]);
assert.deepEqual(ids("me", null, 9), ["m5", "m4", "m3", "m1"]);
assert.deepEqual(ids("me", "2026-12-29T07:00:00.000Z", 2), ["m5", "m4"]);
assert.deepEqual(ids("me", "2026-12-29T09:00:09.000Z"), []);

console.log("latest: ok");
