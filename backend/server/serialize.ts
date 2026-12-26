import "server-only";
import { createHash } from "crypto";
import type { Customer, Architect, User, ArchitectPartner, Message, MediaAttachment, LeadFile, MessageReaction, Task, TaskFile, Service, ServiceFile, Vendor, PurchaseOrder, PurchaseOrderLine } from "@prisma/client";
import { asPoStatus, type VendorContact, type PoGroup, type GstMode, type PoMaterial } from "@shared/purchase-order";
import type { ArchitectSiteEngineer } from "@shared/models/architect";
import type { FileKind } from "@shared/file-types";
import { toDriveCopy } from "@shared/drive-copy";
import type { ServiceStatus } from "@shared/services";

export function serializeUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status,
    role: u.role,
    lastActive: u.lastActive.toISOString(),
    mustChangePassword: u.mustChangePassword,
    passwordUpdatedAt: u.passwordUpdatedAt?.toISOString(),
  };
}

export function serializeArchitect(a: Architect & { partners: ArchitectPartner[] }) {
  return {
    id: a.id,
    prefix: a.prefix,
    firstName: a.firstName,
    lastName: a.lastName,
    partners: a.partners.map((p) => ({ id: p.id, prefix: p.prefix, firstName: p.firstName, lastName: p.lastName, mobile: p.mobile })),
    siteEngineers: (a.siteEngineers as ArchitectSiteEngineer[] | null) ?? [],
    mobile: a.mobile,
    office: a.office,
    company: a.company,
    instagram: a.instagram,
    address: a.address,
    city: a.city,
    state: a.state,
    postcode: a.postcode,
    birthdayMonth: a.birthdayMonth,
    birthdayDay: a.birthdayDay,
    birthdayYear: a.birthdayYear,
    createdAt: a.createdAt.toISOString(),
    createdById: a.createdById ?? "",
    deleted: a.deletedAt !== null,
  };
}

export function serializeCustomer(c: Customer) {
  return {
    id: c.id,
    name: c.name,
    prefix: c.prefix,
    firstName: c.firstName,
    lastName: c.lastName,
    srNo: c.srNo,
    customerCode: c.customerCode,
    birthdayYear: c.birthdayYear,
    address: c.address,
    stage: c.stage,
    completedStages: c.completedStages,
    finalOfferLakh: c.finalOfferLakh,
    assignee: c.assignee,
    lastActivity: c.lastActivity.toISOString(),
    daysInStage: c.daysInStage,
    mobile: c.mobile,
    email: c.email,
    gst: c.gst,
    city: c.city,
    state: c.state,
    postcode: c.postcode,
    birthdayMonth: c.birthdayMonth,
    birthdayDay: c.birthdayDay,
    architectId: c.architectId ?? "",
    siteManagerId: c.siteManagerId ?? "",
    createdById: c.createdById ?? "",
    createdAt: c.createdAt.toISOString(),
  };
}

export type MessageWithReactions = Message & { reactions?: MessageReaction[] };

function groupReactions(reactions: MessageReaction[] | undefined, currentUserId: string) {
  if (!reactions || reactions.length === 0) return [];
  const byEmoji = new Map<string, string[]>();
  for (const r of reactions) {
    const list = byEmoji.get(r.emoji) ?? [];
    list.push(r.userId);
    byEmoji.set(r.emoji, list);
  }
  return [...byEmoji.entries()].map(([emoji, userIds]) => ({
    emoji,
    count: userIds.length,
    reactedByMe: userIds.includes(currentUserId),
    userIds,
  }));
}

type PhotoCols = {
  id: string;
  checkInPhotoUrl: string | null;
  checkOutPhotoUrl: string | null;
  checkInPhotoKey: string | null;
  checkOutPhotoKey: string | null;
};

export function withAttendancePhotos<T extends PhotoCols>(r: T) {
  return {
    ...r,
    checkInPhotoUrl: r.checkInPhotoKey ? `/api/files/att_${r.id}?side=checkIn` : null,
    checkOutPhotoUrl: r.checkOutPhotoKey ? `/api/files/att_${r.id}?side=checkOut` : null,
    checkInPhotoKey: undefined,
    checkOutPhotoKey: undefined,
  };
}

const messageImageUrl = (id: string, key: string, i: number) =>
  `/api/files/msg_${id}?i=${i}&v=${createHash("sha1").update(key).digest("hex").slice(0, 8)}`;

export function serializeMessage(m: MessageWithReactions, currentUserId: string) {
  const imageUrls = m.imageKeys.map((key, i) => messageImageUrl(m.id, key, i));
  return {
    id: m.id,
    customerId: m.customerId,
    kind: m.kind,
    senderId: m.senderId,
    text: m.text ?? undefined,
    mentionedUserIds: m.mentionedUserIds,
    audioUrl: m.audioKey ? `/api/files/msg_${m.id}` : undefined,
    durationSec: m.durationSec ?? undefined,
    imageUrl: imageUrls[0],
    imageName: m.imageName ?? undefined,
    imageUrls,
    imageNames: m.imageNames,
    pdfUrl: m.pdfKey ? `/api/files/msg_${m.id}` : undefined,
    pdfName: m.pdfName ?? undefined,
    pdfSize: m.pdfSize ?? undefined,
    replyToMessageId: m.replyToMessageId ?? undefined,
    replyToImageIndex: m.replyToImageIndex ?? undefined,
    starred: m.starredBy.includes(currentUserId),
    isForwarded: !!m.forwardedFromId,
    reactions: groupReactions(m.reactions, currentUserId),
    editedAt: m.editedAt?.toISOString(),
    createdAt: m.createdAt.toISOString(),
    status: "sent" as const,
  };
}

