import assert from "node:assert/strict";
import { cleanShortCode, parseQuoteNumber, quoteNumberWithCode, supersededSubQuoteIds } from "./quote-number";

assert.equal(quoteNumberWithCode("QT-141026-03", "SMK"), "QT-141026-03-SMK");
assert.equal(quoteNumberWithCode("QT-141026-03(B)", "SMK"), "QT-141026-03(B)-SMK");
assert.equal(quoteNumberWithCode("QT-141026-03B", "SMK"), "QT-141026-03B-SMK");
assert.equal(quoteNumberWithCode("QT-141026-03(B)", ""), "QT-141026-03(B)");
assert.equal(quoteNumberWithCode("QT-141026-03(B)"), "QT-141026-03(B)");
assert.equal(quoteNumberWithCode("QT-141026-03", "An old description"), "QT-141026-03");

assert.equal(cleanShortCode(" smk "), "SMK");
assert.equal(cleanShortCode("f-m k/2"), "FMK2");
assert.equal(cleanShortCode("abcdefghijk"), "ABCDEFGH");
assert.equal(cleanShortCode("--"), "");

assert.deepEqual(parseQuoteNumber("QT-141026-03(B)"), { base: "QT-141026-03", letter: "B" });
assert.deepEqual(
  [...supersededSubQuoteIds([
    { id: "a", customerId: "c", quoteNumber: "QT-141026-03(A)" },
    { id: "b", customerId: "c", quoteNumber: "QT-141026-03(B)" },
  ])],
  ["a"]
);

console.log("quote-number: all checks passed");
