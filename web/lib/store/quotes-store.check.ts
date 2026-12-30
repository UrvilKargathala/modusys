import assert from "node:assert/strict";
import { blankQuote, type Quote } from "@shared/models/quote";
import { quotesStore } from "@/lib/store/quotes-store";

type Sent = { quoteNumber: string; id: string; status: string };
const sent: Sent[] = [];
let answer: (body: Sent) => Response | Promise<Response> = () => new Response("{}", { status: 201 });

Object.assign(globalThis, { window: globalThis });
globalThis.fetch = (async (_url: string, init?: RequestInit) => {
  if (!init?.body) return new Response("null");
  const body = JSON.parse(String(init?.body)) as Sent;
  sent.push(body);
  return answer(body);
}) as typeof fetch;

const make = (id: string, patch: Partial<Quote> = {}): Quote => ({ ...blankQuote("QT-010126-01", 2.5), id, ...patch });
const held = (id: string) => quotesStore.getSnapshot().find((q) => q.id === id);
const ok = () => new Response("{}", { status: 201 });

async function run() {
  await quotesStore.ready();

  answer = () => {
    throw new TypeError("Failed to fetch");
  };
  const offline = await quotesStore.saveQuote(make("a"));
  assert.equal(offline.ok, false);
  assert.equal(held("a"), undefined);

  answer = () => new Response("oops", { status: 500 });
  assert.equal((await quotesStore.saveQuote(make("a"))).ok, false);
  assert.equal(held("a"), undefined);

  answer = ok;
  const first = await quotesStore.saveQuote(make("a", { remark: "old" }));
  assert.equal(first.ok, true);
  assert.equal(held("a")?.remark, "old");

  answer = () => new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  assert.equal((await quotesStore.saveQuote(make("a", { remark: "new" }))).ok, false);
  assert.equal(held("a")?.remark, "old");

  answer = () => new Response(JSON.stringify({ error: "It was deleted" }), { status: 409 });
  const deleted = await quotesStore.saveQuote(make("a"));
  assert.deepEqual(deleted, { ok: false, error: "It was deleted" });
  assert.equal(held("a"), undefined);

  answer = ok;
  const [x, y] = await Promise.all([quotesStore.saveQuote(make("x")), quotesStore.saveQuote(make("y"))]);
  assert.ok(x.ok && y.ok);
  assert.notEqual(x.quote.quoteNumber, y.quote.quoteNumber);

  await quotesStore.saveQuote(make("old", { quoteNumber: "QT-020126-01", customerId: "c1", createdAt: "2026-01-02" }));
  answer = () => new Response("", { status: 500 });
  sent.length = 0;
  assert.equal((await quotesStore.saveNewQuote(make("sub", { customerId: "c1" }))).ok, false);
  assert.equal(sent.length, 1);
  assert.equal(held("old")?.quoteNumber, "QT-020126-01");

  answer = ok;
  const [b, c] = await Promise.all([
    quotesStore.saveNewQuote(make("sub", { customerId: "c1", createdAt: "2026-01-03" })),
    quotesStore.saveNewQuote(make("sub2", { customerId: "c1", createdAt: "2026-01-04" })),
  ]);
  assert.ok(b.ok && c.ok);
  assert.equal(b.quote.quoteNumber, "QT-020126-01(B)");
  assert.equal(c.quote.quoteNumber, "QT-020126-01(C)");
  assert.equal(held("old")?.quoteNumber, "QT-020126-01(A)");

  console.log("quotes-store checks passed");
}

void run().catch((e) => {
  console.error(e);
  process.exit(1);
});
