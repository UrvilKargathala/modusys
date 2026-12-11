export type VendorEnquiry = {
  id: string;
  externalId: string;
  submittedAt: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  state: string;
  category: string;
  company: string;
  supplies: string;
  gst: string;
  website: string;
  message: string;
  pageUrl: string;
};

const VENDOR_PREFIX = /^vendor\s*[–—-]\s*/i;

export function isVendorEnquiry(d: { tier?: string; inquiryType?: string }): boolean {
  return (d.tier ?? "").trim().toLowerCase() === "vendor" || VENDOR_PREFIX.test((d.inquiryType ?? "").trim());
}

export function vendorCategory(inquiryType: string): string {
  return inquiryType.trim().replace(VENDOR_PREFIX, "").trim();
}

export function parseVendorMessage(message: string): { company: string; supplies: string; gst: string; website: string; message: string } {
  const out = { company: "", supplies: "", gst: "", website: "", message: "" };
  const lines = message.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  for (; i < lines.length; i++) {
    const m = lines[i].match(/^(Company|Supplies|GST|Website):\s*(.*)$/i);
    if (!m) break;
    const key = m[1].toLowerCase() as "company" | "supplies" | "gst" | "website";
    out[key] = m[2].trim();
  }
  out.message = lines.slice(i).join("\n").trim();
  return out;
}
