"use client";

import { useSyncExternalStore } from "react";

type Base = { title: string; description?: string; confirmLabel?: string; cancelLabel?: string; tone?: "primary" | "danger" };
export type AskConfirm = Base & { kind: "confirm" };
export type AskText = Base & { kind: "text"; label?: string; defaultValue?: string; placeholder?: string; required?: boolean; multiline?: boolean; maxLength?: number };
export type AskRequest = (AskConfirm | AskText) & { id: number; resolve: (value: boolean | string | null) => void };

let current: AskRequest | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function open<T extends boolean | string | null>(req: AskConfirm | AskText): Promise<T> {
  current?.resolve(current.kind === "confirm" ? false : null);
  return new Promise<T>((resolve) => {
    current = { ...req, id: nextId++, resolve: resolve as AskRequest["resolve"] };
    emit();
  });
}

export const askStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getSnapshot: () => current,
  getServerSnapshot: () => null,
  answer(value: boolean | string | null) {
    const req = current;
    current = null;
    emit();
    req?.resolve(value);
  },
};

export const ask = {
  confirm: (o: Omit<AskConfirm, "kind">) => open<boolean>({ ...o, kind: "confirm" }),
  text: (o: Omit<AskText, "kind">) => open<string | null>({ ...o, kind: "text" }),
};

export const useAskRequest = () => useSyncExternalStore(askStore.subscribe, askStore.getSnapshot, askStore.getServerSnapshot);
