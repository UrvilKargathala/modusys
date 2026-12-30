import { unsaved } from "@/lib/unsaved/unsaved-store";

type HistoryEntry = { index: number };
type EntryChange = Event & { navigationType: string | null; from: HistoryEntry };
type BrowserNavigation = EventTarget & { currentEntry: HistoryEntry | null };

export function guardBackButton() {
  const nav = (window as unknown as { navigation?: BrowserNavigation }).navigation;
  let step = -1;
  let phase: "idle" | "restoring" | "leaving" = "idle";

  const onEntry = (e: Event) => {
    const change = e as EntryChange;
    if (phase === "idle" && change.navigationType === "traverse" && nav?.currentEntry) step = nav.currentEntry.index - change.from.index || -1;
  };
  const onPop = (e: PopStateEvent) => {
    if (phase === "leaving") {
      phase = "idle";
      return;
    }
    if (phase === "restoring") {
      phase = "idle";
      e.stopImmediatePropagation();
      const back = step;
      void unsaved.leave(() => {
        phase = "leaving";
        window.history.go(back);
      });
      return;
    }
    if (!unsaved.has()) return;
    e.stopImmediatePropagation();
    phase = "restoring";
    window.history.go(-step);
  };

  nav?.addEventListener("currententrychange", onEntry);
  window.addEventListener("popstate", onPop);
}
