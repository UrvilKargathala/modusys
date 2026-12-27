import "server-only";
import type { Prisma, ServiceFile } from "@prisma/client";
import { prisma } from "./prisma";
import { deleteUploadIfUnused } from "./s3";
import { addToGallery, readUploads, type NewFile } from "./uploads";
import { pushToUsers } from "./push";
import { PICK_CUSTOMER, type ServiceInput } from "@shared/services";

export const SERVICE_WITH_FILES = { files: { orderBy: { createdAt: "asc" } } } satisfies Prisma.ServiceInclude;

export const readServiceUploads = (input: unknown, userId: string) =>
  readUploads(input, userId, "services", (keys) => prisma.serviceFile.count({ where: { key: { in: keys } } }));

export const findService = (id: string) => prisma.service.findFirst({ where: { id, deletedAt: null } });

export async function serviceData(input: ServiceInput, before?: { customerId: string | null; assigneeId: string | null }) {
  const [customer, assignee] = await Promise.all([
    input.customerId
      ? prisma.customer.findFirst({
          where: { id: input.customerId, ...(before?.customerId === input.customerId ? {} : { deletedAt: null }) },
          select: { id: true, name: true, mobile: true },
        })
      : null,
    prisma.user.findUnique({ where: { id: input.assigneeId }, select: { id: true } }),
  ]);
  if (input.customerId && !customer) return { error: "Customer not found" } as const;
  if (!customer && (!before || before.customerId)) return { error: PICK_CUSTOMER } as const;
  if (!assignee) return { error: "Assigned person not found" } as const;
  return {
    data: {
      ...(customer && { customerId: customer.id, customerName: customer.name, phone: customer.mobile }),
      work: input.work,
      date: input.date,
      assigneeId: assignee.id,
    },
  } as const;
}

export const statusData = (status: ServiceInput["status"], before?: string) =>
  status === before ? {} : { status, doneAt: status === "done" ? new Date() : null };

export async function createService(data: Omit<Prisma.ServiceUncheckedCreateInput, "files">, files: NewFile[]) {
  return prisma.$transaction(async (tx) => {
    const service = await tx.service.create({ data: { ...data, files: { create: files } }, include: SERVICE_WITH_FILES });
    if (service.customerId) await addToGallery(tx, service.customerId, service.files);
    return service;
  });
}

export async function updateService(id: string, data: Prisma.ServiceUncheckedUpdateInput) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Service" WHERE "id" = ${id} FOR UPDATE`;
    const service = await tx.service.update({ where: { id }, data, include: SERVICE_WITH_FILES });
    if (service.customerId && data.customerId !== undefined) await addToGallery(tx, service.customerId, service.files);
    return service;
  });
}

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
