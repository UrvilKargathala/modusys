import { ask, askStore } from "@/lib/store/ask-store";

const marks = new Map<string, { what: string; onLeave?: () => void }>();
const listeners = new Set<() => void>();
let asking = false;

const lastMark = () => [...marks.values()].at(-1)?.what ?? "this page";

askStore.subscribe(() => {
  if (askStore.getSnapshot()) {
    asking = true;
    return;
  }
  setTimeout(() => {
    asking = askStore.getSnapshot() !== null;
  }, 0);
});

function confirmLoss(description: string, confirmLabel: string): Promise<boolean> {
  if (asking) return Promise.resolve(false);
  return ask.confirm({ title: "You have unsaved changes", description, confirmLabel, cancelLabel: "Keep editing", tone: "danger" });
}

export const unsaved = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  has: () => marks.size > 0,
  mark(id: string, what: string, onLeave?: () => void) {
    marks.set(id, { what, onLeave });
    listeners.forEach((l) => l());
  },
  clear(id: string) {
    if (marks.delete(id)) listeners.forEach((l) => l());
  },
  confirmLeave: () => confirmLoss(`If you leave now, your changes to ${lastMark()} will be lost.`, "Leave without saving"),
  confirmClose: (what: string) => confirmLoss(`If you close this now, your changes to ${what} will be lost.`, "Close without saving"),
  async leave(go: () => unknown) {
    if (marks.size > 0) {
      if (!(await unsaved.confirmLeave())) return;
      marks.forEach((m) => m.onLeave?.());
    }
    await go();
  },
};
