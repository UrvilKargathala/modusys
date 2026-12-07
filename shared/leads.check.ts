import assert from "node:assert/strict";
import { leadPhoneKey, normalizeLeadPhone, wantsFromInquiryType } from "./constants/leads";

// Spec §6: these three are one number.
for (const raw of ["099256 18895", "9925618895", "+91 99256 18895", "(+91) 99256-18895", "919925618895"]) {
  assert.equal(normalizeLeadPhone(raw), "+919925618895", raw);
  assert.equal(leadPhoneKey(normalizeLeadPhone(raw)), "9925618895", raw);
}
assert.equal(normalizeLeadPhone(""), "");
assert.equal(normalizeLeadPhone("12345"), "");
assert.equal(leadPhoneKey(""), "");
assert.equal(normalizeLeadPhone("+44 20 7946 0958"), "+442079460958");
assert.deepEqual(wantsFromInquiryType("Modular kitchen"), ["kitchen"]);
assert.deepEqual(wantsFromInquiryType("Wardrobes"), ["wardrobe"]);
assert.deepEqual(wantsFromInquiryType("Living room & TV unit"), ["tv-unit"]);
assert.deepEqual(wantsFromInquiryType("Complete interior"), ["whole-home"]);
assert.deepEqual(wantsFromInquiryType("Bedroom furniture"), ["storage-other"]);
assert.deepEqual(wantsFromInquiryType(""), []);
console.log("leads.check ok");
