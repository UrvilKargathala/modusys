import assert from "node:assert/strict";
import { canDeleteService, canRemoveServiceFile, newServiceInput, serviceInput, serviceStatus, serviceStatusInput } from "./services";

const ok = { customerId: "c1", work: "Fix hinge", date: "2026-12-26", assigneeId: "u1", status: "open" };
const valid = (over: object) => newServiceInput.safeParse({ ...ok, ...over }).success;

assert.equal(valid({}), true);
assert.equal(valid({ date: "" }), true);
assert.equal(valid({ customerId: "" }), false);
assert.equal(serviceInput.safeParse({ ...ok, customerId: "" }).success, true);
assert.equal(valid({ work: " " }), false);
assert.equal(valid({ date: "26/12/2026" }), false);
assert.equal(valid({ status: "closed" }), false);
assert.equal(valid({ assigneeId: "" }), false);
assert.equal(serviceStatusInput.safeParse({ status: "done" }).success, true);
assert.equal(serviceStatusInput.safeParse({ status: "done", work: "x" }).success, false);
assert.equal(serviceStatus("in-progress").label, "In Progress");

const boss = { id: "boss", role: "super-admin" };
const maker = { id: "maker", role: "staff" };
const other = { id: "other", role: "admin" };
assert.deepEqual([boss, maker, other].map(canDeleteService), [true, false, false]);
const service = { createdById: "maker" };
assert.deepEqual([boss, maker, other].map((u) => canRemoveServiceFile(u, service, { uploadedById: "x" })), [true, true, false]);
assert.equal(canRemoveServiceFile(other, service, { uploadedById: "other" }), true);

console.log("services: ok");
