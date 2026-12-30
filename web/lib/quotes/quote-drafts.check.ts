import assert from "node:assert/strict";
import { blankQuote, blankQuoteUnit, type Quote } from "@shared/models/quote";
import { draftNeedsSaving, quoteDrafts, savedSinceDraft } from "@/lib/quotes/quote-drafts";
import { unsaved } from "@/lib/unsaved/unsaved-store";
import { askStore } from "@/lib/store/ask-store";

const box = new Map<string, string>();
let full = false;
Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), {}),
  localStorage: {
    get length() {
      return box.size;
    },
    key: (i: number) => [...box.keys()][i] ?? null,
    getItem: (k: string) => box.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new DOMException("full", "QuotaExceededError");
      box.set(k, v);
    },
    removeItem: (k: string) => box.delete(k),
  },
});

const quote = (id: string, patch: Partial<Quote> = {}): Quote => ({ ...blankQuote("QT-301226-01", 2.5), id, ...patch });
const now = () => new Date().toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

const typed = quote("q1", { remark: "Kitchen", units: [blankQuoteUnit()] });
assert.equal(quoteDrafts.save("u1", { quote: typed, base: null, at: now() }), true);
assert.deepEqual(quoteDrafts.get("u1", "q1")?.quote, JSON.parse(JSON.stringify(typed)));
assert.equal(quoteDrafts.get("u2", "q1"), null);
assert.equal(quoteDrafts.list("u2").length, 0);

let calls = 0;
const stop = quoteDrafts.subscribe(() => calls++);
assert.equal(quoteDrafts.list("u1"), quoteDrafts.list("u1"));
quoteDrafts.save("u1", { quote: quote("q2"), base: null, at: daysAgo(1) });
assert.equal(calls, 1);
assert.deepEqual(quoteDrafts.list("u1").map((d) => d.quote.id), ["q1", "q2"]);

box.set("modusys.quoteDraft.u1.bad", "{oops");
box.set("other.app", "keep");
quoteDrafts.save("u1", { quote: quote("old"), base: null, at: daysAgo(31) });
assert.deepEqual(quoteDrafts.list("u1").map((d) => d.quote.id), ["q1", "q2"]);
assert.equal(box.has("modusys.quoteDraft.u1.old"), false);
assert.equal(box.get("other.app"), "keep");

full = true;
assert.equal(quoteDrafts.save("u1", { quote: quote("q1", { remark: "more" }), base: null, at: now() }), false);
assert.equal(quoteDrafts.get("u1", "q1")?.quote.remark, "Kitchen");
full = false;
assert.equal(quoteDrafts.save("", { quote: typed, base: null, at: now() }), false);

quoteDrafts.remove("u1", "q1");
assert.equal(quoteDrafts.get("u1", "q1"), null);
stop();

const base = quote("q3", { remark: "one" });
const draft = { quote: { ...base, remark: "two" }, base, at: now() };
assert.equal(draftNeedsSaving(draft, undefined), true);
assert.equal(draftNeedsSaving(draft, base), true);
assert.equal(draftNeedsSaving(draft, { ...base, remark: "two", quoteNumber: "QT-301226-02", updatedAt: "later" }), false);
assert.equal(savedSinceDraft(draft, { ...base, updatedAt: "later" }), false);
assert.equal(savedSinceDraft(draft, { ...base, markupMultiplier: 3 }), true);

async function run() {
  let left = 0;
  unsaved.mark("page", "this quote", () => left++);
  const stay = unsaved.leave(() => {});
  askStore.answer(false);
  await stay;
  assert.equal(left, 0);
  await new Promise((r) => setTimeout(r, 5));
  const leave = unsaved.leave(() => assert.equal(left, 1));
  askStore.answer(true);
  await leave;
  assert.equal(left, 1);
  console.log("quote-drafts checks passed");
}

void run().catch((e) => {
  console.error(e);
  process.exit(1);
});
