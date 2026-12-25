import assert from "node:assert/strict";
import { canRemoveTaskFile, canSeeTask, canToggleTask } from "./task-rules";

const giver = { id: "giver", role: "staff" };
const doer = { id: "doer", role: "staff" };
const other = { id: "other", role: "admin" };
const boss = { id: "boss", role: "super-admin" };
const task = { assigneeId: "doer", createdById: "giver" };

assert.deepEqual([giver, doer, other, boss].map((u) => canSeeTask(u, task)), [true, true, false, true]);
assert.deepEqual([giver, doer, other, boss].map((u) => canToggleTask(u, task)), [false, true, false, true]);

const fromGiver = { uploadedById: "giver" };
const fromDoer = { uploadedById: "doer" };
const fromOther = { uploadedById: "other" };
assert.deepEqual([giver, doer, other, boss].map((u) => canRemoveTaskFile(u, task, fromGiver)), [true, false, false, true]);
assert.deepEqual([giver, doer, other, boss].map((u) => canRemoveTaskFile(u, task, fromDoer)), [true, true, false, true]);
assert.equal(canRemoveTaskFile(other, task, fromOther), false);

console.log("task-rules: ok");
