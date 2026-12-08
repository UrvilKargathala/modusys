import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./prisma";

// L6 (docs/LEADS_PLAN.md): keys other tools use on POST /api/leads.
// The key is shown once; only its sha256 is stored.
const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export async function createLeadApiKey(name: string, userId: string) {
  const key = `mlk_${randomBytes(24).toString("base64url")}`;
  const row = await prisma.leadApiKey.create({ data: { name, keyHash: hash(key), createdById: userId } });
  return { key, row: publicKey(row) };
}

export async function listLeadApiKeys() {
  const rows = await prisma.leadApiKey.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map(publicKey);
}

export async function revokeLeadApiKey(id: string) {
  const row = await prisma.leadApiKey.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
  return row.count > 0;
}

/** The live key row for a raw key, or null (missing, wrong or revoked). Marks it used. */
export async function verifyLeadApiKey(raw: string | null) {
  if (!raw || !raw.startsWith("mlk_") || raw.length > 100) return null;
  const row = await prisma.leadApiKey.findUnique({ where: { keyHash: hash(raw) } });
  if (!row || row.revokedAt) return null;
  void prisma.leadApiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  return row;
}

function publicKey(r: { id: string; name: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null }) {
  return { id: r.id, name: r.name, createdAt: r.createdAt, lastUsedAt: r.lastUsedAt, revokedAt: r.revokedAt };
}
