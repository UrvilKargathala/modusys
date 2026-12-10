"use client";

import { useEffect } from "react";
import { applyTheme, loadTheme } from "@/lib/layout/theme";

export function PaletteApplier() {
  useEffect(() => {
    applyTheme(loadTheme());
  }, []);
  return null;
}
