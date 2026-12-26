"use client";

import { useSyncExternalStore } from "react";
import type { TaskPriority } from "@shared/constants/priority";
import type { RoleKey } from "@shared/constants/roles";
import { TASK_FILE_MAX_COUNT, type FileKind } from "@shared/file-types";
import { uploadToStorage } from "@/lib/upload-to-storage";

export type TaskFile = {
  id: string;
  type: FileKind;
  name: string;
  url: string;
  sizeBytes: number;
  uploadedById: string | null;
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

export type TaskUpload = { key: string; name: string };

type NewTask = Pick<Task, "title" | "description" | "dueDate" | "priority" | "customerId"> & { assigneeIds: string[]; files?: TaskUpload[]; moveToStage?: string };

const replaceTask = (updated: Task) => {
  tasks = tasks.map((t) => (t.id === updated.id ? updated : t));
  emit();
};

let tasks: Task[] = [];
let hydrated = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

async function refetch() {
  try {
    const res = await fetch("/api/tasks", { cache: "no-store" });
    if (!res.ok) return;
    tasks = (await res.json()) as Task[];
    emit();
  } catch {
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
  refetch,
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
  async toggleComplete(id: string) {
    ensureHydrated();
    const existing = tasks.find((t) => t.id === id);
    if (!existing) return;
    const nextCompleted = !existing.completed;
    tasks = tasks.map((t) => (t.id === id ? { ...t, completed: nextCompleted } : t));
    emit();
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextCompleted ? "completed" : "pending" }),
      });
      if (!res.ok) {
        await refetch();
        return;
      }
      const updated = (await res.json()) as Task;
      tasks = tasks.map((t) => (t.id === id ? updated : t));
      emit();
    } catch {
      await refetch();
    }
  },
  uploadFile(file: File, onProgress: (percent: number) => void): Promise<string> {
    return uploadToStorage("/api/tasks/files/presign", file, onProgress);
  },
  async addFiles(id: string, files: File[], onProgress: (index: number, percent: number) => void): Promise<string[]> {
    const failed: string[] = [];
    const uploads: TaskUpload[] = [];
    for (const [i, file] of files.entries()) {
      try {
        uploads.push({ key: await this.uploadFile(file, (percent) => onProgress(i, percent)), name: file.name });
      } catch {
        failed.push(file.name);
      }
    }
    for (let i = 0; i < uploads.length; i += TASK_FILE_MAX_COUNT) {
      const batch = uploads.slice(i, i + TASK_FILE_MAX_COUNT);
      try {
        const res = await fetch(`/api/tasks/${id}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files: batch }),
        });
        if (!res.ok) throw new Error("save failed");
        replaceTask((await res.json()) as Task);
      } catch {
        failed.push(...batch.map((f) => f.name));
      }
    }
    return failed;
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

export type TaskScope = "mine" | "all" | "assigned-by-me";

export function visibleTasks(all: Task[], userId: string, role: RoleKey, scope: TaskScope): Task[] {
  const canSeeAll = role === "super-admin";
  if (scope === "all" && canSeeAll) return all;
  if (scope === "assigned-by-me") return all.filter((t) => t.createdById === userId);
  return all.filter((t) => t.assigneeId === userId || (canSeeAll && t.createdById === userId));
}
