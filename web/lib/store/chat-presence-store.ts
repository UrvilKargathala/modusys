"use client";

import { useEffect, useSyncExternalStore } from "react";

export type PresenceEntry = { userId: string; isTyping: boolean; online: boolean; lastSeenAt: string };

const byCustomer = new Map<string, PresenceEntry[]>();
const EMPTY: PresenceEntry[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

async function fetchPresence(customerId: string) {
  try {
    const res = await fetch(`/api/customers/${customerId}/presence`, { cache: "no-store" });
    if (!res.ok) return;
    byCustomer.set(customerId, (await res.json()) as PresenceEntry[]);
    emit();
  } catch {
  }
}

let typingTimeout: ReturnType<typeof setTimeout> | null = null;

export const chatPresenceStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot(customerId: string) {
    return byCustomer.get(customerId) ?? EMPTY;
  },
  refetch: fetchPresence,
  notifyTyping(customerId: string) {
    void fetch(`/api/customers/${customerId}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isTyping: true }),
    });
    if (typingTimeout) clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      void fetch(`/api/customers/${customerId}/presence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTyping: false }),
      });
    }, 3000);
  },
};

const POLL_MS = 4000;

export function useChatPresence(customerId: string) {
  const presence = useSyncExternalStore(
    chatPresenceStore.subscribe,
    () => chatPresenceStore.getSnapshot(customerId),
    () => EMPTY
  );

  useEffect(() => {
    const heartbeat = () =>
      void fetch(`/api/customers/${customerId}/presence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTyping: false }),
      });
    heartbeat();
    void fetchPresence(customerId);
    const pollId = setInterval(() => void fetchPresence(customerId), POLL_MS);
    const heartbeatId = setInterval(heartbeat, 10_000);
    return () => {
      clearInterval(pollId);
      clearInterval(heartbeatId);
    };
  }, [customerId]);

  return presence;
}
