import "server-only";
import type { LeadFile, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { deleteUploadIfUnused } from "./s3";

export type NewLeadFile = {
  leadId: string;
  type: string;
  name: string;
  key: string;
  sizeBytes: number;
  source: "upload" | "email";
  sourceRef?: string;
  uploadedById?: string;
  createdAt?: Date;
};

export function leadFileToMedia(
  f: Pick<LeadFile, "type" | "name" | "key" | "sizeBytes" | "uploadedById" | "createdAt">,
  customerId: string,
): Prisma.MediaAttachmentCreateManyInput {
  return {
    customerId,
    type: f.type,
    name: f.name,
    url: "",
    pathname: f.key,
    sizeBytes: f.sizeBytes,
    uploadedById: f.uploadedById,
    uploadedAt: f.createdAt,
  };
}

export async function addLeadFile(input: NewLeadFile, eventText?: string): Promise<LeadFile | null> {
  return prisma.$transaction(async (tx) => {
    const [lead] = await tx.$queryRaw<{ customerId: string | null }[]>`
      SELECT "customerId" FROM "Lead" WHERE "id" = ${input.leadId} AND "deletedAt" IS NULL FOR UPDATE`;
    if (!lead) return null;
    const file = await tx.leadFile.create({ data: input });
    if (lead.customerId) await tx.mediaAttachment.create({ data: leadFileToMedia(file, lead.customerId) });
    if (eventText) {
      await tx.leadEvent.create({ data: { leadId: input.leadId, kind: "file", text: eventText, userId: input.uploadedById ?? null } });
      await tx.lead.update({ where: { id: input.leadId }, data: { lastActivity: new Date() } });
    }
    return file;
  });
}

export async function removeLeadFile(leadId: string, fileId: string, userId: string): Promise<boolean> {
  const file = await prisma.leadFile.findFirst({ where: { id: fileId, leadId, lead: { deletedAt: null } } });
  if (!file) return false;
  await prisma.$transaction([
    prisma.leadFile.delete({ where: { id: file.id } }),
    prisma.leadEvent.create({ data: { leadId, kind: "file", text: `File removed: ${file.name}`, userId } }),
  ]);
  await deleteUploadIfUnused(file.key);
  return true;
}
