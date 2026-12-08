// L5 (docs/LEADS_PLAN.md): the plain rules that turn one info@ email into a
// lead, or skip it. No packages: the Gmail reading lives in
// backend/server/lead-email-intake.ts. Checked by leads-email.check.ts.

export type MailHeaders = Record<string, string>; // lower-case header name → value

/** `"Ravi Shah" <ravi@x.com>` → { name: "Ravi Shah", email: "ravi@x.com" }. */
export function parseFrom(raw: string): { name: string; email: string } {
  const s = (raw ?? "").trim();
  const m = s.match(/^(.*)<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/);
  if (m) {
    const name = m[1].trim().replace(/^"(.*)"$/, "$1").trim();
    const email = m[2].toLowerCase();
    return { name: name.includes("@") ? "" : name, email };
  }
  const bare = s.match(/[^\s<>"]+@[^\s<>"]+/);
  return { name: "", email: bare ? bare[0].toLowerCase() : "" };
}

const NO_REPLY = /^(no-?reply|do-?not-?reply|noreply|mailer-daemon|postmaster|bounce[s]?|notifications?|alerts?|support|billing|accounts?|newsletter|news|info-noreply)([+._-].*)?@/i;
const NOT_LEADS = /\b(invoice|receipt|payment (received|successful|failed|due)|order (confirmation|confirmed|#)|statement|otp|one[- ]time password|verification code|verify your|password reset|reset your password|delivery status|undeliverable|out of office|automatic reply|auto[- ]?reply|subscription|unsubscribe|webinar|security alert|sign-in|login alert)\b/i;
/** Never leads: job portals, Google's own notices, payment mail. Extended by LEADS_EMAIL_BLOCK. */
export const DEFAULT_EMAIL_BLOCK = [
  "@indeed.com", "@indeedemail.com", "@naukri.com", "@workindia.in", "@glassdoor.com", "@linkedin.com", "@apna.co",
  "@shine.com", "@foundit.in", "@monsterindia.com", "@internshala.com", "@google.com", "@googlemail.com",
  "@razorpay.com", "@paytm.com", "@phonepe.com",
];
const NOREPLY_ANYWHERE = /(no-?reply|do-?not-?reply|donotreply)/i;
const HIRING = /\b(applied for|job post|job posting|candidate|resume|cv attached|interview|hiring|vacancy|indeed)\b/i;
const SKIP_LABELS = ["CATEGORY_PROMOTIONS", "CATEGORY_SOCIAL", "CATEGORY_FORUMS", "SPAM", "TRASH", "SENT", "DRAFT"];

/**
 * Why this mail is not a lead, or null when it is one. ownDomains are ours
 * (mail from them is our own); blockList holds addresses or "@domain.com".
 */
export function emailSkipReason(m: {
  from: string;
  subject: string;
  headers: MailHeaders;
  labels?: string[];
  ownDomains: string[];
  blockList: string[];
}): string | null {
  const { email } = parseFrom(m.from);
  if (!email) return "no-sender";
  const domain = email.split("@")[1] ?? "";
  if (m.ownDomains.some((d) => domain === d.toLowerCase())) return "own-mail";
  const block = [...DEFAULT_EMAIL_BLOCK, ...m.blockList].map((b) => b.trim().toLowerCase()).filter(Boolean);
  if (block.some((b) => (b.startsWith("@") ? domain === b.slice(1) || domain.endsWith(`.${b.slice(1)}`) : email === b))) return "blocked";
  if (m.labels?.some((l) => SKIP_LABELS.includes(l))) return "category";
  if (NO_REPLY.test(email) || NOREPLY_ANYWHERE.test(email.split("@")[0])) return "no-reply";
  const h = m.headers;
  if (h["list-unsubscribe"] || h["list-id"]) return "newsletter";
  if (/^(bulk|list|junk)$/i.test((h["precedence"] ?? "").trim())) return "newsletter";
  const auto = (h["auto-submitted"] ?? "").trim().toLowerCase();
  if (auto && auto !== "no") return "auto";
  if (NOT_LEADS.test(m.subject ?? "")) return "not-a-lead";
  if (HIRING.test(m.subject ?? "")) return "hiring";
  return null;
}

/** Drop quoted replies and the signature dash line, collapse blank runs. */
export function cleanEmailBody(text: string): string {
  const out: string[] = [];
  for (const line of (text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    if (/^On .{4,200}wrote:\s*$/.test(line.trim())) break;
    if (/^-{2,}\s*Original Message\s*-{2,}/i.test(line.trim())) break;
    if (/^From:\s.+/.test(line.trim()) && out.length > 2) break;
    if (line.trim() === "--") break;
    if (line.startsWith(">")) continue;
    out.push(line.replace(/\s+$/, ""));
  }
  // Plain-text mail is hard-wrapped at ~76 characters: join those lines back.
  const joined: string[] = [];
  for (const line of out) {
    const prev = joined[joined.length - 1];
    if (prev !== undefined && prev.length >= 60 && line.trim() && !/^[-*•\d]/.test(line.trim())) joined[joined.length - 1] = `${prev} ${line.trim()}`;
    else joined.push(line);
  }
  return joined.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Very small HTML → text for mails with no plain-text part. */
export function htmlToText(html: string): string {
  return (html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** First Indian mobile number in the text (+91 / 0 / spaces / dashes allowed), as written; "" if none. */
export function findMobile(text: string): string {
  const re = /(?:\+?91[\s-]?|0)?[6-9](?:[\s-]?\d){9}(?!\d)/g;
  for (const m of (text ?? "").matchAll(re)) {
    const before = m.index ? text[m.index - 1] : "";
    if (before && /\d/.test(before)) continue; // part of a longer number
    if (/^0\d{2,4}[\s-]/.test(m[0])) continue; // STD landline, e.g. 079 2654 1234
    const digits = m[0].replace(/\D/g, "");
    const ten = digits.slice(-10);
    if (/^[6-9]\d{9}$/.test(ten)) return m[0].trim();
  }
  return "";
}

/** The lead fields for one mail (source Email). */
export function emailToLead(m: { from: string; subject: string; body: string }): { name: string; email: string; phone: string; message: string } {
  const { name, email } = parseFrom(m.from);
  const body = cleanEmailBody(m.body);
  const subject = (m.subject ?? "").trim();
  const message = [subject ? `Subject: ${subject}` : "", body].filter(Boolean).join("\n\n").slice(0, 3500);
  return { name, email, phone: findMobile(body) || findMobile(subject), message };
}
