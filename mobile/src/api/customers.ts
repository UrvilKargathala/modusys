import type { CustomStageRow } from '../lib/stages';
import { api } from './client';

export type Customer = {
  id: string;
  name: string;
  prefix: string;
  firstName: string;
  lastName: string;
  srNo: number;
  customerCode: string;
  address: string;
  stage: string;
  finalOfferLakh: number | null;
  assignee: string;
  lastActivity: string;
  daysInStage: number;
  mobile: string;
  email: string;
  gst: string;
  city: string;
  state: string;
  postcode: string;
  birthdayMonth: string;
  birthdayDay: string;
  birthdayYear: string;
  architectId: string;
  completedStages?: string[];
  siteManagerId: string;
  createdById: string;
  createdAt: string;
};

export type Architect = {
  id: string;
  prefix: string;
  firstName: string;
  lastName: string;
  company?: string;
  mobile?: string;
  office?: string;
  instagram?: string;
  address?: string;
  city?: string;
  state?: string;
  postcode?: string;
  birthdayMonth?: string;
  birthdayDay?: string;
  birthdayYear?: string;
};
export type OrgUser = { id: string; name: string; status: string; role: string };

export function listCustomers() {
  return api<Customer[]>('/api/customers');
}

export function getCustomer(id: string) {
  return api<Customer>(`/api/customers/${encodeURIComponent(id)}`);
}

export function listCustomStages() {
  return api<{ stages: CustomStageRow[] }>('/api/pipeline-stages');
}

export function listArchitects() {
  return api<Architect[]>('/api/architects');
}

export function listUsers() {
  return api<OrgUser[]>('/api/users');
}

export type CustomerInput = {
  prefix: string;
  firstName: string;
  lastName: string;
  customerCode: string;
  mobile: string;
  email: string;
  gst: string;
  address: string;
  city: string;
  state: string;
  postcode: string;
  birthdayMonth: string;
  birthdayDay: string;
  birthdayYear: string;
  architectId: string;
};

export function createCustomer(input: CustomerInput & { createdById: string }) {
  return api<Customer>('/api/customers', { body: input });
}

export function setStageDone(c: Pick<Customer, 'id' | 'stage' | 'completedStages'>, done: boolean) {
  const current = c.completedStages ?? [];
  const completedStages = done ? [...new Set([...current, c.stage])] : current.filter((s) => s !== c.stage);
  return api<Customer>(`/api/customers/${encodeURIComponent(c.id)}`, { method: 'PATCH', body: { completedStages } });
}

export function updateCustomer(id: string, fields: Partial<CustomerInput>) {
  return api<Customer>(`/api/customers/${encodeURIComponent(id)}`, { method: 'PATCH', body: fields });
}

export async function changeStage(id: string, stage: string, stageLabel: string) {
  const updated = await api<Customer>(`/api/customers/${encodeURIComponent(id)}`, { method: 'PATCH', body: { stage } });
  await api<unknown>(`/api/customers/${encodeURIComponent(id)}/messages`, { body: { kind: 'system', text: `Stage changed to ${stageLabel}` } }).catch(() => undefined);
  return updated;
}

export type ArchitectInput = { prefix: string; firstName: string; lastName: string; mobile: string; company: string };

export function createArchitect(input: ArchitectInput & Partial<ArchitectFields> & { createdById: string }) {
  return api<Architect>('/api/architects', { body: input });
}

export type ArchitectFields = ArchitectInput & {
  office: string;
  instagram: string;
  address: string;
  city: string;
  state: string;
  postcode: string;
  birthdayMonth: string;
  birthdayDay: string;
  birthdayYear: string;
};

export function updateArchitect(id: string, fields: Partial<ArchitectFields>) {
  return api<Architect>(`/api/architects/${encodeURIComponent(id)}`, { method: 'PATCH', body: fields });
}

export function deleteArchitect(id: string) {
  return api<{ ok: boolean }>(`/api/architects/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function listPlaces() {
  return api<{ id: string; category: string; name: string }[]>('/api/material-items').then((rows) => ({
    cities: rows.filter((r) => r.category === 'city').map((r) => r.name).sort((a, b) => a.localeCompare(b)),
    states: rows.filter((r) => r.category === 'state').map((r) => r.name).sort((a, b) => a.localeCompare(b)),
  }));
}

export function deleteCustomer(id: string) {
  return api<{ ok: boolean }>(`/api/customers/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export type SearchResults = {
  customers: { id: string; name: string; address: string }[];
  architects: { id: string; name: string; company: string }[];
  quotes: { id: string; quoteNumber: string; customerId: string | null; customerName: string }[];
};

export function search(q: string) {
  return api<SearchResults>(`/api/mobile/search?q=${encodeURIComponent(q)}`);
}
