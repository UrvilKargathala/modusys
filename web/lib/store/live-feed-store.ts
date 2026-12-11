"use client";

import { useSyncExternalStore } from "react";
import type { VirtualNotification } from "@shared/notifications-feed";

const EMPTY: VirtualNotification[] = [];
let items: VirtualNotification[] = EMPTY;
let started = false;
const listeners = new Set<() => void>();

async function refetch() {
  try {
    const res = await fetch("/api/mobile/notifications", { cache: "no-store" });
    if (!res.ok) return;
    items = (await res.json()) as VirtualNotification[];
    for (const l of listeners) l();
  } catch {}
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  void refetch();
  setInterval(() => {
    if (document.visibilityState === "visible") void refetch();
  }, 60_000);
}

export function useLiveFeed() {
  return useSyncExternalStore(
    (l) => {
      start();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
    () => EMPTY
  );
}
