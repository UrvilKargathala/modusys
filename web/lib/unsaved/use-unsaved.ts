"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formText } from "@/lib/unsaved/form-text";
import { unsaved } from "@/lib/unsaved/unsaved-store";

const FIRST_TOUCH = ["pointerdown", "keydown", "input", "change", "drop"];

export function useUnsaved(changed: boolean, what: string, onLeave?: () => void) {
  const id = useId();
  useEffect(() => {
    if (!changed) return;
    unsaved.mark(id, what, onLeave);
    return () => unsaved.clear(id);
  }, [changed, id, what, onLeave]);
}

export function useEdited(openKey: boolean | string, values: unknown): boolean {
  const now = useMemo(() => (openKey ? formText(values) : ""), [openKey, values]);
  const latest = useRef(now);
  const [base, setBase] = useState<string | null>(null);

  useEffect(() => {
    latest.current = now;
  }, [now]);

  useEffect(() => {
    if (!openKey) return;
    const freeze = () => {
      const before = latest.current;
      setBase((b) => b ?? before);
    };
    FIRST_TOUCH.forEach((type) => window.addEventListener(type, freeze, true));
    return () => {
      FIRST_TOUCH.forEach((type) => window.removeEventListener(type, freeze, true));
      setBase(null);
    };
  }, [openKey]);

  return !!openKey && base !== null && base !== now;
}

type CloseDetails = { cancel?: () => void };

export function useGuardedClose(edited: boolean, what: string, setOpen: (open: boolean) => void) {
  useUnsaved(edited, what);
  return (next: boolean, details?: CloseDetails) => {
    if (next || !edited) {
      setOpen(next);
      return;
    }
    details?.cancel?.();
    void unsaved.confirmClose(what).then((ok) => {
      if (ok) setOpen(false);
    });
  };
}

export function useCloseGuard(open: boolean, values: unknown, what: string, setOpen: (open: boolean) => void) {
  return useGuardedClose(useEdited(open, values), what, setOpen);
}
