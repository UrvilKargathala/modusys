"use client";

import { useSyncExternalStore } from "react";

const KEY = "modusys.recentEdits";
const KEEP_MS = 10 * 60 * 1000;
const JUMP_MS = 2 * 60 * 1000;
const JUMPED_KEY = "modusys.recentEditsJumped";
export const EDIT_FLASH_MS = 4500;

let edits: Record<string, number> = {};
let loaded = false;
let version = 0;
const jumped = new Set<string>();
const listeners = new Set<() => void>();

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) || "{}") as Record<string, number>;
    const now = Date.now();
    edits = Object.fromEntries(Object.entries(raw).filter(([, at]) => now - at < KEEP_MS));
    for (const id of JSON.parse(sessionStorage.getItem(JUMPED_KEY) || "[]") as string[]) if (edits[id]) jumped.add(id);
  } catch {
    edits = {};
  }
}

function saveJumped() {
  try {
    sessionStorage.setItem(JUMPED_KEY, JSON.stringify([...jumped].filter((id) => edits[id])));
  } catch {}
}

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

export function markEdited(...ids: (string | null | undefined)[]) {
  ensureLoaded();
  const now = Date.now();
  let changed = false;
  for (const id of ids) {
    if (!id) continue;
    edits = { ...edits, [id]: now };
    jumped.delete(id);
    changed = true;
  }
  if (!changed) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(edits));
  } catch {}
  saveJumped();
  emit();
  window.setTimeout(emit, EDIT_FLASH_MS + 50);
}

export function editedAt(id: string): number | null {
  ensureLoaded();
  const at = edits[id];
  return at && Date.now() - at < KEEP_MS ? at : null;
}

export function isEditFlashing(id: string) {
  const at = editedAt(id);
  return at !== null && Date.now() - at < EDIT_FLASH_MS;
}

export function takeEditJump(ids: string[]): string | null {
  ensureLoaded();
  const now = Date.now();
  let best: string | null = null;
  let bestAt = 0;
  for (const id of ids) {
    const at = edits[id];
    if (!at || jumped.has(id) || now - at > JUMP_MS || at <= bestAt) continue;
    best = id;
    bestAt = at;
  }
  if (best) {
    jumped.add(best);
    saveJumped();
  }
  return best;
}

export function editedRowClass(id: string) {
  if (editedAt(id) === null) return "";
  return isEditFlashing(id) ? "bg-picked/60 transition-colors duration-1000" : "transition-colors duration-1000";
}

export function scrollToEditedRow(id: string) {
  window.setTimeout(() => {
    document.querySelector(`[data-row-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 150);
}

export function useRecentEdits() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0
  );
}

export function editedLabel(id: string): string | null {
  const at = editedAt(id);
  if (at === null) return null;
  const mins = Math.floor((Date.now() - at) / 60000);
  return mins < 1 ? "Edited just now" : `Edited ${mins}m ago`;
}