export function serializeMediaAttachment(m: MediaAttachment) {
  return {
    id: m.id,
    customerId: m.customerId,
    type: m.type as "image" | "video" | "document",
    name: m.name,
    url: `/api/files/media_${m.id}`,
    sizeBytes: m.sizeBytes,
    durationSec: m.durationSec ?? undefined,
    uploadedAt: m.uploadedAt.toISOString(),
    status: "done" as const,
  };
}

export function serializeLeadFile(f: LeadFile) {
  return {
    id: f.id,
    leadId: f.leadId,
    type: f.type as "image" | "document",
    name: f.name,
    url: `/api/files/lead_${f.id}`,
    sizeBytes: f.sizeBytes,
    source: f.source as "upload" | "email",
    uploadedById: f.uploadedById,
    createdAt: f.createdAt.toISOString(),
  };
}

export function serializeTask(t: Task & { files: (TaskFile & { project: { name: string } | null; driveJob: { status: string; lastError: string } | null })[] }) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    dueDate: t.dueDate,
    priority: t.priority,
    assigneeId: t.assigneeId,
    createdById: t.createdById,
    customerId: t.linkedCustomerId,
    completed: t.status === "completed",
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    completedAt: t.completedAt?.toISOString() ?? null,
    files: t.files.map((f) => ({
      id: f.id,
      type: f.type as FileKind,
      name: f.name,
      url: `/api/files/task_${f.id}`,
      sizeBytes: f.sizeBytes,
      uploadedById: f.uploadedById,
      docType: f.docType,
      product: f.product,
      projectName: f.project?.name ?? null,
      drive: toDriveCopy(f.driveJob),
      createdAt: f.createdAt.toISOString(),
    })),
  };
}

export function serializeService(s: Service & { files: ServiceFile[] }) {
  return {
    id: s.id,
    customerId: s.customerId,
    customerName: s.customerName,
    phone: s.phone,
    work: s.work,
    date: s.date,
    assigneeId: s.assigneeId,
    status: s.status as ServiceStatus,
    doneAt: s.doneAt?.toISOString() ?? null,
    createdById: s.createdById,
    createdAt: s.createdAt.toISOString(),
    files: s.files.map((f) => ({
      id: f.id,
      type: f.type as FileKind,
      name: f.name,
      url: `/api/files/service_${f.id}`,
      sizeBytes: f.sizeBytes,
      uploadedById: f.uploadedById,
      createdAt: f.createdAt.toISOString(),
    })),
  };
}

export function serializeVendor(v: Vendor) {
  return {
    id: v.id,
    name: v.name,
    address: v.address,
    city: v.city,
    state: v.state,
    gst: v.gst,
    code: v.code,
    contacts: (v.contacts as VendorContact[] | null) ?? [],
    emails: (v.emails as string[] | null) ?? [],
    kind: v.kind === "dealer" ? ("dealer" as const) : ("vendor" as const),
    category: v.category,
    area: v.area,
    salesPerson: v.salesPerson,
    createdAt: v.createdAt.toISOString(),
  };
}

export function serializePurchaseOrder(po: PurchaseOrder & { lines: PurchaseOrderLine[] }, vendorName = "") {
  return {
    id: po.id,
    poNumber: po.poNumber,
    poDate: po.poDate,
    requiredDate: po.requiredDate,
    vendorId: po.vendorId,
    vendorName,
    quoteId: po.quoteId,
    customerId: po.customerId,
    discountPct: po.discountPct,
    material: { shutterRawMaterial: "", otherRawMaterial: "", cabinetRawMaterial: "", cabinetOtherRawMaterial: "", internalColours: [], externalColours: [], cabinets: {}, ...((po.material as Partial<PoMaterial> | null) ?? {}) },
    gstMode: po.gstMode as GstMode,
    status: asPoStatus(po.status),
    roundOff: po.roundOff,
    remarks: po.remarks,
    createdAt: po.createdAt.toISOString(),
    lines: [...po.lines]
      .sort((a, b) => a.position - b.position)
      .map((l) => ({
        id: l.id,
        lineKey: l.lineKey || l.id,
        group: l.group as PoGroup,
        srNo: l.srNo,
        position: l.position,
        description: l.description,
        designType: l.designType,
        width: l.width,
        depth: l.depth,
        height: l.height,
        qty: l.qty,
        sqft: l.sqft,
        internalColour: l.internalColour,
        externalColour: l.externalColour,
        material: l.material,
        articleNo: l.articleNo,
        brand: l.brand,
        category: l.category,
        unit: l.unit,
        rate: l.rate,
        discountPct: l.discountPct,
        remarks: l.remarks,
        vendorId: l.vendorId,
      })),
  };
}
