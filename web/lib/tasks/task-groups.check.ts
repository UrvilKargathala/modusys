import assert from "node:assert/strict";
import type { Task } from "@/lib/store/tasks-store";
import { agoText, dayFromToday, dueText } from "@/lib/tasks/due-text";
import { groupByPerson, groupToDo, inView, matchesSearch, newestDone, type TaskView } from "@/lib/tasks/task-groups";

const now = new Date("2026-12-31T12:00:00+05:30");
const task = (id: string, over: Partial<Task> = {}): Task => ({
  id, title: id, description: "", dueDate: "", priority: "normal", assigneeId: "a", createdById: "a",
  customerId: null, completed: false, createdAt: "2026-12-01T00:00:00Z", files: [], ...over,
});
const ids = (groups: { key: string; tasks: Task[] }[]) => groups.map((g) => [g.key, g.tasks.map((t) => t.id)]);

const pending = [
  task("none-old"),
  task("none-new", { createdAt: "2026-12-30T00:00:00Z" }),
  task("none-urgent", { priority: "urgent" }),
  task("late-1", { dueDate: "2026-12-30", assigneeId: "b" }),
  task("late-9", { dueDate: "2026-12-22", assigneeId: "b" }),
  task("today", { dueDate: "2026-12-31" }),
  task("next-year", { dueDate: "2027-01-02" }),
];

assert.deepEqual(ids(groupToDo(pending, now)), [
  ["first", ["late-9", "late-1", "today"]],
  ["rest", ["next-year", "none-urgent", "none-new", "none-old"]],
]);
assert.deepEqual(groupToDo(pending, now).map((g) => g.label), ["Do first", "Everything else"]);
assert.deepEqual(groupToDo([task("only")], now).map((g) => g.label), ["To do"]);
assert.deepEqual(groupToDo([], now), []);

const mixed = [...pending, task("finished", { completed: true }), task("finished-late", { completed: true, dueDate: "2026-12-01" })];
const seen = (view: TaskView) => mixed.filter((t) => inView(t, view, now)).map((t) => t.id);
assert.deepEqual(seen("todo"), pending.map((t) => t.id));
assert.deepEqual(seen("late"), ["late-1", "late-9"]);
assert.deepEqual(seen("today"), ["today"]);
assert.deepEqual(seen("done"), ["finished", "finished-late"]);

const people = groupByPerson(pending, (id) => ({ a: "Asha", b: "Bina" })[id] ?? "Unknown", now);
assert.deepEqual(ids(people), [
  ["a", ["today", "next-year", "none-urgent", "none-new", "none-old"]],
  ["b", ["late-9", "late-1"]],
]);
assert.deepEqual(people.map((g) => [g.label, g.late]), [["Asha", 0], ["Bina", 2]]);

assert.deepEqual(
  newestDone([task("old", { completedAt: "2026-08-01T00:00:00Z" }), task("unknown"), task("new", { completedAt: "2026-12-30T00:00:00Z" })]).map((t) => t.id),
  ["new", "old", "unknown"],
);

assert.deepEqual(
  ["2026-12-22", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"].map((d) => dueText(d, now)),
  ["9 days late", "1 day late", "Today", "Tomorrow", "02/01/2027"],
);
assert.equal(dueText("2027-01-01", new Date("2026-12-31T19:00:00Z")), "Today");
assert.deepEqual(
  ["2026-12-31T01:00:00Z", "2026-12-30T10:00:00Z", "2026-12-30T19:00:00Z", "2026-12-22T10:00:00Z"].map((d) => agoText(d, now)),
  ["today", "yesterday", "today", "9 days ago"],
);
assert.equal(dayFromToday(1, now), "2027-01-01");

assert.equal(matchesSearch("quote patel", "Send final Quote", "Patel Residence"), true);
assert.equal(matchesSearch("quote shah", "Send final Quote", "Patel Residence"), false);
assert.equal(matchesSearch("", "anything"), true);

console.log("ok task-groups");
