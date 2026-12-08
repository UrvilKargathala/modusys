import "server-only";
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { prisma } from "./prisma";
import { intakeLeadWithRetry, logIntake } from "./leads";
import { emailSkipReason, emailToLead, htmlToText, type MailHeaders } from "@shared/leads-email";

// L5 (docs/LEADS_PLAN.md): read info@thefurn.co and turn new enquiries into
// leads (Source = Email). Read-only: a Google service account with
// domain-wide delegation and only the gmail.readonly scope, so Modusys cannot
// send, label, mark read or delete anything.
//
// Settings (runtime env):
//   LEADS_GMAIL_KEY_JSON   the service-account key JSON (or its base64), or
//   LEADS_GMAIL_KEY_FILE   a path to that file (local dev)
//   LEADS_GMAIL_MAILBOX    default info@thefurn.co
//   LEADS_EMAIL_SINCE      ISO date/time: mails before this are never taken
//                          (go-live). Without it nothing is read.
//   LEADS_EMAIL_BLOCK      optional, comma-separated addresses or @domains
//
// "Already taken" = a LeadIntakeLog row with route "email" and keyId
// "gmail:<message id>" (every mail looked at gets one, skipped ones too), so
// no database change is needed and nothing is taken twice.

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const OWN_DOMAINS = ["thefurn.co"];
const MAX_PER_RUN = 50;

type Key = { client_email: string; private_key: string };

function loadKey(): Key | null {
  let raw = process.env.LEADS_GMAIL_KEY_JSON?.trim();
  if (!raw && process.env.LEADS_GMAIL_KEY_FILE) raw = readFileSync(process.env.LEADS_GMAIL_KEY_FILE, "utf8");
  if (!raw) return null;
  if (!raw.startsWith("{")) raw = Buffer.from(raw, "base64").toString("utf8");
  const k = JSON.parse(raw) as Partial<Key>;
  return k.client_email && k.private_key ? { client_email: k.client_email, private_key: k.private_key } : null;
}

export function emailIntakeSettings() {
  const since = process.env.LEADS_EMAIL_SINCE ? new Date(process.env.LEADS_EMAIL_SINCE) : null;
  return {
    mailbox: (process.env.LEADS_GMAIL_MAILBOX || "info@thefurn.co").trim().toLowerCase(),
    since: since && !Number.isNaN(since.getTime()) ? since : null,
    blockList: (process.env.LEADS_EMAIL_BLOCK ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  };
}

let tokenCache: { token: string; exp: number } | null = null;

async function accessToken(key: Key, mailbox: string): Promise<string> {
  if (tokenCache && tokenCache.exp > Date.now() + 60_000) return tokenCache.token;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: key.client_email, sub: mailbox, scope: SCOPE, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(key.private_key).toString("base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  const j = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!j.access_token) throw new Error(`Gmail sign-in failed (${res.status} ${j.error ?? ""})`);
  tokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return j.access_token;
}

async function gmail<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Gmail ${res.status} on ${path.split("?")[0]}`);
  return (await res.json()) as T;
}

type Part = { mimeType?: string; filename?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] };
type FullMessage = { id: string; internalDate: string; labelIds?: string[]; payload: Part };

const decode = (d?: string) => (d ? Buffer.from(d, "base64url").toString("utf8") : "");

function bodyText(p: Part): string {
  const plain: string[] = [];
  const html: string[] = [];
  const walk = (x: Part) => {
    if (x.filename) return; // attachments
    if (x.mimeType === "text/plain") plain.push(decode(x.body?.data));
    else if (x.mimeType === "text/html") html.push(decode(x.body?.data));
    x.parts?.forEach(walk);
  };
  walk(p);
  return plain.join("\n").trim() || htmlToText(html.join("\n"));
}

export type EmailPollResult = { looked: number; created: number; merged: number; skipped: Record<string, number>; errors: number; note?: string };

let running = false;

/** One poll: newest unseen inbox mails since LEADS_EMAIL_SINCE, oldest first. */
export async function pollEmailLeads(): Promise<EmailPollResult> {
  const out: EmailPollResult = { looked: 0, created: 0, merged: 0, skipped: {}, errors: 0 };
  const { mailbox, since, blockList } = emailIntakeSettings();
  const key = loadKey();
  if (!key) return { ...out, note: "No Gmail key set (LEADS_GMAIL_KEY_JSON)" };
  if (!since) return { ...out, note: "LEADS_EMAIL_SINCE not set" };
  if (running) return { ...out, note: "Already running" };
  running = true;
  try {
    const token = await accessToken(key, mailbox);
    const after = Math.max(Math.floor(since.getTime() / 1000), Math.floor(Date.now() / 1000) - 14 * 86400);
    const ids: string[] = [];
    let page: string | undefined;
    do {
      const q = encodeURIComponent(`in:inbox after:${after}`);
      const r = await gmail<{ messages?: { id: string }[]; nextPageToken?: string }>(token, `/messages?q=${q}&maxResults=100${page ? `&pageToken=${page}` : ""}`);
      ids.push(...(r.messages ?? []).map((m) => m.id));
      page = r.nextPageToken;
    } while (page && ids.length < 500);

    const seen = new Set(
      (await prisma.leadIntakeLog.findMany({ where: { route: "email", keyId: { in: ids.map((i) => `gmail:${i}`) } }, select: { keyId: true } })).map((r) => r.keyId),
    );
    const todo = ids.filter((i) => !seen.has(`gmail:${i}`)).reverse().slice(0, MAX_PER_RUN); // list is newest first

    for (const id of todo) {
      out.looked++;
      const keyId = `gmail:${id}`;
      try {
        const m = await gmail<FullMessage>(token, `/messages/${id}?format=full`);
        const headers: MailHeaders = {};
        for (const h of m.payload.headers ?? []) headers[h.name.toLowerCase()] = h.value;
        const receivedAt = new Date(Number(m.internalDate));
        if (receivedAt < since) {
          await logIntake({ route: "email", keyId, status: 200, outcome: "skipped:before-start" });
          out.skipped["before-start"] = (out.skipped["before-start"] ?? 0) + 1;
          continue;
        }
        const from = headers["reply-to"] && /noreply|no-reply/i.test(headers["from"] ?? "") ? headers["reply-to"] : (headers["from"] ?? "");
        const subject = headers["subject"] ?? "";
        const reason = emailSkipReason({ from, subject, headers, labels: m.labelIds, ownDomains: [...OWN_DOMAINS, mailbox.split("@")[1]], blockList });
        if (reason) {
          await logIntake({ route: "email", keyId, status: 200, outcome: `skipped:${reason}` });
          out.skipped[reason] = (out.skipped[reason] ?? 0) + 1;
          continue;
        }
        const f = emailToLead({ from, subject, body: bodyText(m.payload) });
        const r = await intakeLeadWithRetry({ source: "email", name: f.name, email: f.email, phone: f.phone, message: f.message, receivedAt });
        await logIntake({ route: "email", keyId, status: r.result === "created" ? 201 : 200, outcome: r.result, leadId: r.leadId });
        out[r.result]++;
      } catch (e) {
        out.errors++;
        console.error(`[Modusys] leads-email: ${id} failed:`, e instanceof Error ? e.message : e);
        // Not logged as seen: retried next run.
      }
    }
    return out;
  } finally {
    running = false;
  }
}
