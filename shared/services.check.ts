import assert from "node:assert/strict";
import { canDeleteService, canRemoveServiceFile, serviceInput, serviceStatus, serviceStatusInput } from "./services";

const ok = { customerName: "Ramesh", work: "Fix hinge", date: "2026-12-26", assigneeId: "u1", status: "open" };
const valid = (over: object) => serviceInput.safeParse({ ...ok, ...over }).success;

assert.equal(valid({}), true);
assert.equal(valid({ date: "" }), true);
assert.equal(valid({ customerName: "  " }), false);
assert.equal(valid({ customerName: "x".repeat(121) }), false);
assert.equal(serviceInput.parse({ ...ok, customerName: " Ramesh " }).customerName, "Ramesh");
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
