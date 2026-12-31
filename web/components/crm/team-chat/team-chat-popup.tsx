"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Maximize2, X } from "lucide-react";
import { TeamChatInput, type ReplyTo, type TeamChatInputHandle } from "@/components/crm/team-chat/team-chat-input";
import { TeamFeed, type TeamFeedHandle } from "@/components/crm/team-chat/team-feed";
import { useRefreshWork, type TeamFilters } from "@/lib/chat/team-chat";
import { useCurrentUser } from "@/lib/auth/session";
import { tasksStore } from "@/lib/store/tasks-store";
import { TEAM_CHAT_PAGE, teamChatPopup, teamDrafts, useTeamChatPopupOpen } from "@/lib/store/team-chat-popup-store";
import { unsaved } from "@/lib/unsaved/unsaved-store";

export const TEAM_FILTERS: TeamFilters = { view: "all", customer: "", person: "", q: "" };

const headerAction = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white";

export function TeamChatPopup() {
  const open = useTeamChatPopupOpen();

  useEffect(() => teamChatPopup.reset, []);

  return open ? <Chat /> : null;
}

function Chat() {
  const router = useRouter();
  const drafts = teamDrafts(useCurrentUser().id);
  const refresh = useRefreshWork();
  const [replyTo, setReplyTo] = useState<ReplyTo | null>(null);
  const input = useRef<TeamChatInputHandle>(null);
  const feed = useRef<TeamFeedHandle>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  return createPortal(
    <section
      role="dialog"
      tabIndex={-1}
      aria-label="Team Chat"
      onKeyDown={(e) => {
        if (e.key === "Escape" && e.currentTarget.contains(e.target as Node)) teamChatPopup.close();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        input.current?.attach(e.dataTransfer.files);
      }}
      className="fixed bottom-20 right-4 z-40 flex h-[min(40rem,calc(100dvh-10rem))] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-grey-100 bg-popover shadow-2xl outline-none duration-200 animate-in fade-in-0 slide-in-from-bottom-4 motion-reduce:animate-none lg:bottom-6 lg:right-6 lg:h-[min(40rem,calc(100dvh-3rem))]"
    >
      <header className="flex items-center gap-1 bg-own-bubble py-3 pl-4 pr-2 text-white">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-heading font-semibold">Team Chat</h2>
          <p className="truncate text-xs font-body">Everyone can see this chat</p>
        </div>
        <Link href={TEAM_CHAT_PAGE} aria-label="Open full chat" title="Open full chat" className={headerAction}>
          <Maximize2 className="h-4 w-4" />
        </Link>
        <button type="button" onClick={teamChatPopup.close} aria-label="Close Team Chat" title="Close" className={headerAction}>
          <X className="h-5 w-5" />
        </button>
      </header>
      <TeamFeed
        ref={feed}
        filters={TEAM_FILTERS}
        marksRead
        opened
        tools={null}
        onReply={(to) => {
          setReplyTo(to);
          input.current?.focus();
        }}
        onOpenCustomer={(id) => void unsaved.leave(() => router.push(`/crm?tab=team-chat&chat=${id}`))}
      />
      <TeamChatInput
        ref={input}
        replyTo={replyTo}
        onClearReply={() => setReplyTo(null)}
        drafts={drafts}
        onSent={() => {
          feed.current?.goToEnd();
          void tasksStore.refetch();
          return refresh();
        }}
      />
    </section>,
    document.body
  );
}
