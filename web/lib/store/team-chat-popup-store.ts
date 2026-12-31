"use client";

import { useSyncExternalStore } from "react";
import type { Drafts } from "@/components/crm/team-chat/team-chat-input";

export { TEAM_CHAT_PAGE } from "@shared/notification-link";

const POPUP_FITS = "(min-width: 768px)";

let open = false;
let onChatPage = false;
let opener: HTMLElement | null = null;
const listeners = new Set<() => void>();
const draftsByUser = new Map<string, Drafts>();

const set = (next: boolean) => {
  open = next;
  for (const l of listeners) l();
};

export const teamChatPopup = {
  canOpen: () => !onChatPage && window.matchMedia(POPUP_FITS).matches,
  open(from: HTMLElement | null) {
    opener = from;
    set(true);
  },
  close() {
    set(false);
    const back = opener;
    opener = null;
    requestAnimationFrame(() => back?.isConnected && back.focus({ preventScroll: true }));
  },
  reset() {
    opener = null;
    set(false);
  },
  chatPageShown() {
    onChatPage = true;
    teamChatPopup.reset();
    return () => {
      onChatPage = false;
    };
  },
};

export function useTeamChatPopupOpen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => false
  );
}

export function teamDrafts(userId: string): Drafts {
  const drafts = draftsByUser.get(userId) ?? new Map();
  draftsByUser.set(userId, drafts);
  return drafts;
}
