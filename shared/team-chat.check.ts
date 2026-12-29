import assert from "node:assert/strict";
import { attachTasks, openCards, previewLine, canDeleteTeamMessage, canOpenTaskFile, feedPage, groupTasks, mentionedIn, teamMessageParts, ticketText, type CardTask } from "./team-chat";
import { teamMessageInput } from "./team-chat-input";

const task = (id: string, assigneeId: string, over: Partial<CardTask> = {}): CardTask => ({
  id,
  title: "Measure kitchen",
  description: "",
  dueDate: "",
  priority: "normal",
  assigneeId,
  createdById: "boss",
  customerId: "c1",
  customerName: "Mehta",
  completed: false,
  completedAt: null,
  createdAt: "2026-12-28T10:00:00.000Z",
  files: [],
  ...over,
});

const grouped = groupTasks([
  task("t1", "a"),
  task("t2", "b", { completed: true, createdAt: "2026-12-28T10:00:00.400Z" }),
  task("t3", "c", { title: "Another" }),
  task("t4", "d", { createdAt: "2026-12-28T10:05:00.000Z" }),
  task("t5", "e", { customerId: "c2" }),
]);
assert.deepEqual(grouped.map((g) => [g.id, g.people.map((p) => [p.taskId, p.assigneeId, p.completed])]), [
  ["t1", [["t1", "a", false], ["t2", "b", true]]],
  ["t3", [["t3", "c", false]]],
  ["t5", [["t5", "e", false]]],
  ["t4", [["t4", "d", false]]],
]);

const sameMoment = [task("x1", "a"), task("x2", "b"), task("x3", "c")];
assert.deepEqual(groupTasks([sameMoment[2], sameMoment[0], sameMoment[1]]), groupTasks(sameMoment));

const posted = { id: "m1", senderId: "boss", text: " Measure kitchen ", mentionedUserIds: ["a", "b"], createdAt: "2026-12-28T10:00:01.000Z" };
const card = groupTasks([task("t1", "a"), task("t2", "b")])[0];
const split = (messages: (typeof posted)[], cards = [card]) => {
  const { inMessage, alone } = attachTasks(messages, cards);
  return [[...inMessage].map(([id, c]) => [id, c.id]), alone.map((c) => c.id)];
};
assert.deepEqual(split([posted]), [[["m1", "t1"]], []]);
assert.deepEqual(split([{ ...posted, senderId: "a" }]), [[], ["t1"]]);
assert.deepEqual(split([{ ...posted, text: "Something else" }]), [[], ["t1"]]);
assert.deepEqual(split([{ ...posted, mentionedUserIds: ["z"] }]), [[], ["t1"]]);
assert.deepEqual(split([{ ...posted, createdAt: "2026-12-28T10:05:00.000Z" }]), [[], ["t1"]]);
assert.deepEqual(split([posted, { ...posted, id: "m2" }]), [[["m1", "t1"]], []]);
const long = "x".repeat(150);
assert.deepEqual(split([{ ...posted, text: long }], [{ ...card, title: long.slice(0, 120) }])[1], []);

const half = groupTasks([task("t1", "a"), { ...task("t2", "b"), completed: true }])[0];
const finished = groupTasks([{ ...task("t3", "a"), completed: true }])[0];
const repair = { ...card, type: "service" as const, id: "s1", work: "Loose hinge", customerName: "Shah villa", date: "", status: "open" as const, assigneeId: "b" };
const open = (filter: Parameters<typeof openCards>[1]) => openCards([half, finished, repair, { ...repair, id: "s2", status: "done" as const }], filter).map((c) => c.id);
assert.deepEqual(open({}), ["t1", "s1"]);
assert.deepEqual(open({ personId: "a" }), ["t1"]);
assert.deepEqual(open({ personId: "b" }), ["s1"]);
assert.deepEqual(open({ search: "SHAH" }), ["s1"]);
assert.deepEqual(open({ search: "measure" }), ["t1"]);

