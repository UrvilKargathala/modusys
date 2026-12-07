// Leads helpers for the phone: statuses, sources and wants come from shared/constants/leads.ts (the website's list).
import { leadStatuses, type LeadStatus } from '@shared/constants/leads';
import type { Lead } from '../api/leads';
import { colourOf } from './stages';

export function leadColour(status: string): { color: string; bg: string } {
  return colourOf(leadStatuses.find((s) => s.key === status)?.color ?? 'grey');
}

/** At New for more than 24 hours (the website's "New 24h+" flag). */
export function isStaleLead(lead: Pick<Lead, 'status' | 'statusAt'>, now = Date.now()): boolean {
  return lead.status === 'new' && now - new Date(lead.statusAt).getTime() > 24 * 3600_000;
}

export function matchesLead(lead: Lead, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const digits = q.replace(/\D/g, '');
  return (
    lead.name.toLowerCase().includes(q) ||
    lead.email.includes(q) ||
    lead.area.toLowerCase().includes(q) ||
    (digits.length >= 3 && lead.phoneKey.includes(digits))
  );
}

export function groupLeads(leads: Lead[]): { status: LeadStatus; label: string; data: Lead[] }[] {
  return leadStatuses
    .map((s) => ({ status: s.key, label: s.label, data: leads.filter((l) => l.status === s.key) }))
    .filter((g) => g.data.length > 0);
}

/** "2026-12-07T19:40" in IST, for the Received at field. */
export function istNowInput(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16);
}
