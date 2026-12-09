"use client";

import { useSyncExternalStore } from "react";

let openTaskId: string | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export const taskPanelStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    return openTaskId;
  },
  getServerSnapshot() {
    return null;
  },
  open(taskId: string) {
    openTaskId = taskId;
    emit();
  },
  close() {
    openTaskId = null;
    emit();
  },
};

export function useOpenTaskId() {
  return useSyncExternalStore(taskPanelStore.subscribe, taskPanelStore.getSnapshot, taskPanelStore.getServerSnapshot);
}