assert.equal(previewLine("chat", " Site  changed.\nCall me "), "Site changed. Call me");
assert.equal(previewLine("image", null), "Photo");
assert.equal(previewLine("image", "Handles"), "Handles");
assert.equal(previewLine("voice", null), "Voice note");
assert.equal(previewLine("pdf", null), "File");
assert.equal(previewLine("task", "Measure"), "Task: Measure");
assert.equal(previewLine("service", "Loose hinge"), "Service: Loose hinge");

const at = (id: string, createdAt: string) => ({ id, createdAt });
const page = feedPage([[at("m2", "2026-12-28T12:00:00.000Z"), at("m1", "2026-12-28T09:00:00.000Z")], [at("t1", "2026-12-28T10:00:00.000Z")]], 2);
assert.deepEqual(page.items.map((i) => i.id), ["t1", "m2"]);
assert.equal(page.hasMore, true);
assert.equal(feedPage([[at("m1", "2026-12-28T09:00:00.000Z")]], 2).hasMore, false);

const tied = [at("a", "2026-12-28T09:00:00.000Z"), at("b", "2026-12-28T09:00:00.000Z")];
assert.deepEqual(feedPage([[tied[1], tied[0]]], 5), feedPage([tied], 5));

const boss = { id: "boss", role: "super-admin" };
const staff = { id: "s", role: "staff" };
const theirs = { assigneeId: "a", createdById: "boss" };
assert.equal(canOpenTaskFile(staff, { ...theirs, linkedCustomerId: "c1" }, false), true);
assert.equal(canOpenTaskFile(staff, { ...theirs, linkedCustomerId: null }, false), false);
assert.equal(canOpenTaskFile(staff, { ...theirs, linkedCustomerId: null }, true), true);
assert.equal(canOpenTaskFile(boss, { ...theirs, linkedCustomerId: null }, false), true);

assert.equal(canDeleteTeamMessage(staff, { senderId: "s" }), true);
assert.equal(canDeleteTeamMessage(staff, { senderId: "a" }), false);
assert.equal(canDeleteTeamMessage(boss, { senderId: "a" }), true);

const people = [{ id: "a", name: "Raj" }, { id: "b", name: "Raj Patel" }, { id: "c", name: "Meena" }];
assert.deepEqual(mentionedIn("@Raj Patel please check", ["a", "b", "c"], people), ["b"]);
assert.deepEqual(mentionedIn("@Raj and @Raj Patel", ["a", "b"], people), ["a", "b"]);
assert.deepEqual(mentionedIn("hello", ["a"], people), []);

const photo = { type: "image", name: "a.jpg", key: "k1", sizeBytes: 1 };
const dwg = { type: "document", name: "a.dwg", key: "k2", sizeBytes: 2 };
assert.deepEqual(teamMessageParts("Hi", [], ["a"]), [{ kind: "chat", text: "Hi", mentionedUserIds: ["a"] }]);
assert.deepEqual(teamMessageParts("", [dwg], []).map((m) => m.kind), ["pdf"]);
assert.deepEqual(teamMessageParts("", [photo, dwg], []).map((m) => [m.kind, m.text]), [["image", undefined], ["pdf", undefined]]);
assert.deepEqual(teamMessageParts("Look", [dwg], []).map((m) => [m.kind, m.text]), [["chat", "Look"], ["pdf", undefined]]);

assert.equal(ticketText("Show another", "Handle selection"), 'About "Handle selection": Show another');
assert.equal(ticketText("Show another", null), "Show another");
assert.equal(ticketText(undefined, "Handle selection"), 'About "Handle selection"');

assert.equal(teamMessageInput.safeParse({ text: "  " }).success, false);
assert.equal(teamMessageInput.safeParse({ text: "Hi" }).success, true);
assert.equal(teamMessageInput.safeParse({ text: "", files: [{ key: "k", name: "a.jpg" }] }).success, true);
assert.equal(teamMessageInput.safeParse({ text: "x".repeat(4001) }).success, false);

console.log("team-chat: ok");
