"use client";

import { useEffect, useState } from "react";
import { applyPalette, loadPalette } from "@/lib/palette";

// Light / dark theme, kept per device. Dark puts the .dark class on <html> (colours in globals.css).
// A saved Colour Palette only applies in light mode (its colours are light ones).
import { THEME_KEY as KEY } from "@/lib/theme-boot";
const EVENT = "modusys-theme-change";
export type Theme = "light" | "dark";

export function loadTheme(): Theme {
  try {
    return window.localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle("dark", t === "dark");
  applyPalette(t === "dark" ? null : loadPalette());
}

export function setTheme(t: Theme) {
  try {
    window.localStorage.setItem(KEY, t);
  } catch {
    /* only this visit */
  }
  applyTheme(t);
  window.dispatchEvent(new Event(EVENT));
}

export function useTheme(): [Theme, () => void] {
  const [theme, setState] = useState<Theme>("light");
  useEffect(() => {
    const sync = () => setState(loadTheme());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return [theme, () => setTheme(theme === "dark" ? "light" : "dark")];
}
