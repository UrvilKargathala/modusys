export const THEFURN_WHATSAPP_NUMBER = "919925618895";
export const THEFURN_WHATSAPP_DISPLAY = "+91 99256 18895";

export function customerWhatsAppLink(phone: string, name: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const full = digits.length === 10 ? `91${digits}` : digits.length === 12 && digits.startsWith("91") ? digits : null;
  if (!full) return null;
  const first = name.trim().split(/\s+/)[0] || "";
  const text = `Hi ${first}, this is THE FURN. Thank you for getting in touch — when would be a good time to talk about your space?`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}
