"use client";

import { useRef } from "react";
import Link from "next/link";
import { MessagesSquare, X } from "lucide-react";
import { TEAM_FILTERS } from "@/components/crm/team-chat/team-chat-popup";
import { latestRows, newRows } from "@/lib/chat/latest";
import { useTeamFeed, useTeamReadState } from "@/lib/chat/team-chat";
import { lastSeenLabel } from "@/lib/chat/when";
import { useCurrentUser } from "@/lib/auth/session";
import { useLocalStorage } from "@/lib/hooks/use-local-storage";
import { TEAM_CHAT_PAGE, teamChatPopup, useTeamChatPopupOpen } from "@/lib/store/team-chat-popup-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";

const REFRESH_MS = 10_000;
const NEW_SHOWN = 3;

export function TeamChatBar() {
  const open = useTeamChatPopupOpen();
  const link = useRef<HTMLAnchorElement>(null);
  const me = useCurrentUser();
  const users = useOrgUsers();
  const read = useTeamReadState();
  const feed = useTeamFeed(TEAM_FILTERS, REFRESH_MS);
  const [hiddenUpTo, setHiddenUpTo] = useLocalStorage("team-chat-hidden", "");

  const items = feed.data?.items ?? [];
  const latest = latestRows(items, 1)[0];
  const fresh = read ? newRows(items, me.id, read.lastReadAt, NEW_SHOWN) : [];
  const unread = Math.max(read?.unread ?? 0, fresh.length);
  const listed = fresh.length > 0 && fresh[0].id !== hiddenUpTo;
  const nameOf = (id: string | null) => (id === me.id ? "You" : users.find((u) => u.id === id)?.name.split(" ")[0] ?? "Someone");
  const quiet = feed.isPending ? "Loading messages…" : feed.data ? "No messages yet. Say hello to the team." : "Open the team's messages";

  return (
    <div className={cn("sticky bottom-0 z-20 mt-auto w-fit max-w-full self-end rounded-2xl bg-own-bubble text-white shadow-xl shadow-own-bubble/40 transition-transform hover:-translate-y-0.5 motion-reduce:transition-none sm:w-80", open && "invisible")}>
      <span role="status" className="sr-only">
        {unread > 0 && `${unread} new in Team Chat`}
      </span>
      {unread > 0 && (
        <span className="pointer-events-none absolute -right-2 -top-2.5 rounded-full bg-error px-2 py-1 text-xs font-heading font-semibold leading-none text-white ring-2 ring-popover">
          <span className="font-number">{unread > 99 ? "99+" : unread}</span> new
        </span>
      )}
      <Link
        ref={link}
        href={TEAM_CHAT_PAGE}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || !teamChatPopup.canOpen()) return;
          e.preventDefault();
          teamChatPopup.open(e.currentTarget);
        }}
        className="block rounded-2xl p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <span className="flex items-center gap-3 pr-1.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <MessagesSquare className="h-5 w-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-2 text-base font-heading font-semibold leading-tight">
              Team Chat
              {latest && !listed && <span className="ml-auto shrink-0 text-[11px] font-number font-normal max-sm:hidden">{lastSeenLabel(latest.at)}</span>}
            </span>
            {!listed && (
              <span className="truncate text-xs font-body max-sm:hidden">
                {latest ? <><span className="font-semibold">{nameOf(latest.by)}:</span> {latest.text}</> : quiet}
              </span>
            )}
          </span>
        </span>
        {listed && (
          <span className="mt-2.5 flex flex-col gap-1.5 max-sm:hidden">
            {[...fresh].reverse().map((row) => (
              <span key={row.id} className="flex flex-col gap-0.5 rounded-xl bg-black/15 px-3 py-2 text-xs font-body duration-300 animate-in fade-in-0 motion-reduce:animate-none">
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 truncate font-semibold">{nameOf(row.by)}{row.customerName && ` · ${row.customerName}`}</span>
                  <span className="ml-auto shrink-0 text-[11px] font-number">{lastSeenLabel(row.at)}</span>
                </span>
                <span className="line-clamp-2 [overflow-wrap:anywhere]">{row.text}</span>
              </span>
            ))}
          </span>
        )}
      </Link>
      {listed && (
        <button
          type="button"
          onClick={() => {
            setHiddenUpTo(fresh[0].id);
            link.current?.focus({ preventScroll: true });
          }}
          aria-label="Hide new messages"
          title="Hide"
          className="absolute right-2 top-4 flex h-7 w-7 items-center justify-center rounded-full outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white max-sm:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
