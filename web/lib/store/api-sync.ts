"use client";

import { toastStore } from "@/lib/store/toast-store";

// Shared helpers for the whole-collection stores that swapped their
// localStorage backend for the shared DB. Reads hydrate via GET; writes are
// a debounced bulk-PUT of the entire collection (matches how these stores
// already funnelled every mutation through one persist() call).

export async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

const RETRY_DELAYS_MS = [2_000, 5_000, 15_000];

// Returns a debounced persister: call it with the latest full payload on every
// mutation; it PUTs at most once per `delay` ms with the most recent value.
//
// Saves are dropped until the store calls `.markLoaded()` (after its first
// successful GET), so a tab still showing built-in sample data — or one whose
// load failed — can never overwrite the real table. A failed save retries a
// few times with a toast, so the user knows a change didn't stick.
export function makeDebouncedPut(url: string, delay = 400) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let latest: unknown = null;
  let loaded = false;
  let attempt = 0;

  const send = async () => {
    timer = null;
    const payload = latest;
    // Loaded, so an empty list is a real user action (e.g. cleared history).
    const target = Array.isArray(payload) && payload.length === 0 ? `${url}?allowEmpty=1` : url;
    let ok = false;
    let refused: string | null = null; // 4xx: the server said no — retrying won't help
    try {
      const res = await fetch(target, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      ok = res.ok;
      if (res.status >= 400 && res.status < 500) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        refused = body?.error ?? "The server refused this change";
      }
    } catch {
      ok = false;
    }
    if (payload !== latest) return; // a newer edit is already queued
    if (refused) {
      attempt = 0;
      toastStore.show(`Not saved: ${refused}`, "error", { durationMs: 8_000 });
      return;
    }
    if (ok) {
      if (attempt > 0) toastStore.show("Changes saved", "success");
      attempt = 0;
      return;
    }
    if (attempt < RETRY_DELAYS_MS.length) {
      if (attempt === 0) toastStore.show("Couldn't save your changes. Retrying…", "warning");
      timer = setTimeout(() => void send(), RETRY_DELAYS_MS[attempt++]);
      return;
    }
    // Out of retries: say so, with a button to try again now.
    toastStore.show("Your changes are NOT saved. Check your connection.", "error", {
      action: { label: "Try again", onClick: () => void send() },
      durationMs: 15_000,
    });
  };

  const put = (payload: unknown) => {
    if (!loaded) return;
    latest = payload;
    attempt = 0;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void send(), delay);
  };
  put.markLoaded = () => {
    loaded = true;
  };
  return put;
}
