"use client";

import { useSyncExternalStore } from "react";
import type { TaskPriority } from "@shared/constants/priority";
import type { RoleKey } from "@shared/constants/roles";
import type { FileKind } from "@shared/file-types";
import type { DriveCopy } from "@shared/drive-copy";
import type { FileChoice } from "@shared/task-docs";
import { uploadToStorage } from "@/lib/upload-to-storage";

export type TaskFile = {
  id: string;
  type: FileKind;
  name: string;
  url: string;
  sizeBytes: number;
  uploadedById: string | null;
  docType: string | null;
  product: string | null;
  projectName: string | null;
  drive: DriveCopy | null;
  createdAt: string;
};

export type Task = {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  assigneeId: string;
  createdById: string;
  customerId: string | null;
  completed: boolean;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string | null;
  files: TaskFile[];
};

export type TaskUpload = { key: string; name: string; drive?: boolean } & Partial<FileChoice>;

export type TaskLoadState = "loading" | "ready" | "error";

export type TaskEdit = Partial<Pick<Task, "title" | "description" | "dueDate" | "priority" | "assigneeId" | "customerId">>;

type NewTask = Pick<Task, "title" | "description" | "dueDate" | "priority" | "customerId"> & { assigneeIds: string[]; files?: TaskUpload[]; moveToStage?: string };

const replaceTask = (updated: Task) => {
  tasks = tasks.map((t) => (t.id === updated.id ? updated : t));
  emit();
};

let tasks: Task[] = [];
let hydrated = false;
let loadState: TaskLoadState = "loading";
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setLoadState(next: TaskLoadState) {
  if (loadState === next) return;
  loadState = next;
  emit();
}

async function refetch() {
  try {
    const res = await fetch("/api/tasks", { cache: "no-store" });
    if (!res.ok) throw new Error();
    tasks = (await res.json()) as Task[];
    loadState = "ready";
    emit();
  } catch {
    if (loadState !== "ready") setLoadState("error");
  }
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  inflight = refetch().finally(() => {
    inflight = null;
  });
}

export const tasksStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    ensureHydrated();
    return tasks;
  },
  getServerSnapshot() {
    return tasks;
  },
  getLoadState() {
    return loadState;
  },
  refetch,
  async retryLoad() {
    setLoadState("loading");
    await refetch();
  },
  async createTask(input: NewTask) {
    ensureHydrated();
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: input.title,
        description: input.description,
        dueDate: input.dueDate,
        priority: input.priority,
        assigneeIds: input.assigneeIds,
        linkedCustomerId: input.customerId ?? null,
        files: input.files ?? [],
        moveToStage: input.moveToStage || undefined,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? "Failed to create task");
    }
    const created = (await res.json()) as Task[];
    tasks = [...tasks, ...created];
    emit();
  },
  async toggleComplete(id: string): Promise<boolean> {
    ensureHydrated();
    const existing = tasks.find((t) => t.id === id);
    if (!existing) return false;
    const completed = !existing.completed;
    replaceTask({ ...existing, completed, completedAt: completed ? new Date().toISOString() : null });
    try {
      await tasksStore.setCompleted(id, completed);
      return true;
    } catch {
      replaceTask(existing);
      await refetch();
      return false;
    }
  },
  async setCompleted(id: string, completed: boolean) {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: completed ? "completed" : "pending" }),
    });
    if (!res.ok) throw new Error("Could not update the task. Try again.");
    replaceTask((await res.json()) as Task);
  },
  async updateTask(id: string, { customerId, ...edit }: TaskEdit) {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(customerId === undefined ? edit : { ...edit, linkedCustomerId: customerId }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? "Could not save the task. Try again.");
    }
    replaceTask((await res.json()) as Task);
  },
  uploadFile(file: File, onProgress: (percent: number) => void): Promise<string> {
    return uploadToStorage("/api/tasks/files/presign", file, onProgress);
  },
  async saveFiles(id: string, files: TaskUpload[], customerId?: string) {
    const res = await fetch(`/api/tasks/${id}/files`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ files, customerId }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? "Could not add the files. Try again.");
    }
    replaceTask((await res.json()) as Task);
  },
  async retryDrive(id: string, fileId: string) {
    const res = await fetch(`/api/tasks/${id}/files/${fileId}/drive`, { method: "POST" });
    if (!res.ok) throw new Error("Could not try again. Check your connection.");
    replaceTask((await res.json()) as Task);
  },
  async removeFile(id: string, fileId: string) {
    const res = await fetch(`/api/tasks/${id}/files/${fileId}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? "Could not remove the file");
    }
    tasks = tasks.map((t) => (t.id === id ? { ...t, files: t.files.filter((f) => f.id !== fileId) } : t));
    emit();
  },
  async deleteTask(id: string) {
    ensureHydrated();
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? "Failed to delete task");
    }
    tasks = tasks.filter((t) => t.id !== id);
    emit();
  },
};

export function useTasks() {
  return useSyncExternalStore(
    tasksStore.subscribe,
    tasksStore.getSnapshot,
    tasksStore.getServerSnapshot
  );
}

export function useTaskLoadState() {
  return useSyncExternalStore(tasksStore.subscribe, tasksStore.getLoadState, () => "loading" as const);
}

export type TaskScope = "mine" | "all" | "assigned-by-me";

export function visibleTasks(all: Task[], userId: string, role: RoleKey, scope: TaskScope): Task[] {
  const canSeeAll = role === "super-admin";
  if (scope === "all" && canSeeAll) return all;
  if (scope === "assigned-by-me") return all.filter((t) => t.createdById === userId);
  return all.filter((t) => t.assigneeId === userId || (canSeeAll && t.createdById === userId));
}
