import type { KeyboardEvent } from "react";

const TABBABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function focusBeside(from: HTMLElement | null, back: boolean) {
  if (!from) return;
  const all = [...document.querySelectorAll<HTMLElement>(TABBABLE)].filter((el) => el.offsetParent !== null && !el.closest('[data-slot="popover-content"]'));
  all[all.indexOf(from) + (back ? -1 : 1)]?.focus();
}

export function optionKeys(e: KeyboardEvent<HTMLElement>) {
  const popup = e.currentTarget;
  const opts = [...popup.querySelectorAll<HTMLElement>("[data-opt]:not([disabled])")];
  const active = opts.findIndex((o) => o.dataset.active === "true");

  if (e.key === "Tab" && opts.length) {
    const t = e.target as HTMLElement;
    if (t !== popup && !t.hasAttribute("data-opt") && t !== popup.querySelector("input")) return;
    e.preventDefault();
    const trigger = [...document.querySelectorAll<HTMLElement>('[data-slot="popover-trigger"][aria-expanded="true"]')].pop() ?? null;
    setTimeout(() => {
      if (trigger?.getAttribute("aria-expanded") === "true") trigger.click();
      setTimeout(() => focusBeside(trigger, e.shiftKey), 40);
    }, 0);
    return;
  }

  if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter") {
    if (active >= 0) delete opts[active].dataset.active;
    return;
  }
  if (!opts.length) return;
  if (e.key === "Enter") {
    if (active < 0) return;
    e.preventDefault();
    opts[active].click();
    return;
  }
  e.preventDefault();
  const at = active >= 0 ? active : opts.indexOf(document.activeElement as HTMLElement);
  const next = e.key === "ArrowDown" ? (at < 0 ? 0 : (at + 1) % opts.length) : at <= 0 ? opts.length - 1 : at - 1;
  if (active >= 0) delete opts[active].dataset.active;
  opts[next].dataset.active = "true";
  opts[next].scrollIntoView({ block: "nearest" });
}
