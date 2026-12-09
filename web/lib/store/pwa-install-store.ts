"use client";

import { useEffect, useSyncExternalStore } from "react";

const DISMISS_KEY = "modusys.pwaInstallDismissedAt";
const DISMISS_DAYS = 30;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type PwaInstallVariant = "android" | "ios" | null;

function isDismissedRecently() {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(DISMISS_KEY);
  if (!raw) return false;
  const dismissedAt = Number(raw);
  if (Number.isNaN(dismissedAt)) return false;
  return Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export function isIOSSafari() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !("MSStream" in window);
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIOS && !isOtherBrowser;
}

type Snapshot = { visible: boolean; variant: PwaInstallVariant; canPrompt: boolean };

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let visible = false;
let variant: PwaInstallVariant = null;
let listenerAttached = false;
const listeners = new Set<() => void>();

const SERVER_SNAPSHOT: Snapshot = { visible: false, variant: null, canPrompt: false };
let snapshot: Snapshot = { visible, variant, canPrompt: false };

function emit() {
  snapshot = { visible, variant, canPrompt: !!deferredPrompt };
  for (const l of listeners) l();
}

function attachListener() {
  if (listenerAttached || typeof window === "undefined") return;
  listenerAttached = true;

  if (isIOSSafari()) {
    variant = "ios";
    if (!isStandalone() && !isDismissedRecently()) visible = true;
    emit();
    return;
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    variant = "android";
    if (!isStandalone() && !isDismissedRecently()) visible = true;
    emit();
  });
}

export const pwaInstallStore = {
  subscribe(listener: () => void) {
    attachListener();
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    return snapshot;
  },
  getServerSnapshot() {
    return SERVER_SNAPSHOT;
  },
  dismiss() {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    visible = false;
    emit();
  },
  show() {
    if (isStandalone() || !variant) return;
    visible = true;
    emit();
  },
  async install() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    visible = false;
    emit();
  },
};

export function usePwaInstall() {
  const state = useSyncExternalStore(
    pwaInstallStore.subscribe,
    pwaInstallStore.getSnapshot,
    pwaInstallStore.getServerSnapshot
  );
  useEffect(() => {
    attachListener();
  }, []);
  return state;
}
