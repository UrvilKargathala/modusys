"use client";

import { useSyncExternalStore } from "react";
import type { LeadStatus } from "@shared/constants/leads";
import { uploadToStorage } from "@/lib/upload-to-storage";

export type LeadEvent = {
  id: string;
  kind: "created" | "status" | "repeat" | "owner" | "note" | "moved-to-ticket" | "field" | string;
  fromStatus: string;
  toStatus: string;
  source: string;
  text: string;
  userId: string | null;
  createdAt: string;
};

export type LeadFile = {
  id: string;
  leadId: string;
  type: "image" | "document";
  name: string;
  url: string;
  sizeBytes: number;
  source: "upload" | "email";
  uploadedById: string | null;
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
  status: LeadStatus;
  statusAt: string;
  ownerId: string | null;
  lostReason: string;
  repeatCount: number;
  previousLeadId: string | null;
  customerId: string | null;
  lastActivity: string;
  createdAt: string;
  events?: LeadEvent[];
  files?: LeadFile[];
};

export type LeadPatch = Partial<Pick<Lead, "status" | "ownerId" | "lostReason" | "name" | "phone" | "email" | "area" | "wants" | "message" | "receivedAt">>;

export type QuickAddInput = {
  source: string;
  phone: string;
  email?: string;
  name: string;
  area: string;
  wants: string[];
  message: string;
  receivedAt: string;
  mergeIntoId?: string;
};

let rows: Lead[] = [];
let hydrated = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function readError(res: Response, fallback: string) {
  const b = await res.json().catch(() => null);
  return typeof b?.error === "string" ? b.error : fallback;
}

async function refetch() {
  try {
    const res = await fetch("/api/leads", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { leads: Lead[] };
    const prev = new Map(rows.map((r) => [r.id, r]));
    rows = data.leads.map((r) => ({ ...r, events: prev.get(r.id)?.events, files: prev.get(r.id)?.files }));
    emit();
  } catch {
  }
}

function replace(row: Lead) {
  const prev = rows.find((r) => r.id === row.id);
  const merged = { ...row, events: row.events ?? prev?.events, files: row.files ?? prev?.files };
  rows = prev ? rows.map((r) => (r.id === row.id ? merged : r)) : [merged, ...rows];
  emit();
}

export const leadsStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getSnapshot() {
    if (!hydrated && typeof window !== "undefined") {
      hydrated = true;
      void refetch();
    }
    return rows;
  },
  refetch,

  async quickAdd(input: QuickAddInput): Promise<{ lead: Lead; result: "created" | "merged" }> {
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await readError(res, "Could not save lead"));
    const out = (await res.json()) as { lead: Lead; result: "created" | "merged" };
    replace({ ...out.lead, events: undefined });
    return out;
  },

  async loadOne(id: string) {
    const res = await fetch(`/api/leads/${id}`, { cache: "no-store" });
    if (!res.ok) throw new Error(await readError(res, "Could not load lead"));
    replace(((await res.json()) as { lead: Lead }).lead);
  },

  async update(id: string, patch: LeadPatch) {
    const prev = rows.find((r) => r.id === id);
    if (prev) replace({ ...prev, ...patch });
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      if (prev) replace(prev);
      throw new Error(await readError(res, "Could not save"));
    }
    replace(((await res.json()) as { lead: Lead }).lead);
    void this.loadOne(id).catch(() => {});
  },

  async addNote(id: string, text: string) {
    const res = await fetch(`/api/leads/${id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error(await readError(res, "Could not add note"));
    await this.loadOne(id);
  },

  async addFile(id: string, file: File, onProgress: (percent: number) => void) {
    const key = await uploadToStorage(`/api/leads/${id}/files/presign`, file, onProgress);
    const res = await fetch(`/api/leads/${id}/files`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, name: file.name }),
    });
    if (!res.ok) throw new Error(await readError(res, "Could not save the file"));
    await this.loadOne(id);
  },

  async removeFile(id: string, fileId: string) {
    const res = await fetch(`/api/leads/${id}/files/${fileId}`, { method: "DELETE" });
    if (!res.ok) throw new Error(await readError(res, "Could not remove the file"));
    await this.loadOne(id);
  },

  async moveToTicket(id: string): Promise<string> {
    const res = await fetch(`/api/leads/${id}/move-to-ticket`, { method: "POST" });
    if (!res.ok) throw new Error(await readError(res, "Could not move to Tickets"));
    const { customerId } = (await res.json()) as { customerId: string };
    await this.loadOne(id);
    return customerId;
  },

  async remove(id: string) {
    const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error(await readError(res, "Could not delete"));
    rows = rows.filter((r) => r.id !== id);
    emit();
  },
};

export function useLeads() {
  return useSyncExternalStore(leadsStore.subscribe, leadsStore.getSnapshot, () => rows);
}

let openId: string | null = null;
const openListeners = new Set<() => void>();
export const leadPanelStore = {
  open(id: string) { openId = id; openListeners.forEach((l) => l()); },
  close() { openId = null; openListeners.forEach((l) => l()); },
};
export function useOpenLeadId() {
  return useSyncExternalStore(
    (l) => { openListeners.add(l); return () => openListeners.delete(l); },
    () => openId,
    () => null,
  );
}

export async function fetchLeadReports(): Promise<import("@shared/leads-reports").ReportTable[]> {
  const res = await fetch("/api/leads/reports", { cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res, "Could not load reports"));
  return ((await res.json()) as { tables: import("@shared/leads-reports").ReportTable[] }).tables;
}

export type LeadApiKey = { id: string; name: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null };

export async function fetchLeadApiKeys(): Promise<LeadApiKey[]> {
  const res = await fetch("/api/leads/keys", { cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res, "Could not load keys"));
  return ((await res.json()) as { keys: LeadApiKey[] }).keys;
}

export async function createLeadApiKey(name: string): Promise<{ key: string; row: LeadApiKey }> {
  const res = await fetch("/api/leads/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
  if (!res.ok) throw new Error(await readError(res, "Could not create the key"));
  return res.json();
}

export async function revokeLeadApiKey(id: string): Promise<void> {
  const res = await fetch(`/api/leads/keys/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await readError(res, "Could not revoke the key"));
}
