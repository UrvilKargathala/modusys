import "server-only";
import { prisma } from "./prisma";
import { quoteNoReader } from "./quote-no";
import { serializeCustomer } from "./serialize";
import { getVirtualNotifications, type FeedTask, type VirtualNotification } from "@shared/notifications-feed";
import type { StatusKey } from "@shared/status";
import type { Customer } from "@shared/models/customer";

export async function liveNotifications(userId: string): Promise<VirtualNotification[]> {
  const [quotes, customers, tasks, users, quoteNo] = await Promise.all([
    prisma.quote.findMany({ where: { deletedAt: null }, select: { id: true, quoteNumber: true, status: true, updatedAt: true, customerId: true, productTypeId: true } }),
    prisma.customer.findMany({ where: { deletedAt: null } }),
    prisma.task.findMany({ where: { OR: [{ assigneeId: userId }, { createdById: userId }] } }),
    prisma.user.findMany({ select: { id: true, name: true } }),
    quoteNoReader(),
  ]);
  const custs = customers.map(serializeCustomer);
  const customerName = (id: string | null) => (id ? custs.find((c) => c.id === id)?.name ?? "" : "");
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? "Someone";
  const feedTasks: FeedTask[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    assigneeId: t.assigneeId,
    createdById: t.createdById,
    completed: t.status === "completed",
    createdAt: t.createdAt.toISOString(),
    completedAt: t.completedAt?.toISOString() ?? null,
    dueDate: t.dueDate || undefined,
  }));
  return getVirtualNotifications(
    quotes.map((q) => ({ ...q, quoteNumber: quoteNo(q), status: q.status as StatusKey, updatedAt: q.updatedAt.toISOString() })),
    custs.map((c) => ({ id: c.id, name: c.name, stage: c.stage as Customer["stage"], lastActivity: c.lastActivity })),
    customerName,
    feedTasks,
    userId,
    userName
  );
}
