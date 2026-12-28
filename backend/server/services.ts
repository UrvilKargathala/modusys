import "server-only";
import type { Prisma, ServiceFile } from "@prisma/client";
import { prisma } from "./prisma";
import { deleteUploadIfUnused } from "./s3";
import { addToGallery, readUploads, type NewFile } from "./uploads";
import { pushToUsers } from "./push";
import type { ServiceInput } from "@shared/services";

export const SERVICE_WITH_FILES = { files: { orderBy: { createdAt: "asc" } } } satisfies Prisma.ServiceInclude;

export const readServiceUploads = (input: unknown, userId: string) =>
  readUploads(input, userId, "services", (keys) => prisma.serviceFile.count({ where: { key: { in: keys } } }));

export const findService = (id: string) => prisma.service.findFirst({ where: { id, deletedAt: null } });

export async function serviceData(input: ServiceInput, before?: { customerId: string | null; customerName: string }) {
  const assignee = await prisma.user.findUnique({ where: { id: input.assigneeId }, select: { id: true } });
  if (!assignee) return { error: "Assigned person not found" } as const;
  const unlink = before?.customerId && before.customerName !== input.customerName;
  return {
    data: {
      customerName: input.customerName,
      ...(unlink && { customerId: null, phone: "" }),
      work: input.work,
      date: input.date,
      assigneeId: assignee.id,
    },
  } as const;
}

export const statusData = (status: ServiceInput["status"], before?: string) =>
  status === before ? {} : { status, doneAt: status === "done" ? new Date() : null };

export const createService = (data: Omit<Prisma.ServiceUncheckedCreateInput, "files">, files: NewFile[]) =>
  prisma.service.create({ data: { ...data, files: { create: files } }, include: SERVICE_WITH_FILES });

export const updateService = (id: string, data: Prisma.ServiceUncheckedUpdateInput) =>
  prisma.service.update({ where: { id }, data, include: SERVICE_WITH_FILES });

export async function addServiceFiles(id: string, files: NewFile[]) {
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<{ customerId: string | null }[]>`
      SELECT "customerId" FROM "Service" WHERE "id" = ${id} AND "deletedAt" IS NULL FOR UPDATE`;
    if (!row) return null;
    await tx.serviceFile.createMany({ data: files.map((f) => ({ ...f, serviceId: id })) });
    if (row.customerId) await addToGallery(tx, row.customerId, files);
    return tx.service.findUniqueOrThrow({ where: { id }, include: SERVICE_WITH_FILES });
  });
}

export async function removeServiceFile(file: Pick<ServiceFile, "id" | "key">) {
  await prisma.serviceFile.delete({ where: { id: file.id } });
  await deleteUploadIfUnused(file.key);
}

export async function alertAssignee(service: { id: string; assigneeId: string | null; customerName: string; work: string }, actor: { id: string; name: string }) {
  if (!service.assigneeId || service.assigneeId === actor.id) return;
  const work = service.work.length > 60 ? `${service.work.slice(0, 60).trimEnd()}…` : service.work;
  const n = await prisma.notification.create({
    data: {
      userId: service.assigneeId,
      type: "service-assigned",
      relatedTaskId: `/crm?tab=services&service=${service.id}`,
      message: `${actor.name} gave you a service for ${service.customerName}: "${work}"`,
    },
  });
  pushToUsers([n]);
}
