import assert from "node:assert";
import { isOrderOpen, isQuoteOpen, orderShowsInYear, quoteShowsInYear, recordYear, showsInYear, yearList, yearOf } from "./year";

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

assert.equal(showsInYear(2026, false, 2026, 2027), true);
assert.equal(showsInYear(2026, false, 2027, 2027), false);
assert.equal(showsInYear(2026, true, 2027, 2027), true);
assert.equal(showsInYear(2025, true, 2026, 2027), false);
assert.equal(showsInYear(2025, true, 2027, 2027), true);
assert.equal(showsInYear(2027, true, 2026, 2027), false);
assert.equal(showsInYear(null, false, 2026, 2027), true);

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

console.log("year.check ok");
