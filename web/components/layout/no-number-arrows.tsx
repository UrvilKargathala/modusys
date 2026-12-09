"use client";

import { useEffect } from "react";

export function NoNumberArrows() {
  useEffect(() => {
    const stop = (e: KeyboardEvent) => {
      if ((e.key === "ArrowUp" || e.key === "ArrowDown") && e.target instanceof HTMLInputElement && e.target.type === "number") e.preventDefault();
    };
    document.addEventListener("keydown", stop);
    return () => document.removeEventListener("keydown", stop);
  }, []);
  return null;
}
