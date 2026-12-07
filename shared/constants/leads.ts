// Leads tab (docs/LEADS_PLAN.md). Shared by the website, the server and the
// phone app, so every place uses the same keys, labels and colours.
import type { PipelineStageColor } from "./pipelineStages";

export type LeadStatus = "new" | "contacted" | "visit-booked" | "visited" | "quoted" | "advance-paid" | "lost";

export const leadStatuses: { key: LeadStatus; label: string; color: PipelineStageColor }[] = [
  { key: "new", label: "New", color: "info" },
  { key: "contacted", label: "Contacted", color: "secondary" },
  { key: "visit-booked", label: "Studio visit booked", color: "purple" },
  { key: "visited", label: "Visited", color: "indigo" },
  { key: "quoted", label: "Quoted", color: "primary" },
  { key: "advance-paid", label: "Advance paid", color: "success" },
  { key: "lost", label: "Lost", color: "error" },
];
export const leadStatusKeys = leadStatuses.map((s) => s.key);
export const leadStatusLabel = (k: string) => leadStatuses.find((s) => s.key === k)?.label ?? k;

export type LeadSource =
  | "website" | "email" | "phone-call" | "whatsapp" | "instagram" | "google-profile" | "walk-in" | "referral" | "other";

export const leadSources: { key: LeadSource; label: string }[] = [
  { key: "website", label: "Website" },
  { key: "email", label: "Email" },
  { key: "phone-call", label: "Phone call" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "instagram", label: "Instagram" },
  { key: "google-profile", label: "Google profile" },
  { key: "walk-in", label: "Walk-in" },
  { key: "referral", label: "Referral" },
  { key: "other", label: "Other" },
];
export const leadSourceKeys = leadSources.map((s) => s.key);
export const leadSourceLabel = (k: string) => leadSources.find((s) => s.key === k)?.label ?? k;

export const leadWants: { key: string; label: string }[] = [
  { key: "kitchen", label: "Kitchen" },
  { key: "wardrobe", label: "Wardrobe" },
  { key: "whole-home", label: "Whole home" },
  { key: "tv-unit", label: "TV unit" },
  { key: "storage-other", label: "Storage / other" },
];
export const leadWantKeys = leadWants.map((w) => w.key);
export const leadWantLabel = (k: string) => leadWants.find((w) => w.key === k)?.label ?? k;

export const leadLostReasons: { key: string; label: string }[] = [
  { key: "budget", label: "Budget" },
  { key: "timing", label: "Timing" },
  { key: "chose-another", label: "Chose another" },
  { key: "no-response", label: "No response" },
  { key: "not-a-fit", label: "Not a fit" },
];
export const leadLostReasonKeys = leadLostReasons.map((r) => r.key);
export const leadLostReasonLabel = (k: string) => leadLostReasons.find((r) => r.key === k)?.label ?? k;

/**
 * Spec §3: strip spaces, dashes, brackets; drop a leading 0; add +91 to a
 * 10-digit Indian number. Returns "" when there is no usable number.
 */
export function normalizeLeadPhone(raw: string): string {
  let d = raw.replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("+")) {
    const digits = d.slice(1).replace(/\D/g, "");
    return digits.length >= 8 ? `+${digits}` : "";
  }
  d = d.replace(/\D/g, "");
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length === 10) return `+91${d}`;
  if (d.length === 12 && d.startsWith("91")) return `+${d}`;
  return d.length >= 8 ? `+${d}` : "";
}

/** Last 10 digits: the duplicate-check key. "" when fewer than 10 digits. */
export function leadPhoneKey(raw: string): string {
  const d = raw.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : "";
}

/** Map the website's "Looking for" choice to the What-they-want chips. */
export function wantsFromInquiryType(type: string): string[] {
  const t = type.toLowerCase();
  if (!t) return [];
  if (t.includes("kitchen")) return ["kitchen"];
  if (t.includes("wardrobe")) return ["wardrobe"];
  if (t.includes("whole") || t.includes("home") || t.includes("interior")) return ["whole-home"];
  if (t.includes("tv")) return ["tv-unit"];
  return ["storage-other"];
}
