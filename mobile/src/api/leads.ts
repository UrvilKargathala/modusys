// Leads (docs/LEADS_PLAN.md, L8): the same /api/leads endpoints the website's Leads tab uses.
import { api } from './client';

export type LeadEvent = {
  id: string;
  kind: string;
  fromStatus: string;
  toStatus: string;
  source: string;
  text: string;
  userId: string | null;
  createdAt: string;
};

export type Lead = {
  id: string;
  source: string;
  name: string;
  phone: string;
  phoneKey: string;
  email: string;
  area: string;
  wants: string[];
  message: string;
  receivedAt: string;
  status: string;
  statusAt: string;
  ownerId: string | null;
  lostReason: string;
  repeatCount: number;
  previousLeadId: string | null;
  customerId: string | null;
  lastActivity: string;
  events?: LeadEvent[];
};

export type LeadPatch = Partial<Pick<Lead, 'status' | 'ownerId' | 'lostReason' | 'name' | 'area' | 'message'>>;

export type QuickAddInput = {
  source: string;
  phone: string;
  name: string;
  area: string;
  wants: string[];
  message: string;
  receivedAt: string;
  mergeIntoId?: string;
};

export async function listLeads(): Promise<Lead[]> {
  return (await api<{ leads: Lead[] }>('/api/leads')).leads;
}

export async function getLead(id: string): Promise<Lead> {
  return (await api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(id)}`)).lead;
}

export async function updateLead(id: string, patch: LeadPatch): Promise<Lead> {
  return (await api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch })).lead;
}

export function addLeadNote(id: string, text: string) {
  return api<unknown>(`/api/leads/${encodeURIComponent(id)}/notes`, { method: 'POST', body: { text } });
}

export function moveLeadToTicket(id: string) {
  return api<{ customerId: string }>(`/api/leads/${encodeURIComponent(id)}/move-to-ticket`, { method: 'POST' });
}

export function quickAddLead(input: QuickAddInput) {
  return api<{ lead: Lead; result: 'created' | 'merged' }>('/api/leads', { method: 'POST', body: input });
}
