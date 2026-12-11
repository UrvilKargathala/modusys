"use client";

import { useSyncExternalStore } from "react";
import type { VendorEnquiry } from "@shared/vendor-enquiry";

const EMPTY: VendorEnquiry[] = [];
let items: VendorEnquiry[] = EMPTY;
let loaded = false;
let loading = false;
const listeners = new Set<() => void>();

async function refetch() {
  if (loading) return;
  loading = true;
  try {
    const res = await fetch("/api/vendor-enquiries", { cache: "no-store" });
    if (res.ok) {
      items = ((await res.json()) as { vendors: VendorEnquiry[] }).vendors;
      loaded = true;
      for (const l of listeners) l();
    }
  } catch {
  } finally {
    loading = false;
  }
}

export const vendorEnquiriesStore = { refetch, isLoaded: () => loaded };

export function useVendorEnquiries() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      if (!loaded) void refetch();
      return () => listeners.delete(l);
    },
    () => items,
    () => EMPTY
  );
}
