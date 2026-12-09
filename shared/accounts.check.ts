import assert from "node:assert";
import { accountMoves, closingBalance, entrySchema, groupTotals, ledgerLines, totals } from "./accounts";

const rows = [
  { type: "income", accountId: "bank", toAccountId: null, amount: 50000, head: "Customer Advance" },
  { type: "income", accountId: "cash", toAccountId: null, amount: 35000, head: "Other Income" },
  { type: "expense", accountId: "bank", toAccountId: null, amount: 25000, head: "Staff Salary" },
  { type: "expense", accountId: "cash", toAccountId: null, amount: 7000, head: "Office Expenses" },
];
let m = accountMoves(rows);
assert.equal(closingBalance(10000, m.get("cash")), 38000);
assert.equal(closingBalance(100000, m.get("bank")), 125000);
assert.deepEqual(totals(rows), { income: 85000, expense: 32000, net: 53000, count: 4 });

const withTransfer = [...rows, { type: "transfer", accountId: "cash", toAccountId: "bank", amount: 5000, head: "" }];
m = accountMoves(withTransfer);
assert.equal(closingBalance(10000, m.get("cash")), 33000);
assert.equal(closingBalance(100000, m.get("bank")), 130000);
assert.deepEqual(totals(withTransfer), { income: 85000, expense: 32000, net: 53000, count: 5 });
assert.equal(closingBalance(500, undefined), 500);

assert.equal(totals([{ type: "income", amount: 0.1 }, { type: "income", amount: 0.2 }]).income, 0.3);

assert.deepEqual(groupTotals(withTransfer, (r) => r.type).map((g) => [g.key, g.net]), [["income", 85000], ["expense", -32000]]);

const ok = { date: "2026-11-09", type: "income", headId: "h", accountId: "cash", amount: "50000", paymentMode: "UPI" };
assert.equal(entrySchema.safeParse(ok).success, true);
assert.equal(entrySchema.safeParse({ ...ok, headId: "" }).success, false);
assert.equal(entrySchema.safeParse({ ...ok, headId: "", partyType: "customer", partyId: "c1", partyName: "Asha" }).success, true);
assert.equal(entrySchema.safeParse({ ...ok, headId: "", partyName: "Ramesh (labour)" }).success, true);
assert.equal(entrySchema.safeParse({ ...ok, headId: "", partyName: "   " }).success, false);
assert.equal(entrySchema.safeParse({ ...ok, paymentMode: "" }).success, false);
assert.equal(entrySchema.safeParse({ ...ok, amount: "0" }).success, false);
assert.equal(entrySchema.safeParse({ ...ok, amount: "-5" }).success, false);
assert.equal(entrySchema.safeParse({ ...ok, amount: "10.555" }).success, false);
assert.equal(entrySchema.safeParse({ ...ok, type: "transfer", headId: "", paymentMode: "", toAccountId: "cash" }).success, false);
assert.equal(entrySchema.safeParse({ ...ok, type: "transfer", headId: "", paymentMode: "", toAccountId: "bank" }).success, true);

console.log("accounts.check: ok");

const L = (entryNo: number, date: string, type: string, accountId: string, amount: number, toAccountId = "", status = "posted") => ({ id: String(entryNo), entryNo, date, type, accountId, toAccountId, amount, status });
const led = ledgerLines("bank", 1000, [
  L(3, "2026-11-02", "expense", "bank", 250.5),
  L(1, "2026-11-01", "income", "bank", 500),
  L(2, "2026-11-01", "transfer", "cash", 100, "bank"),
  L(4, "2026-11-03", "transfer", "bank", 200, "cash"),
  L(5, "2026-11-03", "income", "bank", 999, "", "cancelled"),
  L(6, "2026-11-03", "income", "cash", 70),
]);
assert.deepEqual(led.lines.map((l) => [l.row.entryNo, l.moneyIn, l.moneyOut, l.balance]), [[1, 500, 0, 1500], [2, 100, 0, 1600], [3, 0, 250.5, 1349.5], [4, 0, 200, 1149.5]]);
assert.deepEqual([led.moneyIn, led.moneyOut, led.closing], [600, 450.5, 1149.5]);
