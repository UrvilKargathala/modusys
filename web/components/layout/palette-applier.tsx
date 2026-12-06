"use client";

import { useEffect } from "react";
import { applyTheme, loadTheme } from "@/lib/theme";

// Puts the saved Colour Palette (if any) on the page when the app opens.
export function PaletteApplier() {
  useEffect(() => {
    // Also puts the light/dark theme on (a saved palette only applies in light mode).
    applyTheme(loadTheme());
  }, []);
  return null;
}
