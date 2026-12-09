"use client";

import { useEffect } from "react";
import { applyTheme, loadTheme } from "@/lib/theme";

export function PaletteApplier() {
  useEffect(() => {
    applyTheme(loadTheme());
  }, []);
  return null;
}
