import "server-only";
import { prisma } from "./prisma";
import { parseVendorMessage, vendorCategory, type VendorEnquiry } from "@shared/vendor-enquiry";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function listVendorEnquiries(): Promise<VendorEnquiry[]> {
  const rows = await prisma.websiteInquiry.findMany({ where: { outcome: "vendor" }, orderBy: { submittedAt: "desc" }, take: 1000 });
  return rows.map((r) => {
    const p = (r.rawPayload ?? {}) as Record<string, unknown>;
    const v = parseVendorMessage(str(p.message));
    return {
      id: r.id,
      externalId: r.externalId,
      submittedAt: r.submittedAt.toISOString(),
      name: str(p.name),
      phone: str(p.phone),
      email: str(p.email),
      city: str(p.city),
      state: str(p.state),
      category: vendorCategory(str(p.inquiryType)),
      ...v,
      pageUrl: str(p.pageUrl),
    };
  });
}
