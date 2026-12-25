import assert from "node:assert/strict";
import type { ChangeEvent } from "react";
import { capitalFirst, typedNote } from "@/lib/capital-first";

assert.equal(capitalFirst("customer called"), "Customer called");
assert.equal(capitalFirst("  customer Called"), "  Customer Called");
assert.equal(capitalFirst("Customer called"), "Customer called");
assert.equal(capitalFirst("18mm ply"), "18mm ply");
assert.equal(capitalFirst("@urvil check"), "@urvil check");
assert.equal(capitalFirst("ગ્રાહક"), "ગ્રાહક");
assert.equal(capitalFirst("ßa"), "ßa");
assert.equal(capitalFirst(""), "");
assert.equal(capitalFirst("one\ntwo"), "One\ntwo");

const type = (value: string, caret: number, isComposing = false) => {
  const el = { value, selectionStart: caret, selectionEnd: caret, setSelectionRange(s: number, e: number) { this.selectionStart = s; this.selectionEnd = e; } };
  const out = typedNote({ target: el, nativeEvent: { isComposing } } as unknown as ChangeEvent<HTMLInputElement>);
  return [out, el.value, el.selectionStart];
};
assert.deepEqual(type("xold note", 1), ["Xold note", "Xold note", 1]);
assert.deepEqual(type("ka", 2, true), ["ka", "ka", 2]);

console.log("capital first ok");
