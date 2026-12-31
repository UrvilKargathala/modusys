"use client";

import { useSyncExternalStore } from "react";
import { computerAlerts } from "@/lib/alerts/computer-alerts";
import type { OrgUser } from "@shared/models/user";

export let CURRENT_USER_ID = "";

const FALLBACK_USER: OrgUser = {
  id: "",
  name: "",
  email: "",
  role: "no-role",
  status: "active",
  lastActive: "",
};

let current: OrgUser | null = null;
let hydrated = false;
let resolved = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setUser(user: OrgUser | null) {
  current = user;
  CURRENT_USER_ID = user?.id ?? "";
  resolved = true;
  emit();
}

async function refetch() {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    const data = await res.json();
    setUser(data.user ?? null);
  } catch {
    setUser(null);
  }
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  void refetch();
}

export function getCurrentUser(): OrgUser {
  ensureHydrated();
  return current ?? FALLBACK_USER;
}

export function setSessionUser(user: OrgUser | null) {
  hydrated = true;
  resolved = true;
  setUser(user);
}

export async function signOut() {
  await computerAlerts.signOut().catch(() => {});
  await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => {});
  navigator.serviceWorker?.controller?.postMessage("clear-private");
  setUser(null);
}

export async function signOutEverywhere(): Promise<boolean> {
  const res = await fetch("/api/auth/sign-out-everywhere", { method: "POST" }).catch(() => null);
  if (!res?.ok) return false;
  void computerAlerts.signOut().catch(() => {});
  navigator.serviceWorker?.controller?.postMessage("clear-private");
  setUser(null);
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCurrentUser(): OrgUser {
  ensureHydrated();
  return useSyncExternalStore(subscribe, () => current ?? FALLBACK_USER, () => FALLBACK_USER);
}

export function useSessionResolved(): boolean {
  ensureHydrated();
  return useSyncExternalStore(subscribe, () => resolved, () => false);
}
