import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { wantsFromInquiryType } from "@shared/constants/leads";
import { intakeLeadWithRetry } from "./leads";

// Signature = hex HMAC-SHA256 of `${timestamp}.${rawBody}` with THEFURN_WEBHOOK_SECRET.
// The website sends X-TheFurn-Timestamp (unix ms) and X-TheFurn-Signature.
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

export type IngestResult = { leadId: string; outcome: "created" | "merged" | "duplicate" };

/**
 * One website submission → the Leads tab (Source = Website). Safe to call
 * again with the same externalId: the receipt row is claimed first, so a
 * retry returns the first result instead of adding a repeat contact.
 */
export async function ingestTheFurnInquiry(d: TheFurnInquiry, raw: unknown): Promise<IngestResult> {
  const phoneNormalized = normalizePhone(d.phone);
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
    // Free the externalId so the website's retry can try again.
    await prisma.websiteInquiry.delete({ where: { id: receiptId } }).catch(() => {});
    throw e;
  }
}
