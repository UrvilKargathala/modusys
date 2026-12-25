import assert from "node:assert/strict";
import { cleanEmailBody, emailSkipReason, emailToLead, findMobile, htmlToText, parseFrom, pickMailFiles } from "./leads-email";

assert.deepEqual(parseFrom('"Ravi Shah" <Ravi@Example.com>'), { name: "Ravi Shah", email: "ravi@example.com" });
assert.deepEqual(parseFrom("ravi@example.com"), { name: "", email: "ravi@example.com" });
assert.deepEqual(parseFrom("<a@b.co>"), { name: "", email: "a@b.co" });

assert.equal(findMobile("call me on 099256 18895 please"), "099256 18895");
assert.equal(findMobile("+91 99256 18895"), "+91 99256 18895");
assert.equal(findMobile("9925618895"), "9925618895");
assert.equal(findMobile("order 123456789012345"), "");
assert.equal(findMobile("pin 380015, budget 5 lakh"), "");
assert.equal(findMobile("landline 079 2654 1234"), "");

const base = { subject: "Kitchen enquiry", headers: {}, ownDomains: ["thefurn.co"], blockList: ["@spam.com", "x@y.com"] };
assert.equal(emailSkipReason({ ...base, from: "Ravi <ravi@gmail.com>" }), null);
assert.equal(emailSkipReason({ ...base, from: "us <sales@thefurn.co>" }), "own-mail");
assert.equal(emailSkipReason({ ...base, from: "a@spam.com" }), "blocked");
assert.equal(emailSkipReason({ ...base, from: "x@y.com" }), "blocked");
assert.equal(emailSkipReason({ ...base, from: "no-reply@bank.com" }), "no-reply");
assert.equal(emailSkipReason({ ...base, from: "a@shop.com", headers: { "list-unsubscribe": "<mailto:u@shop.com>" } }), "newsletter");
assert.equal(emailSkipReason({ ...base, from: "a@x.com", headers: { "auto-submitted": "auto-replied" } }), "auto");
assert.equal(emailSkipReason({ ...base, from: "a@x.com", subject: "Invoice #442 for November" }), "not-a-lead");
assert.equal(emailSkipReason({ ...base, from: "a@x.com", labels: ["INBOX", "CATEGORY_PROMOTIONS"] }), "category");
assert.equal(emailSkipReason({ ...base, from: "a@x.com", labels: ["INBOX", "CATEGORY_UPDATES"] }), null);

assert.equal(cleanEmailBody("Hi\n\nNeed a kitchen.\n\nOn Mon, 7 Dec 2026 at 10:00, The Furn <info@thefurn.co> wrote:\n> old"), "Hi\n\nNeed a kitchen.");
assert.equal(htmlToText("<p>Hi&nbsp;there</p><br>Call 98765 43210").trim(), "Hi there\n\nCall 98765 43210");

const lead = emailToLead({ from: "Ravi Shah <ravi@gmail.com>", subject: "Wardrobe", body: "Hello, my number is 98765-43210.\n--\nsent from phone" });
assert.equal(lead.name, "Ravi Shah");
assert.equal(lead.phone, "98765-43210");
assert.equal(lead.message, "Subject: Wardrobe\n\nHello, my number is 98765-43210.");

assert.equal(emailSkipReason({ ...base, from: "noreply-abc@cloud.example.com" }), "no-reply");
assert.equal(emailSkipReason({ ...base, from: "a@indeedemail.com" }), "blocked");
assert.equal(emailSkipReason({ ...base, from: "a@accounts.google.com" }), "blocked");
assert.equal(emailSkipReason({ ...base, from: "a@x.com", subject: "Indeed | INI26-00160615 | the furn projects" }), "hiring");
assert.equal(emailSkipReason({ ...base, from: "ravi@gmail.com", subject: "Need modular kitchen quote" }), null);

assert.equal(
  cleanEmailBody("I am planning the interiors for my new 3BHK flat in Surat and would like to\nknow more.\n\nBest regards,\nUrvil"),
  "I am planning the interiors for my new 3BHK flat in Surat and would like to know more.\n\nBest regards,\nUrvil",
);

const inlineLogo = [{ name: "Content-ID", value: "<logo>" }, { name: "Content-Disposition", value: "inline" }];
const picked = pickMailFiles({
  mimeType: "multipart/mixed",
  parts: [
    { mimeType: "text/plain", filename: "", body: { data: "aGk", size: 2 } },
    { mimeType: "image/png", filename: "image001.png", headers: inlineLogo, body: { attachmentId: "a0", size: 9_000 } },
    { mimeType: "image/jpeg", filename: "IMG_2041.jpg", headers: inlineLogo, body: { attachmentId: "a1", size: 2_400_000 } },
    { mimeType: "image/jpeg", filename: "small-plan.jpg", headers: [{ name: "Content-Disposition", value: "attachment" }], body: { attachmentId: "a2", size: 40_000 } },
    { mimeType: "application/octet-stream", filename: "Kitchen Plan.DWG", body: { attachmentId: "a3", size: 800_000 } },
    { mimeType: "application/zip", filename: "drawings.zip", body: { attachmentId: "a4", size: 800_000 } },
    { mimeType: "text/calendar", filename: "invite.ics", body: { attachmentId: "a5", size: 900 } },
    { mimeType: "message/rfc822", filename: "forwarded.eml", parts: [{ mimeType: "application/pdf", filename: "layout.pdf", body: { attachmentId: "a6", size: 50_000 } }] },
  ],
});
assert.deepEqual(picked.files.map((f) => [f.index, f.name, f.mime]), [
  [1, "IMG_2041.jpg", "image/jpeg"],
  [2, "small-plan.jpg", "image/jpeg"],
  [3, "Kitchen Plan.DWG", "application/acad"],
  [7, "layout.pdf", "application/pdf"],
]);
assert.deepEqual(picked.notSaved, ["drawings.zip"]);
assert.deepEqual(pickMailFiles({ mimeType: "text/plain", body: { data: "aGk", size: 2 } }), { files: [], notSaved: [] });

console.log("leads-email ok");
