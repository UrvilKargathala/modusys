"use client";

import { useLayoutEffect, useRef } from "react";

// The sidebar's one highlight pill. It sits behind the links and moves to whichever element has
// [data-nav-active]. On a page change it moves like liquid: first it stretches from the old item to the new
// one (the leading edge), then the trailing edge catches up and it settles on the new item.
// It is placed with top + height only (no full-height layer), so it never changes how far the list scrolls.
// Styles are written straight to the element (no re-render per move).
const EASE = "cubic-bezier(0.3, 0.9, 0.3, 1)";
const STRETCH_MS = 170;
const SETTLE_MS = 380;

// Render it as a direct child of the scrolling list (position: relative). `watch` changes on every page change.
export function NavPill({ watch }: { watch: string }) {
  const pill = useRef<HTMLSpanElement>(null);
  const last = useRef<{ top: number; height: number } | null>(null);
  const lastKey = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useLayoutEffect(() => {
    const el = pill.current;
    // The scrolling list is this pill's parent (a parent's ref is not attached yet when this first runs).
    const nav = el?.parentElement;
    if (!nav || !el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const set = (top: number, height: number, left: number, width: number, radius: string, transition: string) => {
      el.style.transition = transition;
      el.style.top = `${top}px`;
      el.style.height = `${height}px`;
      el.style.left = `${left}px`;
      el.style.width = `${width}px`;
      el.style.borderRadius = radius;
      el.style.opacity = "1";
    };

    const place = (animate: boolean) => {
      const target = nav.querySelector<HTMLElement>("[data-nav-active]");
      if (!target) {
        el.style.opacity = "0";
        last.current = null;
        lastKey.current = "";
        return;
      }
      const n = nav.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      const top = r.top - n.top + nav.scrollTop;
      const left = r.left - n.left;
      const radius = getComputedStyle(target).borderRadius || "12px";
      // Nothing moved (e.g. the resize watcher's first call): leave a running move alone.
      const key = `${Math.round(top)}|${Math.round(r.height)}|${Math.round(left)}|${Math.round(r.width)}`;
      if (key === lastKey.current) return;
      lastKey.current = key;
      const prev = last.current;
      last.current = { top, height: r.height };
      clearTimeout(timer.current);

      if (!animate || reduce || !prev || Math.abs(prev.top - top) < 1) {
        set(top, r.height, left, r.width, radius, "opacity 0.2s");
        return;
      }
      // 1) Stretch: the edge on the side it is going to reaches the new item; the other edge stays put.
      const down = top > prev.top;
      const sTop = down ? prev.top : top;
      const sBottom = down ? top + r.height : prev.top + prev.height;
      set(sTop, sBottom - sTop, left, r.width, radius, `top ${STRETCH_MS}ms ${EASE}, height ${STRETCH_MS}ms ${EASE}, left 0.3s ${EASE}, width 0.3s ${EASE}`);
      // 2) Settle: the trailing edge catches up.
      timer.current = setTimeout(() => {
        set(top, r.height, left, r.width, radius, `top ${SETTLE_MS}ms ${EASE}, height ${SETTLE_MS}ms ${EASE}, left 0.3s ${EASE}, width 0.3s ${EASE}`);
      }, STRETCH_MS - 20);
    };

    place(true);
    // Keep the active page in view (e.g. after collapsing, or on a short window).
    requestAnimationFrame(() => {
      const t = nav.querySelector<HTMLElement>("[data-nav-active]");
      if (!t) return;
      const n = nav.getBoundingClientRect();
      const r = t.getBoundingClientRect();
      if (r.top < n.top || r.bottom > n.bottom) t.scrollIntoView({ block: "nearest" });
    });
    // Groups opening/closing, the sidebar collapsing, the window resizing: follow without the stretch.
    const ro = new ResizeObserver(() => place(false));
    ro.observe(nav);
    Array.from(nav.children).forEach((c) => ro.observe(c));
    // Menu items that appear later (after the user's role loads) or rows that open: measure again.
    const mo = new MutationObserver(() => {
      Array.from(nav.children).forEach((c) => ro.observe(c));
      place(false);
    });
    mo.observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-nav-active"] });
    // Fonts and the signed-in user can land a moment after the first paint: measure again once things settle.
    const late = [setTimeout(() => place(false), 150), setTimeout(() => place(false), 800)];
    document.fonts?.ready.then(() => place(false));
    return () => {
      ro.disconnect();
      mo.disconnect();
      late.forEach(clearTimeout);
      clearTimeout(timer.current);
    };
  }, [watch]);

  return <span ref={pill} aria-hidden className="pointer-events-none absolute z-0 bg-primary opacity-0 shadow-[0_6px_16px_-6px_rgb(40_138_184/0.6)]" />;
}
