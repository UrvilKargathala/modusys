import "server-only";
import { prisma } from "./prisma";

export const QUOTE_BIN_ROLES = ["super-admin", "admin"];

export const BIN_RECENT_DAYS = 30;

export async function reservedQuoteNumbers() {
  const rows = await prisma.quote.findMany({
    where: { deletedAt: { not: null } },
    select: { id: true, quoteNumber: true, customerId: true, createdAt: true, date: true },
  });
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function deletedQuotes(includeOlder: boolean) {
  const since = new Date(Date.now() - BIN_RECENT_DAYS * 24 * 60 * 60 * 1000);
  const [rows, reserved, olderCount] = await Promise.all([
    prisma.quote.findMany({
      where: { deletedAt: includeOlder ? { not: null } : { gte: since } },
      orderBy: { deletedAt: "desc" },
    }),
    reservedQuoteNumbers(),
    includeOlder ? Promise.resolve(0) : prisma.quote.count({ where: { deletedAt: { lt: since } } }),
  ]);
  const deleterIds = [...new Set(rows.map((r) => r.deletedById).filter((x): x is string => !!x))];
  const users = deleterIds.length
    ? await prisma.user.findMany({ where: { id: { in: deleterIds } }, select: { id: true, name: true } })
    : [];
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  return {
    quotes: rows.map((q) => ({
      ...q,
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
      deletedAt: q.deletedAt!.toISOString(),
      deletedByName: q.deletedById ? nameOf.get(q.deletedById) ?? "Unknown" : "Unknown",
    })),
    reserved,
    olderCount,
  };
}
