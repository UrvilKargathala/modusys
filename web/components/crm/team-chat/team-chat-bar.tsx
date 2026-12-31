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
        className={cn("sticky bottom-0 z-20 mt-auto flex w-fit max-w-full items-center gap-3 self-end rounded-2xl bg-own-bubble py-2.5 pl-2.5 pr-4 text-white shadow-xl shadow-own-bubble/40 outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none sm:w-80", open && "invisible")}
      >
        {unread > 0 && (
          <span className="absolute -right-2 -top-2.5 rounded-full bg-error px-2 py-1 text-xs font-heading font-semibold leading-none text-white ring-2 ring-popover">
            <span className="font-number">{unread > 99 ? "99+" : unread}</span> new
          </span>
        )}
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
          <MessagesSquare className="h-5 w-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-2 text-base font-heading font-semibold leading-tight">
            Team Chat
            {latest && <span className="ml-auto shrink-0 text-[11px] font-number font-normal max-sm:hidden">{lastSeenLabel(latest.at)}</span>}
          </span>
          <span className="truncate text-xs font-body max-sm:hidden">
            {latest ? <><span className="font-semibold">{sender}:</span> {latest.text}</> : quiet}
          </span>
        </span>
      </Link>
      {open && <TeamChatPopup filters={EVERYTHING} drafts={drafts} onClose={close} />}
    </>
  );
}
