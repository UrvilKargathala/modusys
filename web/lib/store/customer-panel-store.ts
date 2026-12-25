"use client";

import { useSyncExternalStore } from "react";

export type CustomerPanelTab = "details" | "media";
type PanelState = { customerId: string; showActivity: boolean; tab?: CustomerPanelTab } | null;

let state: PanelState = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export const customerPanelStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    return state;
  },
  getServerSnapshot() {
    return null;
  },
  open(customerId: string, options?: { showActivity?: boolean; tab?: CustomerPanelTab }) {
    state = { customerId, showActivity: options?.showActivity ?? true, tab: options?.tab };
    emit();
  },
  close() {
    state = null;
    emit();
  },
};

export function useOpenCustomerId() {
  const s = useSyncExternalStore(
    customerPanelStore.subscribe,
    customerPanelStore.getSnapshot,
    customerPanelStore.getServerSnapshot
  );
  return s?.customerId ?? null;
}

export function usePanelShowActivity() {
  const s = useSyncExternalStore(
    customerPanelStore.subscribe,
    customerPanelStore.getSnapshot,
    customerPanelStore.getServerSnapshot
  );
  return s?.showActivity ?? true;
}

export function usePanelOpenedTab() {
  const s = useSyncExternalStore(
    customerPanelStore.subscribe,
    customerPanelStore.getSnapshot,
    customerPanelStore.getServerSnapshot
  );
  return s?.tab;
}
