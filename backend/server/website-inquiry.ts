import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { wantsFromInquiryType } from "@shared/constants/leads";
import { intakeLeadWithRetry } from "./leads";
import { pushToUsers } from "./push";
import { isVendorEnquiry, parseVendorMessage, vendorCategory } from "@shared/vendor-enquiry";

const MAX_SKEW_MS = 5 * 60_000;

export function verifyTheFurnSignature(rawBody: string, timestamp: string | null, signature: string | null): boolean {
  const secret = process.env.THEFURN_WEBHOOK_SECRET;
  if (!secret || secret.length < 32 || !timestamp || !signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > MAX_SKEW_MS) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
  const given = Buffer.from(signature, "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-10);
}

export type TheFurnInquiry = {
  externalId: string;
  submittedAt: string;
  name: string;
  phone: string;
  email: string;
  state: string;
  city: string;
  inquiryType: string;
  budgetLabel: string;
  tier: string;
  message: string;
  pageUrl: string;
};

export type IngestResult = { leadId: string; outcome: "created" | "merged" | "duplicate" | "vendor" };

async function notifyVendorEnquiry(d: TheFurnInquiry) {
  const admins = await prisma.user.findMany({ where: { role: "super-admin", status: "active" }, select: { id: true } });
  if (!admins.length) return;
  const v = parseVendorMessage(d.message);
  const who = v.company || d.name;
  const category = vendorCategory(d.inquiryType);
  const rows = admins.map((a) => ({
    userId: a.id,
    type: "vendor-enquiry",
    relatedTaskId: "/crm?tab=vendors",
    message: `New vendor enquiry: ${who}${category ? ` – ${category}` : ""}${d.city ? ` (${d.city})` : ""}`.slice(0, 300),
  }));
  await prisma.notification.createMany({ data: rows });
  pushToUsers(rows);
}

export async function ingestTheFurnInquiry(d: TheFurnInquiry, raw: unknown): Promise<IngestResult> {
  const phoneNormalized = normalizePhone(d.phone);
  if (isVendorEnquiry(d)) {
    try {
      await prisma.websiteInquiry.create({
        data: { externalId: d.externalId, phoneNormalized, rawPayload: raw as Prisma.InputJsonValue, submittedAt: new Date(d.submittedAt), customerId: "", outcome: "vendor" },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { leadId: "", outcome: "duplicate" };
      throw e;
    }
    await notifyVendorEnquiry(d).catch(() => {});
    return { leadId: "", outcome: "vendor" };
  }
  let receiptId: string;
  try {
    const r = await prisma.websiteInquiry.create({
      data: { externalId: d.externalId, phoneNormalized, rawPayload: raw as Prisma.InputJsonValue, submittedAt: new Date(d.submittedAt), customerId: "", outcome: "pending" },
      select: { id: true },
    });
    receiptId = r.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const row = await prisma.websiteInquiry.findUnique({ where: { externalId: d.externalId }, select: { leadId: true, customerId: true } });
      return { leadId: row?.leadId ?? row?.customerId ?? "", outcome: "duplicate" };
    }
    throw e;
  }

  try {
    const message = [
      d.message,
      d.budgetLabel && `Budget: ${d.budgetLabel}${d.tier ? ` (${d.tier})` : ""}`,
      d.inquiryType && `Looking for: ${d.inquiryType}`,
      d.pageUrl && `Page: ${d.pageUrl}`,
    ].filter(Boolean).join("\n");
    const r = await intakeLeadWithRetry({
      source: "website",
      name: d.name,
      phone: d.phone,
      email: d.email,
      area: [d.city, d.state].filter(Boolean).join(", "),
      wants: wantsFromInquiryType(d.inquiryType),
      message,
      receivedAt: new Date(d.submittedAt),
    });
    await prisma.websiteInquiry.update({ where: { id: receiptId }, data: { leadId: r.leadId, outcome: r.result } });
    return { leadId: r.leadId, outcome: r.result };
  } catch (e) {
    await prisma.websiteInquiry.delete({ where: { id: receiptId } }).catch(() => {});
    throw e;
  }
}
