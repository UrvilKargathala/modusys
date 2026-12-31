"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import type { Drafts } from "@/components/crm/team-chat/team-chat-input";
import { TeamChatPopup } from "@/components/crm/team-chat/team-chat-popup";
import { latestRows } from "@/lib/chat/latest";
import { useTeamFeed, useTeamUnread, type TeamFilters } from "@/lib/chat/team-chat";
import { lastSeenLabel } from "@/lib/chat/when";
import { useCurrentUser } from "@/lib/auth/session";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";

const REFRESH_MS = 10_000;
const POPUP_FITS = "(min-width: 768px)";
const EVERYTHING: TeamFilters = { view: "all", customer: "", person: "", q: "" };

export function TeamChatBar({ drafts }: { drafts: Drafts }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLAnchorElement>(null);
  const me = useCurrentUser();
  const users = useOrgUsers();
  const unread = useTeamUnread();
  const feed = useTeamFeed(EVERYTHING, REFRESH_MS);
  const latest = latestRows(feed.data?.items ?? [], 1)[0];
  const sender = latest && (latest.by === me.id ? "You" : users.find((u) => u.id === latest.by)?.name.split(" ")[0] ?? "Someone");
  const quiet = feed.isPending ? "Loading messages…" : feed.data ? "No messages yet. Say hello to the team." : "Open the team's messages";

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
  };

  return (
    <>
      <Link
        ref={box}
        href="/crm?tab=team-chat&chat=all"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || !window.matchMedia(POPUP_FITS).matches) return;
          e.preventDefault();
          setOpen(true);
        }}
        className={cn("sticky bottom-0 z-20 mt-auto flex w-fit max-w-full items-center gap-3 self-end rounded-2xl border border-grey-100 bg-popover py-2 pl-2 pr-4 shadow-lg outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary sm:w-80 sm:pr-3", open && "invisible")}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
          <MessagesSquare className="h-4 w-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-2 text-sm font-heading font-semibold text-grey-900">
            Team Chat
            {unread > 0 && (
              <span className="rounded-full bg-error px-1.5 py-0.5 text-[11px] font-normal leading-none text-white">
                <span className="font-number">{unread > 99 ? "99+" : unread}</span> new
              </span>
            )}
            {latest && <span className="ml-auto shrink-0 text-[11px] font-number font-normal text-grey-600 max-sm:hidden">{lastSeenLabel(latest.at)}</span>}
          </span>
          <span className="truncate text-xs font-body text-grey-600 max-sm:hidden">
            {latest ? <><span className="font-medium text-grey-800">{sender}:</span> {latest.text}</> : quiet}
          </span>
        </span>
      </Link>
      {open && <TeamChatPopup filters={EVERYTHING} drafts={drafts} onClose={close} />}
    </>
  );
}
