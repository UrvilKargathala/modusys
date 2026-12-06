"use client";

import { useSyncExternalStore } from "react";
import { toast as glassToast } from "@ui-sdk/react/toast";

// Liquid Glass pilot: toasts are drawn by <GlassToaster /> (app/layout.tsx). Set to false to go back to ToastViewport.
const USE_GLASS_TOASTS = true;

export type Toast = {
  id: string;
  message: string;
  variant: "success" | "error" | "warning" | "info";
  durationMs: number;
  action?: { label: string; onClick: () => void };
};

const EMPTY_TOASTS: Toast[] = [];
let toasts: Toast[] = EMPTY_TOASTS;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    return toasts;
  },
  show(
    message: string,
    variant: Toast["variant"] = "success",
    options?: { action?: Toast["action"]; durationMs?: number }
  ) {
    const id = `toast-${Date.now()}-${Math.random()}`;
    // A toast goes after 2 seconds (each has a close button) unless the caller asks for longer; one with a button to
    // press (Undo, Open) gets 4 seconds by default.
    const durationMs = options?.durationMs ?? (options?.action ? 4000 : 2000);
    if (USE_GLASS_TOASTS) {
      const action = options?.action;
      glassToast({
        title: message,
        type: variant,
        duration: durationMs,
        action: action ? { label: action.label, onAction: () => action.onClick() } : undefined,
      });
      return;
    }
    toasts = [...toasts, { id, message, variant, action: options?.action, durationMs }];
    emit();
    setTimeout(() => {
      toasts = toasts.filter((t) => t.id !== id);
      emit();
    }, durationMs);
  },
  dismiss(id: string) {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  },
};

export function useToasts() {
  return useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot, () => EMPTY_TOASTS);
}
