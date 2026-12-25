import "server-only";
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { prisma } from "./prisma";
import { intakeLeadWithRetry, logIntake } from "./leads";
import { addLeadFile } from "./lead-files";
import { deleteKey, newKey, putServerFile } from "./s3";
import { emailSkipReason, emailToLead, htmlToText, pickMailFiles, type MailHeaders, type MailPart } from "@shared/leads-email";
import { fileKind } from "@shared/file-types";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const OWN_DOMAINS = ["thefurn.co"];
const MAX_PER_RUN = 50;
const MAX_FILE_MAILS_PER_RUN = 10;
const MAX_FILE_TRIES = 5;
const FILES_ROUTE = "email-files";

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

type FullMessage = { id: string; internalDate: string; labelIds?: string[]; payload: MailPart };

const decode = (d?: string) => (d ? Buffer.from(d, "base64url").toString("utf8") : "");

function bodyText(p: MailPart): string {
  const plain: string[] = [];
  const html: string[] = [];
  const walk = (x: MailPart) => {
    if (x.filename) return;
    if (x.mimeType === "text/plain") plain.push(decode(x.body?.data));
    else if (x.mimeType === "text/html") html.push(decode(x.body?.data));
    x.parts?.forEach(walk);
  };
  walk(p);
  return plain.join("\n").trim() || htmlToText(html.join("\n"));
}

export type EmailPollResult = { looked: number; created: number; merged: number; files: number; skipped: Record<string, number>; errors: number; note?: string };

async function saveEmailFiles(token: string, messageId: string, leadId: string): Promise<number> {
  const lead = await prisma.lead.findFirst({ where: { id: leadId, deletedAt: null }, select: { id: true } });
  if (!lead) return 0;
  const m = await gmail<FullMessage>(token, `/messages/${messageId}?format=full`);
  const { files, notSaved } = pickMailFiles(m.payload);
  if (!files.length && !notSaved.length) return 0;
  const receivedAt = new Date(Number(m.internalDate));

  for (const f of files) {
    const sourceRef = `gmail:${messageId}:${f.index}`;
    if (await prisma.leadFile.count({ where: { sourceRef } })) continue;
    const data = f.data ?? (await gmail<{ data: string }>(token, `/messages/${messageId}/attachments/${f.attachmentId}`)).data;
    const bytes = Buffer.from(data, "base64url");
    const key = newKey("leads", leadId, f.name);
    await putServerFile(key, bytes, f.mime);
    try {
      const saved = await addLeadFile({ leadId, type: fileKind(f.mime), name: f.name, key, sizeBytes: bytes.length, source: "email", sourceRef, createdAt: receivedAt });
      if (!saved) throw new Error("Lead was deleted");
    } catch (e) {
      await deleteKey(key).catch(() => {});
      throw e;
    }
  }

  const text = [
    files.length && `Files from email: ${files.map((f) => f.name).join(", ")}`,
    notSaved.length && `Not saved, open the email in Gmail: ${notSaved.join(", ")}`,
  ].filter(Boolean).join("\n");
  await prisma.leadEvent.create({ data: { leadId, kind: "file", source: "email", text, createdAt: receivedAt } });
  return files.length;
}

async function pollEmailFiles(token: string, ids: string[], out: EmailPollResult) {
  const keyIds = ids.map((i) => `gmail:${i}`);
  const [mails, tries] = await Promise.all([
    prisma.leadIntakeLog.findMany({ where: { route: "email", keyId: { in: keyIds }, leadId: { not: null } }, select: { keyId: true, leadId: true }, orderBy: { createdAt: "asc" } }),
    prisma.leadIntakeLog.findMany({ where: { route: FILES_ROUTE, keyId: { in: keyIds } }, select: { keyId: true, status: true } }),
  ]);
  const settled = (keyId: string) => {
    const mine = tries.filter((t) => t.keyId === keyId);
    return mine.some((t) => t.status === 200) || mine.length >= MAX_FILE_TRIES;
  };
  const todo = mails.filter((m) => !settled(m.keyId!)).slice(0, MAX_FILE_MAILS_PER_RUN);
  for (const { keyId, leadId } of todo) {
    try {
      const saved = await saveEmailFiles(token, keyId!.slice("gmail:".length), leadId!);
      out.files += saved;
      await logIntake({ route: FILES_ROUTE, keyId, status: 200, outcome: `saved:${saved}`, leadId });
    } catch (e) {
      out.errors++;
      console.error(`[Modusys] leads-email: files of ${keyId} failed:`, e instanceof Error ? e.message : e);
      await logIntake({ route: FILES_ROUTE, keyId, status: 500, outcome: "failed", leadId });
    }
  }
}

let running = false;

export async function pollEmailLeads(): Promise<EmailPollResult> {
  const out: EmailPollResult = { looked: 0, created: 0, merged: 0, files: 0, skipped: {}, errors: 0 };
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
    const todo = ids.filter((i) => !seen.has(`gmail:${i}`)).reverse().slice(0, MAX_PER_RUN);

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
      }
    }
    await pollEmailFiles(token, ids, out);
    return out;
  } finally {
    running = false;
  }
}
