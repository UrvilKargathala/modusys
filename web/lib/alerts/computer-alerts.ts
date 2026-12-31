"use client";

import { useSyncExternalStore } from "react";
import { isComputer } from "@/lib/alerts/browser";

export type ComputerAlertsState = "hidden" | "off" | "on" | "working" | "blocked" | "failed";
type Config = { apiKey: string; appId: string; projectId: string; senderId: string; pushKey: string };
type Saved = { userId: string; token: string };

const SAVED_KEY = "computer-alerts";
const wantedKey = (userId: string) => `computer-alerts-on:${userId}`;
const SIGN_OUT_WAIT_MS = 3000;
const CONNECT_WAIT_MS = 30000;

let state: ComputerAlertsState = "hidden";
let config: Config | null = null;
let activeUser = "";
const listeners = new Set<() => void>();

function set(next: ComputerAlertsState) {
  state = next;
  for (const l of listeners) l();
}

function supported() {
  return (
    process.env.NODE_ENV === "production" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    isComputer(navigator.userAgent, navigator.maxTouchPoints)
  );
}

function readSaved(): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null") as Saved | null;
    return saved?.userId && saved.token ? saved : null;
  } catch {
    return null;
  }
}

async function send(method: "POST" | "DELETE", token: string, waitMs = 15000) {
  const res = await fetch("/api/computer-alerts", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    signal: AbortSignal.timeout(waitMs),
  });
  if (!res.ok) throw new Error(`computer-alerts ${res.status}`);
}

async function loadConfig(): Promise<Config | null> {
  if (config) return config;
  const res = await fetch("/api/computer-alerts", { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return null;
  config = ((await res.json()) as { config: Config | null }).config;
  return config;
}

function withinLimit<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("the push service did not answer")), CONNECT_WAIT_MS);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function browserToken(c: Config) {
  const [{ getApps, initializeApp }, { getMessaging, getToken }, registration] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
    navigator.serviceWorker.ready,
  ]);
  const app = getApps()[0] ?? initializeApp({ apiKey: c.apiKey, appId: c.appId, projectId: c.projectId, messagingSenderId: c.senderId });
  return getToken(getMessaging(app), { vapidKey: c.pushKey, serviceWorkerRegistration: registration });
}

async function connect(userId: string, c: Config) {
  const token = await withinLimit(browserToken(c));
  if (activeUser !== userId) return;
  const old = readSaved();
  await send("POST", token);
  localStorage.setItem(SAVED_KEY, JSON.stringify({ userId, token } satisfies Saved));
  if (old && old.token !== token) void send("DELETE", old.token).catch(() => {});
  if (activeUser !== userId) return void disconnect();
  set("on");
}

async function disconnect(waitMs?: number) {
  const saved = readSaved();
  if (!saved) return;
  localStorage.removeItem(SAVED_KEY);
  const unsubscribe = navigator.serviceWorker
    ?.getRegistration()
    .then((r) => r?.pushManager?.getSubscription())
    .then((s) => s?.unsubscribe());
  await Promise.allSettled([send("DELETE", saved.token, waitMs), unsubscribe]);
}

async function showWelcome() {
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification("Alerts are on", {
      body: "New Team Chat messages and tasks will show here.",
      icon: "/icons/icon-192.png?v=2",
      data: { url: "/crm" },
    });
  } catch (e) {
    console.error("[alerts] could not show the first alert", e);
  }
}

export const computerAlerts = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },

  async start(userId: string) {
    activeUser = userId;
    if (!supported()) return set("hidden");
    const saved = readSaved();
    if (saved && saved.userId !== userId) await disconnect();
    const c = await loadConfig();
    if (activeUser !== userId) return;
    if (!c) return set("hidden");
    if (Notification.permission === "denied") return set("blocked");
    if (Notification.permission !== "granted" || !localStorage.getItem(wantedKey(userId))) return set("off");
    try {
      await connect(userId, c);
    } catch (e) {
      console.error("[alerts] could not renew", e);
      if (activeUser === userId) set(readSaved() ? "on" : "failed");
    }
  },

  async turnOn() {
    const userId = activeUser;
    if (!userId || !config || state === "working") return;
    set("working");
    try {
      const permission = await Notification.requestPermission();
      if (activeUser !== userId) return;
      if (permission !== "granted") return set(permission === "denied" ? "blocked" : "off");
      localStorage.setItem(wantedKey(userId), "1");
      await connect(userId, config);
      if (readSaved()) void showWelcome();
    } catch (e) {
      console.error("[alerts] could not turn on", e);
      if (activeUser === userId) set("failed");
    }
  },

  async turnOff() {
    if (!activeUser || state === "working") return;
    localStorage.removeItem(wantedKey(activeUser));
    set("working");
    await disconnect();
    set("off");
  },

  async signOut() {
    activeUser = "";
    set("hidden");
    await disconnect(SIGN_OUT_WAIT_MS);
  },
};

export function useComputerAlerts(): ComputerAlertsState {
  return useSyncExternalStore(computerAlerts.subscribe, () => state, () => "hidden");
}
