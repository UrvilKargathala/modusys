import assert from "node:assert";
import { requirementOrderShowsInYear, carryCandidates, isCustomerOpen, isOrderOpen, isQuoteOpen, linkedArchitects, memberCheck, orderShowsInYear, quoteShowsInYear, recordYear, showsThroughYears, yearList, yearOf } from "./year";

assert.equal(yearOf("2026-12-31"), 2026);
assert.equal(yearOf("2027-01-01"), 2027);
assert.equal(yearOf(""), null);
assert.equal(yearOf(undefined), null);
assert.equal(yearOf("not a date"), null);
assert.equal(yearOf(new Date(2026, 11, 31, 23, 59).toISOString()), 2026);
assert.equal(yearOf(new Date(2027, 0, 1, 0, 1).toISOString()), 2027);

assert.equal(recordYear("", "2026-05-01"), 2026);
assert.equal(recordYear("2027-02-01", "2026-05-01"), 2027);
assert.equal(recordYear("", undefined), null);

assert.equal(showsThroughYears(2026, 2026, 2026, true), true);
assert.equal(showsThroughYears(2026, 2026, 2027, true), false);
assert.equal(showsThroughYears(2026, 2027, 2027, true), true);
assert.equal(showsThroughYears(2026, 2028, 2027, true), true);
assert.equal(showsThroughYears(2026, 2028, 2027, false), false);
assert.equal(showsThroughYears(2026, 2028, 2026, false), true);
assert.equal(showsThroughYears(2027, 2028, 2026, true), false);
assert.equal(showsThroughYears(null, 0, 2026, false), true);

assert.equal(isQuoteOpen("draft"), true);
assert.equal(isQuoteOpen("installation"), true);
assert.equal(isQuoteOpen("completed"), false);
assert.equal(isQuoteOpen("cancelled"), false);

assert.equal(isOrderOpen("pending"), true);
assert.equal(isOrderOpen("Packing"), true);
assert.equal(isOrderOpen("delivered"), false);
assert.equal(isOrderOpen("completed"), false);
assert.equal(isOrderOpen("Delivery Done"), false);

assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "draft" }, 2027, 2027), true);
assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "draft" }, 2026, 2027), true);
assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "completed" }, 2027, 2027), false);
assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "cancelled" }, 2026, 2027), true);
assert.equal(quoteShowsInYear({ date: "", createdAt: "2026-03-01T10:00:00.000Z", status: "completed" }, 2026, 2027), true);
assert.equal(quoteShowsInYear({ date: "2027-01-02", status: "draft" }, 2026, 2027), false);

assert.equal(orderShowsInYear({ poDate: "2026-11-01", status: "in-production" }, 2027, 2027), true);
assert.equal(orderShowsInYear({ poDate: "2026-11-01", status: "delivered" }, 2027, 2027), false);
assert.equal(orderShowsInYear({ poDate: "2026-11-01", status: "delivered" }, 2026, 2027), true);

assert.deepEqual(yearList([2026, 2025, null, 2027], 2027), [2027, 2026, 2025]);
assert.deepEqual(yearList([], 2027), [2027]);
assert.deepEqual(yearList([2028, 1970], 2027), [2027]);

assert.equal(quoteShowsInYear({ date: "2026-12-20", updatedAt: "2027-03-01T10:00:00.000Z", status: "completed" }, 2027, 2028), true);
assert.equal(quoteShowsInYear({ date: "2026-12-20", updatedAt: "2027-03-01T10:00:00.000Z", status: "completed" }, 2028, 2028), false);
assert.equal(orderShowsInYear({ poDate: "2026-11-01", status: "delivered", material: { statusLog: [{ date: "2026-11-05" }, { date: "2027-01-09" }] } }, 2027, 2027), true);

const people = [
  { id: "old-open", createdAt: "2026-05-01T10:00:00.000Z", stage: "quotation", architectId: "arch-1" },
  { id: "old-done", createdAt: "2026-05-01T10:00:00.000Z", stage: "site-completed", architectId: "arch-2" },
  { id: "old-done-open-quote", createdAt: "2026-05-01T10:00:00.000Z", stage: "site-completed" },
  { id: "new", createdAt: "2027-01-05T10:00:00.000Z", stage: "quotation" },
];
const in2027 = memberCheck(people, ["old-open"], 2027);
assert.equal(in2027("old-open"), true);
assert.equal(in2027("old-done"), false);
assert.equal(in2027("new"), true);
assert.equal(in2027("unknown"), true);
const in2026 = memberCheck(people, [], 2026);
assert.equal(in2026("old-done"), true);
assert.equal(in2026("new"), false);
assert.equal(memberCheck([{ id: "late", createdAt: "2027-02-01T10:00:00.000Z" }], ["late"], 2026)("late"), false);

assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "draft", customerId: "old-done" }, 2027, 2027, in2027), false);
assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "draft", customerId: "old-open" }, 2027, 2027, in2027), true);
assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "draft", customerId: "old-done" }, 2026, 2027, in2026), true);
assert.equal(quoteShowsInYear({ date: "2026-12-20", status: "draft", customerId: null }, 2027, 2027, in2027), true);
assert.equal(orderShowsInYear({ poDate: "2026-11-01", status: "pending", customerId: "old-done" }, 2027, 2027, in2027), false);

const ro = { createdAt: "2026-11-10T10:00:00.000Z" };
assert.equal(requirementOrderShowsInYear(ro, { date: "2026-11-01", status: "in-procurement", customerId: "old-open" }, 2027, 2027, in2027), true);
assert.equal(requirementOrderShowsInYear(ro, { date: "2026-11-01", status: "in-procurement", customerId: "old-done" }, 2027, 2027, in2027), false);
assert.equal(requirementOrderShowsInYear(ro, { date: "2026-11-01", status: "completed", updatedAt: "2026-12-01T10:00:00.000Z" }, 2027, 2027), false);
assert.equal(requirementOrderShowsInYear(ro, { date: "2026-11-01", status: "completed", updatedAt: "2026-12-01T10:00:00.000Z" }, 2026, 2027), true);
assert.equal(requirementOrderShowsInYear(ro, undefined, 2026, 2027), true);
assert.equal(requirementOrderShowsInYear(ro, undefined, 2027, 2027), false);
assert.equal(requirementOrderShowsInYear({}, undefined, 2027, 2027), true);

assert.equal(isCustomerOpen("quotation"), true);
assert.equal(isCustomerOpen("cancel-order"), false);

const carryInput = {
  customers: people,
  architects: [
    { id: "arch-1", createdAt: "2026-01-01T10:00:00.000Z" },
    { id: "arch-2", createdAt: "2026-01-01T10:00:00.000Z" },
    { id: "arch-3", createdAt: "2026-01-01T10:00:00.000Z" },
  ],
  quotes: [{ customerId: "old-done-open-quote", architectId: "arch-3", status: "draft" }],
  orders: [],
  carried: { customers: [], architects: [] },
};
const carry = carryCandidates(carryInput, 2027);
assert.deepEqual(carry.customers, ["old-open", "old-done", "old-done-open-quote"]);
assert.deepEqual(carry.tickedCustomers, ["old-open", "old-done-open-quote"]);
assert.deepEqual(carry.tickedArchitects, ["arch-1", "arch-3"]);
assert.deepEqual(carryCandidates({ ...carryInput, carried: { customers: ["old-open"], architects: ["arch-1"] } }, 2027).customers, ["old-done", "old-done-open-quote"]);
assert.deepEqual(linkedArchitects(carryInput, ["old-done"], ["arch-1", "arch-2"]), ["arch-2"]);

console.log("year.check ok");
