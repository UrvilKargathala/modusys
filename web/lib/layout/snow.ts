"use client";

import { useSyncExternalStore } from "react";
import { inSnowSeason, seasonGreeting } from "@/lib/layout/snow-season";

const OFF_KEY = "modusys-snow-off";
const EVENT = "modusys-snow-change";

type SnowState = "out" | "off" | "on";

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
  }
};

function setSnow(on: boolean) {
  write(OFF_KEY, on ? null : "1");
  window.dispatchEvent(new Event(EVENT));
}

const getState = (): SnowState => (!inSnowSeason(new Date()) ? "out" : read(OFF_KEY) === "1" ? "off" : "on");
const getGreeting = () => seasonGreeting(new Date());
const subscribe = (notify: () => void) => {
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
    document.removeEventListener("visibilitychange", notify);
  };
};

export function useSnow() {
  const state = useSyncExternalStore(subscribe, getState, (): SnowState => "out");
  const greeting = useSyncExternalStore(subscribe, getGreeting, () => "");
  return { inSeason: state !== "out", on: state === "on", greeting, toggle: () => setSnow(state !== "on") };
}
