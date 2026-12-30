"use client";

import { useEffect } from "react";
import { findSaveButton, isSavePress } from "@/lib/layout/save-shortcut";
import { toastStore } from "@/lib/store/toast-store";

export function SaveShortcut() {
  useEffect(() => {
    let pending = false;
    const onKey = (e: KeyboardEvent) => {
      if (!isSavePress(e)) return;
      e.preventDefault();
      if (e.repeat || pending) return;
      const field = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      const area = field?.parentElement ?? null;
      if (!findSaveButton(area) && !field?.closest("[data-autosave]")) return;
      pending = true;
      field?.blur();
      setTimeout(() => {
        pending = false;
        const button = findSaveButton(area?.isConnected ? area : null);
        if (button && !button.disabled) button.click();
        else if (button && !/ing\b/.test(button.textContent ?? "")) toastStore.show("Nothing to save yet. Make a change or fill the required fields.", "info");
        if (field?.isConnected && document.activeElement === document.body) field.focus({ preventScroll: true });
      }, 0);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return null;
}
