"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { leavesPage } from "@/lib/unsaved/form-text";
import { unsaved } from "@/lib/unsaved/unsaved-store";

export function LeaveGuard() {
  const router = useRouter();

  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (unsaved.has()) e.preventDefault();
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  useEffect(() => {
    let replaying = false;
    const onClick = (e: MouseEvent) => {
      if (replaying || !unsaved.has() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      if (!leavesPage(link.href, window.location.href)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { pathname, search, hash } = new URL(link.href);
      void unsaved.leave(() => {
        if (!link.isConnected) return router.push(`${pathname}${search}${hash}`);
        replaying = true;
        link.click();
        replaying = false;
      });
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [router]);

  return null;
}
