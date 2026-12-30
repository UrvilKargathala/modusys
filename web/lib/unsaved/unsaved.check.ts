import assert from "node:assert/strict";
import { formText, leavesPage } from "@/lib/unsaved/form-text";
import { unsaved } from "@/lib/unsaved/unsaved-store";
import { ask, askStore } from "@/lib/store/ask-store";

const same = (a: unknown, b: unknown) => assert.equal(formText(a), formText(b));
const differs = (a: unknown, b: unknown) => assert.notEqual(formText(a), formText(b));

same({ name: "", phone: undefined }, { phone: null, name: "" });
same({ name: "" }, {});
same({ a: 1, b: 2 }, { b: 2, a: 1 });
same({ qty: 5 }, { qty: "5" });
same({ qty: Number.NaN }, { qty: "" });
same(new Set(["a"]), ["a"]);
differs({ name: "Ravi" }, { name: "" });
differs({ qty: 0 }, { qty: "" });
differs({ paid: true }, { paid: false });
differs({ lines: [{ w: 1 }] }, { lines: [{ w: 1 }, { w: 2 }] });
differs({ file: new File(["a"], "a.pdf") }, { file: null });
differs({ file: new File(["a"], "a.pdf") }, { file: new File(["ab"], "b.pdf") });

const here = "https://modusys.test/quotes/new?id=1";
assert.equal(leavesPage("/quotes", here), true);
assert.equal(leavesPage("/quotes/new?id=2", here), true);
assert.equal(leavesPage("/quotes/new?id=1#units", here), false);
assert.equal(leavesPage("#units", here), false);
assert.equal(leavesPage("https://example.com/quotes", here), false);
assert.equal(leavesPage("tel:9876543210", here), false);

const tick = () => new Promise((r) => setTimeout(r, 5));

async function run() {
  let left = 0;
  const go = () => {
    left++;
  };
  await unsaved.leave(go);
  assert.equal(left, 1);
  assert.equal(askStore.getSnapshot(), null);

  unsaved.mark("page", "this quote");
  const stay = unsaved.leave(go);
  assert.match(askStore.getSnapshot()?.description ?? "", /changes to this quote will be lost/);
  assert.equal(await unsaved.confirmClose("this task"), false);
  assert.match(askStore.getSnapshot()?.description ?? "", /this quote/);
  askStore.answer(false);
  assert.equal(await unsaved.confirmClose("this quote"), false);
  await stay;
  assert.equal(left, 1);
  await tick();

  const leave = unsaved.leave(go);
  askStore.answer(true);
  await leave;
  assert.equal(left, 2);
  await tick();

  const other = ask.confirm({ title: "Save this entry?" });
  assert.equal(await unsaved.confirmClose("this entry"), false);
  assert.equal(askStore.getSnapshot()?.title, "Save this entry?");
  askStore.answer(false);
  assert.equal(await unsaved.confirmClose("this entry"), false);
  assert.equal(await other, false);
  assert.equal(askStore.getSnapshot(), null);
  await tick();

  unsaved.clear("page");
  assert.equal(unsaved.has(), false);
  await unsaved.leave(go);
  assert.equal(left, 3);
  console.log("unsaved.check ok");
}

void run();
