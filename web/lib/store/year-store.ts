"use client";

import { useSyncExternalStore } from "react";

const KEY = "modusys-year";
const EVENT = "modusys-year-change";

export const currentYear = () => new Date().getFullYear();

function read(): number {
  const now = currentYear();
  try {
    const stored = Number(window.localStorage.getItem(KEY));
    return Number.isInteger(stored) && stored > 1999 && stored < now ? stored : now;
  } catch {
    return now;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function setSelectedYear(year: number) {
  try {
    if (year >= currentYear()) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, String(year));
  } catch {
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useSelectedYear() {
  const year = useSyncExternalStore(subscribe, read, currentYear);
  const current = currentYear();
  return { year, current, isCurrent: year === current };
}
