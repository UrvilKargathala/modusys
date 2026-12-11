"use client";

import { useSyncExternalStore } from "react";
import type { Architect } from "@shared/models/architect";
import { markEdited } from "@/lib/store/recent-edits";

const EMPTY_ARCHITECTS: Architect[] = [];
let architects: Architect[] = EMPTY_ARCHITECTS;
let visible: Architect[] = EMPTY_ARCHITECTS;
let hydrated = false;
const listeners = new Set<() => void>();

function recompute() {
  visible = architects.filter((a) => !a.deleted);
}

function emit() {
  for (const listener of listeners) listener();
}

async function refetch() {
  try {
    const res = await fetch("/api/architects", { cache: "no-store" });
    if (!res.ok) return;
    architects = (await res.json()) as Architect[];
    recompute();
    emit();
  } catch {
  }
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  void refetch();
}

export type NewArchitectInput = Omit<Architect, "id" | "createdAt">;

export const architectsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    ensureHydrated();
    return visible;
  },
  getServerSnapshot() {
    return EMPTY_ARCHITECTS;
  },
  async createArchitect(input: NewArchitectInput): Promise<Architect> {
    ensureHydrated();
    const res = await fetch("/api/architects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const created = (await res.json()) as Architect;
    architects = [created, ...architects];
    recompute();
    emit();
    markEdited(created.id);
    return created;
  },
  updateArchitect(id: string, fields: Partial<Architect>) {
    markEdited(id);
    ensureHydrated();
    architects = architects.map((a) => (a.id === id ? { ...a, ...fields } : a));
    recompute();
    emit();
    fetch(`/api/architects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    }).catch(refetch);
  },
  deleteArchitect(id: string) {
    ensureHydrated();
    architects = architects.map((a) => (a.id === id ? { ...a, deleted: true } : a));
    recompute();
    emit();
    fetch(`/api/architects/${id}`, { method: "DELETE" }).catch(refetch);
  },
  restoreArchitect(id: string) {
    markEdited(id);
    ensureHydrated();
    architects = architects.map((a) => (a.id === id ? { ...a, deleted: false } : a));
    recompute();
    emit();
    fetch(`/api/architects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deletedAt: null }),
    }).catch(refetch);
  },
};

export function useArchitects() {
  return useSyncExternalStore(
    architectsStore.subscribe,
    architectsStore.getSnapshot,
    architectsStore.getServerSnapshot
  );
}
