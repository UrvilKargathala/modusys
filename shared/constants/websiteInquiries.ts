// THE FURN website contact form → CRM Leads tab (see shared/constants/leads.ts).
// The Tickets stage "website-inquiry" stays only for cards created before Leads.

// THE FURN's own WhatsApp line.
export const THEFURN_WHATSAPP_NUMBER = "919925618895";
export const THEFURN_WHATSAPP_DISPLAY = "+91 99256 18895";

// Click-to-chat link to a customer's own number, with a greeting filled in.
// Ten-digit numbers are treated as Indian (+91). Null when there is no usable number.
export function customerWhatsAppLink(phone: string, name: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const full = digits.length === 10 ? `91${digits}` : digits.length === 12 && digits.startsWith("91") ? digits : null;
  if (!full) return null;
  const first = name.trim().split(/\s+/)[0] || "";
  const text = `Hi ${first}, this is THE FURN. Thank you for getting in touch — when would be a good time to talk about your space?`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}
