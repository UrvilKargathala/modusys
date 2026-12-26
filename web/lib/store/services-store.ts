"use client";

import { useSyncExternalStore } from "react";
import type { ServiceInput, ServiceStatus } from "@shared/services";
import type { FileKind } from "@shared/file-types";
import { uploadInBatches, uploadToStorage } from "@/lib/upload-to-storage";

export type ServiceFile = {
  id: string;
  type: FileKind;
  name: string;
  url: string;
  sizeBytes: number;
  uploadedById: string | null;
  createdAt: string;
};

export type Service = {
  id: string;
  customerId: string | null;
  customerName: string;
  phone: string;
  work: string;
  date: string;
  assigneeId: string | null;
  status: ServiceStatus;
  doneAt: string | null;
  createdById: string;
  createdAt: string;
  files: ServiceFile[];
};

type State = { items: Service[]; status: "loading" | "ready" | "error" };

const START: State = { items: [], status: "loading" };
let state: State = START;
let started = false;
let version = 0;
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

async function refetch() {
  const mine = version;
  try {
    const res = await fetch("/api/services", { cache: "no-store" });
    if (!res.ok) throw new Error("load failed");
    const { services } = (await res.json()) as { services: Service[] };
    if (mine === version) set({ items: services, status: "ready" });
  } catch {
    if (state.status !== "ready") set({ status: "error" });
  }
}

async function send<T>(url: string, method: string, body: unknown, fallback: string): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? fallback);
  version++;
  return json as T;
}

const replace = (next: Service) => set({ items: state.items.map((s) => (s.id === next.id ? next : s)) });

export const servicesStore = {
  refetch,
  uploadFile: (file: File, onProgress: (percent: number) => void) => uploadToStorage("/api/services/files/presign", file, onProgress),
  async create(input: ServiceInput, files: { key: string; name: string }[]) {
    const created = await send<Service>("/api/services", "POST", { ...input, files }, "Could not add the service");
    set({ items: [created, ...state.items] });
  },
  async update(id: string, input: ServiceInput | { status: ServiceStatus }) {
    replace(await send<Service>(`/api/services/${id}`, "PATCH", input, "Could not save the service"));
  },
  async remove(id: string) {
    await send(`/api/services/${id}`, "DELETE", undefined, "Could not delete the service");
    set({ items: state.items.filter((s) => s.id !== id) });
  },
  addFiles(id: string, files: File[], onProgress: (index: number, percent: number) => void) {
    return uploadInBatches(
      files,
      servicesStore.uploadFile,
      async (batch) => replace(await send<Service>(`/api/services/${id}/files`, "POST", { files: batch }, "Could not add the files")),
      onProgress
    );
  },
  async removeFile(id: string, fileId: string) {
    await send(`/api/services/${id}/files/${fileId}`, "DELETE", undefined, "Could not remove the file");
    set({ items: state.items.map((s) => (s.id === id ? { ...s, files: s.files.filter((f) => f.id !== fileId) } : s)) });
  },
};

export function useServices(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      if (!started) {
        started = true;
        void refetch();
      }
      return () => listeners.delete(l);
    },
    () => state,
    () => START
  );
}
