import assert from "node:assert/strict";
import { mergeTimeline } from "./chat-timeline";

const at = (id: string, time: string) => ({ id, createdAt: `2026-12-28T${time}:00.000Z` });
const ids = (messages: ReturnType<typeof at>[], cards: ReturnType<typeof at>[]) => mergeTimeline(messages, cards).map((e) => e.id);

assert.deepEqual(ids([at("m1", "09:00"), at("m2", "11:00")], [at("t2", "12:00"), at("t1", "10:00"), at("t0", "08:00")]), ["t0", "m1", "t1", "m2", "t2"]);
assert.deepEqual(ids([], [at("t1", "10:00")]), ["t1"]);
assert.deepEqual(ids([at("m1", "09:00")], []), ["m1"]);
assert.deepEqual(ids([at("sent", "10:01"), at("pending", "10:00")], []), ["sent", "pending"]);
assert.equal(mergeTimeline([at("m1", "09:00")], [at("t1", "10:00")])[1].card?.id, "t1");

console.log("timeline: ok");
