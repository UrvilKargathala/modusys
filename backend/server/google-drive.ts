import "server-only";
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { getObject } from "./s3";

const SCOPE = "https://www.googleapis.com/auth/drive";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const DRIVES = "https://www.googleapis.com/drive/v3/drives";
const FOLDER = "application/vnd.google-apps.folder";
const CHUNK = 8 * 1024 * 1024;
const CALL_MS = 30_000;
const UPLOAD_MS = 120_000;

type Key = { client_email: string; private_key: string };
export type DriveFile = { id: string; name: string; trashed?: boolean; explicitlyTrashed?: boolean; parents?: string[]; appProperties?: Record<string, string> };

class DriveError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const NOT_SENT = ["ETIMEDOUT", "ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"];

async function send(url: string, ms: number, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
    } catch (e) {
      const code = (e as { cause?: { code?: string } })?.cause?.code ?? "";
      if (attempt >= 5 || !NOT_SENT.includes(code)) throw e;
      await new Promise((r) => setTimeout(r, 300 * attempt));
    }
  }
}

export const driveId = () => process.env.DRIVE_SHARED_DRIVE_ID?.trim() ?? "";
export const driveReady = () => Boolean(driveId() && (process.env.DRIVE_KEY_JSON || process.env.DRIVE_KEY_FILE));

function loadKey(): Key {
  let raw = process.env.DRIVE_KEY_JSON?.trim();
  if (!raw && process.env.DRIVE_KEY_FILE) raw = readFileSync(process.env.DRIVE_KEY_FILE, "utf8");
  if (!raw) throw new Error("Drive key is not set");
  if (!raw.startsWith("{")) raw = Buffer.from(raw, "base64").toString("utf8");
  return JSON.parse(raw) as Key;
}

let cached: { token: string; exp: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const key = loadKey();
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: key.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(key.private_key).toString("base64url");
  const res = await send(TOKEN_URL, CALL_MS, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  const j = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!j.access_token) throw new Error(`Drive sign-in failed (${res.status} ${j.error ?? ""})`);
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return j.access_token;
}

async function call<T>(method: string, url: string, params: Record<string, string>, body?: object): Promise<T> {
  const res = await send(`${url}?${new URLSearchParams({ supportsAllDrives: "true", ...params })}`, CALL_MS, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new DriveError(`Drive ${method} failed (${res.status} ${j?.error?.message ?? ""})`, res.status);
  }
  return (await res.json()) as T;
}

const quote = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

async function search(q: string): Promise<DriveFile[]> {
  const found: DriveFile[] = [];
  let pageToken = "";
  do {
    const page = await call<{ files: DriveFile[]; nextPageToken?: string }>("GET", API, {
      q,
      corpora: "drive",
      driveId: driveId(),
      includeItemsFromAllDrives: "true",
      orderBy: "createdTime",
      pageSize: "1000",
      fields: "nextPageToken,files(id,name,parents,appProperties,explicitlyTrashed)",
      ...(pageToken ? { pageToken } : {}),
    });
    found.push(...page.files.filter((f) => !f.explicitlyTrashed));
    pageToken = page.nextPageToken ?? "";
  } while (pageToken);
  return found;
}

export const listFolder = (parent: string) => search(`${quote(parent)} in parents`);

export async function findFolder(parent: string, name: string): Promise<DriveFile | null> {
  const [first] = await search(`${quote(parent)} in parents and mimeType = '${FOLDER}' and name = ${quote(name)}`);
  return first ?? null;
}

export const listFolders = (parent: string) => search(`${quote(parent)} in parents and mimeType = '${FOLDER}'`);

export async function findFolderByProperty(key: string, value: string): Promise<DriveFile | null> {
  const [first] = await search(`mimeType = '${FOLDER}' and appProperties has { key=${quote(key)} and value=${quote(value)} }`);
  return first ?? null;
}

export const createFolder = (parent: string, name: string, appProperties?: Record<string, string>) =>
  call<DriveFile>("POST", API, { fields: "id,name,parents,appProperties" }, { name, mimeType: FOLDER, parents: [parent], appProperties });

export const ensureFolder = async (parent: string, name: string) => (await findFolder(parent, name)) ?? createFolder(parent, name);

export const getFile = (id: string) =>
  call<DriveFile>("GET", `${API}/${id}`, { fields: "id,name,parents,trashed" }).catch((e: unknown) => {
    if (e instanceof DriveError && e.status === 404) return null;
    throw e;
  });

let checkedDrive = "";

export async function assertRightDrive() {
  if (checkedDrive === driveId()) return;
  const live = new URL(process.env.DATABASE_URL ?? "").pathname.includes("production");
  if (!live) {
    const { name } = await call<{ name: string }>("GET", `${DRIVES}/${driveId()}`, { fields: "name" });
    if (!/test/i.test(name)) throw new Error(`only the live site may use the shared drive "${name}"`);
  }
  checkedDrive = driveId();
}

export const moveFile = (id: string, from: string[], to: string) =>
  call<DriveFile>("PATCH", `${API}/${id}`, { addParents: to, removeParents: from.join(","), fields: "id,name,parents" }, {});

export const renameFile = (id: string, name: string) => call<DriveFile>("PATCH", `${API}/${id}`, { fields: "id,name" }, { name });

export async function uploadFromStorage(
  parent: string,
  name: string,
  key: string,
  size: number,
  mimeType: string,
  appProperties: Record<string, string>,
): Promise<DriveFile> {
  const start = await send(`${UPLOAD}?uploadType=resumable&supportsAllDrives=true&fields=id,name,parents`, CALL_MS, {
    method: "POST",
    headers: {
      authorization: `Bearer ${await accessToken()}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-type": mimeType,
      "x-upload-content-length": String(size),
    },
    body: JSON.stringify({ name, parents: [parent], appProperties }),
  });
  const session = start.headers.get("location");
  if (!start.ok || !session) throw new Error(`Drive upload could not start (${start.status})`);

  let from = 0;
  do {
    const to = Math.min(from + CHUNK, size) - 1;
    const part = size === 0 ? new Uint8Array() : await (await getObject(key, `bytes=${from}-${to}`)).Body!.transformToByteArray();
    const res = await send(session, UPLOAD_MS, {
      method: "PUT",
      headers: size === 0 ? {} : { "content-range": `bytes ${from}-${to}/${size}` },
      body: Buffer.from(part),
    });
    if (res.ok) return (await res.json()) as DriveFile;
    if (res.status !== 308) throw new Error(`Drive upload failed (${res.status})`);
    const saved = res.headers.get("range")?.match(/-(\d+)$/);
    const next = saved ? Number(saved[1]) + 1 : 0;
    if (next <= from) throw new Error("Drive upload stopped making progress");
    from = next;
  } while (from < size);
  throw new Error("Drive upload did not finish");
}
