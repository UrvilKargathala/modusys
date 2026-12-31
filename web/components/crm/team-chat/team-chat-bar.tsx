"use client";

import Link from "next/link";
import { ChevronRight, MessagesSquare } from "lucide-react";
import { latestRows } from "@/lib/chat/latest";
import { useTeamFeed, useTeamUnread, type TeamFilters } from "@/lib/chat/team-chat";
import { lastSeenLabel } from "@/lib/chat/when";
import { useCurrentUser } from "@/lib/auth/session";
import { useOrgUsers } from "@/lib/store/users-store";

const REFRESH_MS = 10_000;
const EVERYTHING: TeamFilters = { view: "all", customer: "", person: "", q: "" };

export function TeamChatBar() {
  const me = useCurrentUser();
  const users = useOrgUsers();
  const unread = useTeamUnread();
  const feed = useTeamFeed(EVERYTHING, REFRESH_MS);
  const latest = latestRows(feed.data?.items ?? [], 1)[0];
  const sender = latest && (latest.by === me.id ? "You" : users.find((u) => u.id === latest.by)?.name.split(" ")[0] ?? "Someone");
  const quiet = feed.isPending ? "Loading messages…" : feed.data ? "No messages yet. Say hello to the team." : "Open the team's messages";

  return (
    <Link
      href="/crm?tab=team-chat&chat=all"
      className="sticky bottom-0 z-20 mt-auto flex items-center gap-3 rounded-xl border border-grey-100 bg-popover px-3 py-2.5 shadow-lg outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary lg:px-4"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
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
        </span>
        <span className="truncate text-xs font-body text-grey-600">
          {latest ? <><span className="font-medium text-grey-800">{sender}:</span> {latest.text}</> : quiet}
        </span>
      </span>
      {latest && <span className="shrink-0 text-xs font-number text-grey-500 max-sm:hidden">{lastSeenLabel(latest.at)}</span>}
      <span className="flex shrink-0 items-center gap-1 text-sm font-body font-medium text-primary">
        <span className="max-sm:sr-only">Open chat</span>
        <ChevronRight className="h-4 w-4" />
      </span>
    </Link>
  );
}
