"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, ArrowDown, Upload, Search, ChevronUp, ChevronDown, X, Star, SquareCheck } from "lucide-react";
import { BulkDownloadBar, useBulkDownload } from "@/components/shared/bulk-download";
import { EmptyState } from "@/components/shared/empty-state";
import { MediaLightbox } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import { MessageBubble } from "@/components/crm/pipeline/customer-panel/message-bubble";
import { MessageInput, type MessageInputHandle } from "@/components/crm/pipeline/customer-panel/message-input";
import { headerButton } from "@/components/crm/team-chat/header-button";
import { TeamChatInput, type Drafts, type ReplyTo, type TeamChatInputHandle } from "@/components/crm/team-chat/team-chat-input";
import { TaskStatus, WorkCard } from "@/components/crm/team-chat/work-card";
import { filesIn } from "@/lib/chat/chat-files";
import { useCustomerWork, useRefreshWork } from "@/lib/chat/team-chat";
import { mergeTimeline } from "@shared/chat-timeline";
import { day, dayLabel, followsOn } from "@/lib/chat/when";
import { customerMessagesStore, useCustomerMessages, type CustomerMessage } from "@/lib/store/customer-messages-store";
import { chatPresenceStore, useChatPresence } from "@/lib/store/chat-presence-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";
import { attachTasks, previewLine, type WorkCard as Card } from "@shared/team-chat";

const NO_CARDS: Card[] = [];

const sent = (e: { createdAt: string; message?: CustomerMessage; card?: Card }) => ({ by: e.message ? e.message.senderId : (e.card?.createdById ?? null), at: e.createdAt });

const cardFiles = (cards: Card[]) => cards.flatMap((c) => (c.type === "service" ? c.files : []));

const cardText = (c: Card) => (c.type === "task" ? `${c.title} ${c.description}` : c.work);

export function ActivityFeed({ customerId, customerName, teamDrafts, tools }: { customerId: string; customerName: string; teamDrafts?: Drafts; tools?: HTMLElement | null }) {
  const messages = useCustomerMessages(customerId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messageInputRef = useRef<MessageInputHandle>(null);
  const [userScrolledUp, setUserScrolledUp] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const dragCounter = useRef(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrolledUp = useRef(false);
  const lastTop = useRef(0);
  const [replyTarget, setReplyTarget] = useState<{ message: CustomerMessage; imageIndex?: number } | null>(null);
  const messagesById = new Map(messages.map((m) => [m.id, m]));

  const teamInputRef = useRef<TeamChatInputHandle>(null);
  const [teamReply, setTeamReply] = useState<ReplyTo | null>(null);
  const refreshWork = useRefreshWork();
  const work = useCustomerWork(customerId);
  const cards = work.data ?? NO_CARDS;
  const { inMessage, alone } = useMemo(() => attachTasks(messages, cards), [messages, cards]);
  const timeline = useMemo(() => mergeTimeline(messages, alone), [messages, alone]);

  const chatFiles = useMemo(() => timeline.flatMap((e) => (e.message ? filesIn([e.message]) : cardFiles([e.card]))), [timeline]);
  const [openFileId, setOpenFileId] = useState<string | null>(null);
  const openFileIndex = chatFiles.findIndex((f) => f.id === openFileId);
  const presence = useChatPresence(customerId);
  const orgUsers = useOrgUsers();
  const typingNames = presence
    .filter((p) => p.isTyping)
    .map((p) => orgUsers.find((u) => u.id === p.userId)?.name)
    .filter((n): n is string => !!n);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [matchIdx, setMatchIdx] = useState(0);
  const messageRefs = useRef(new Map<string, HTMLDivElement>());
  const findMatches = (value: string) => {
    const q = value.trim().toLowerCase();
    if (!q) return [];
    return timeline.filter((e) => (e.message ? e.message.kind !== "system" && e.message.text?.toLowerCase().includes(q) : cardText(e.card).toLowerCase().includes(q)));
  };
  const matches = findMatches(searchQuery);

  const currentMatchIdx = matches.length > 0 ? Math.min(matchIdx, matches.length - 1) : 0;

  const goToMatch = (idx: number) => {
    const m = matches[idx];
    if (!m) return;
    setMatchIdx(idx);
    messageRefs.current.get(m.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const nextMatches = findMatches(value);
    setMatchIdx(0);
    if (nextMatches.length > 0) {
      requestAnimationFrame(() => messageRefs.current.get(nextMatches[0].id)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
  };

  const [starredOnly, setStarredOnly] = useState(false);
  const visible = starredOnly ? timeline.filter((e) => e.message?.starred) : timeline;
  const bulk = useBulkDownload(
    visible.flatMap((e) => (e.card ? cardFiles([e.card]) : e.message.status === "sent" ? filesIn([e.message]) : [])),
    customerName
  );

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (!e.dataTransfer.types.includes("Files")) return;
    dragCounter.current += 1;
    setDragActive(true);
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setDragActive(false);
    }
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current = 0;
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      messageInputRef.current?.attachFiles(e.dataTransfer.files);
      teamInputRef.current?.attach(e.dataTransfer.files);
    }
  };

  useEffect(() => {
    fetch(`/api/customers/${customerId}/messages/read-receipts`, { method: "POST" }).catch(() => {});
  }, [customerId, messages.length]);

  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el || !content) return;
    const observer = new ResizeObserver(() => {
      if (!scrolledUp.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const movedUp = el.scrollTop < lastTop.current;
    lastTop.current = el.scrollTop;
    if (el.scrollHeight - el.scrollTop - el.clientHeight <= 120) scrolledUp.current = false;
    else if (movedUp) scrolledUp.current = true;
    setUserScrolledUp(scrolledUp.current);
  };

  const nameOf = (id: string | null) => orgUsers.find((u) => u.id === id)?.name ?? "Someone";
  const teamReplyTo = (to: Omit<ReplyTo, "customerId">) => {
    setTeamReply({ ...to, customerId });
    teamInputRef.current?.focus();
  };

  const jumpToBottom = () => {
    scrolledUp.current = false;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    setUserScrolledUp(false);
  };

  const toolButton = teamDrafts ? headerButton : "flex h-8 w-8 items-center justify-center rounded-full bg-card text-grey-400 shadow-sm hover:text-primary";
  const chatTools = (
    <div className={teamDrafts ? "flex items-center" : "absolute right-3 top-3 z-10 flex items-center gap-1.5"}>
      {bulk.files.length > 0 && (
        <button
          type="button"
          onClick={bulk.startSelecting}
          aria-label="Select files to download"
          title="Select files to download"
          className={toolButton}
        >
          <SquareCheck className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        onClick={() => setStarredOnly((v) => !v)}
        aria-label={starredOnly ? "Show all messages" : "Show starred messages"}
        className={cn(
          teamDrafts ? headerButton : "flex h-8 w-8 items-center justify-center rounded-full shadow-sm",
          teamDrafts && "max-sm:hidden",
          starredOnly ? "bg-warning-100 text-warning-900" : !teamDrafts && "bg-card text-grey-400 hover:text-warning-900"
        )}
      >
        <Star className={cn("h-4 w-4", starredOnly && "fill-warning-900")} />
      </button>
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label="Search in chat"
        className={toolButton}
      >
        <Search className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {dragActive && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm">
          <Upload className="h-8 w-8 text-primary" />
          <span className="text-sm font-body font-medium text-primary">Drop files to attach</span>
        </div>
      )}

      {bulk.selecting ? (
        <div className="border-b border-grey-100 bg-card px-3 py-2">
          <BulkDownloadBar bulk={bulk} />
        </div>
      ) : searchOpen ? (
        <div className="flex items-center gap-2 border-b border-grey-100 bg-card px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-grey-400" />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches.length > 0) goToMatch((currentMatchIdx + 1) % matches.length);
              if (e.key === "Escape") closeSearch();
            }}
            placeholder="Search in this chat…"
            className="flex-1 bg-transparent text-sm font-body text-grey-800 outline-none placeholder:text-grey-300"
          />
          {searchQuery.trim() && (
            <span className="shrink-0 text-xs font-number text-grey-400">
              {matches.length > 0 ? `${currentMatchIdx + 1}/${matches.length}` : "0/0"}
            </span>
          )}
          <button type="button" onClick={() => goToMatch((currentMatchIdx - 1 + matches.length) % matches.length)} disabled={matches.length === 0} aria-label="Previous match" className="rounded p-1 text-grey-400 hover:bg-light-600 disabled:opacity-30">
            <ChevronUp className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => goToMatch((currentMatchIdx + 1) % matches.length)} disabled={matches.length === 0} aria-label="Next match" className="rounded p-1 text-grey-400 hover:bg-light-600 disabled:opacity-30">
            <ChevronDown className="h-4 w-4" />
          </button>
          <button type="button" onClick={closeSearch} aria-label="Close search" className="rounded p-1 text-grey-400 hover:bg-light-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : teamDrafts ? (
        tools && createPortal(chatTools, tools)
      ) : (
        chatTools
      )}

      <div ref={scrollRef} onScroll={handleScroll} className={cn("relative min-h-0 flex-1 overflow-y-auto overscroll-contain", teamDrafts && "bg-primary-100/60")} style={teamDrafts ? undefined : { backgroundImage: "url(/v748-toon-106.jpg)", backgroundSize: "cover", backgroundPosition: "center" }}>
        <div ref={contentRef} className={teamDrafts ? "px-3 py-4 sm:px-6" : "p-4"}>
          {work.isError && !work.data && (
            <p role="alert" className="mx-auto mb-3 w-fit rounded-full bg-card px-3 py-1 text-xs font-body text-grey-600 shadow-sm">
              Could not load this customer&apos;s tasks.{" "}
              <button type="button" onClick={() => void work.refetch()} className="font-medium text-primary hover:underline">Try again</button>
            </p>
          )}
          {visible.length === 0 ? (
            <EmptyState icon={MessageCircle} message={starredOnly ? "No starred messages yet." : "No messages yet — start the conversation."} />
          ) : (
            <div className="flex flex-col gap-3">
              {visible.map((entry, idx) => {
                const before = visible[idx - 1];
                const showDate = !before || day(entry.createdAt) !== day(before.createdAt);
                const follows = !!teamDrafts && !!before && before.message?.kind !== "system" && followsOn(sent(entry), sent(before));
                const isCurrentMatch = matches[currentMatchIdx]?.id === entry.id;
                const message = entry.message;
                const taskIn = message && inMessage.get(message.id);
                return (
                  <div
                    key={entry.id}
                    ref={(el) => {
                      if (el) messageRefs.current.set(entry.id, el);
                      else messageRefs.current.delete(entry.id);
                    }}
                    className={cn(follows && "-mt-2", isCurrentMatch && "-m-1 rounded-lg bg-warning/25 p-1 transition-colors")}
                  >
                    {showDate && (
                      <div className="flex justify-center py-2">
                        <span className="rounded-full border border-grey-100 bg-white/95 px-3 py-1 text-[11px] font-number text-grey-700">
                          {dayLabel(entry.createdAt)}
                        </span>
                      </div>
                    )}
                    {message ? (
                      <MessageBubble
                        message={message}
                        follows={follows}
                        replyTo={message.replyToMessageId ? messagesById.get(message.replyToMessageId) ?? null : null}
                        replyToImageIndex={message.replyToImageIndex}
                        onReply={(imageIndex?: number) =>
                          teamDrafts
                            ? teamReplyTo({ type: "ticket", id: message.id, name: nameOf(message.senderId), text: previewLine(message.kind, message.text || message.pdfName || null) })
                            : setReplyTarget({ message, imageIndex })
                        }
                        onOpenFile={setOpenFileId}
                        picker={bulk.selecting ? bulk : undefined}
                        footer={taskIn && <TaskStatus card={taskIn} withDescription />}
                      />
                    ) : (
                      <WorkCard
                        card={entry.card}
                        inTicket
                        follows={follows}
                        onOpenFile={setOpenFileId}
                        onReply={teamDrafts && (() => teamReplyTo({ type: entry.card.type, id: entry.card.id, name: nameOf(entry.card.createdById), text: cardText(entry.card).trim() }))}
                        picker={bulk.selecting ? bulk : undefined}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {typingNames.length > 0 && (
        <div className="px-4 pb-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-light-600 px-3 py-1 text-xs font-body italic text-grey-500">
            {typingNames.join(", ")} {typingNames.length > 1 ? "are" : "is"} typing…
          </span>
        </div>
      )}

      {userScrolledUp && visible.length > 0 && (
        <div className="flex justify-center pb-1">
          <button
            type="button"
            onClick={jumpToBottom}
            className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-body font-medium text-white shadow-md"
          >
            New messages <ArrowDown className="h-3 w-3" />
          </button>
        </div>
      )}

      {teamDrafts ? (
        <TeamChatInput
          ref={teamInputRef}
          customerId={customerId}
          drafts={teamDrafts}
          replyTo={teamReply}
          onClearReply={() => setTeamReply(null)}
          onTyping={() => chatPresenceStore.notifyTyping(customerId)}
          onSent={() => {
            jumpToBottom();
            return Promise.all([customerMessagesStore.refetch(customerId), refreshWork()]);
          }}
        />
      ) : (
        <MessageInput
          ref={messageInputRef}
          customerId={customerId}
          replyTarget={replyTarget?.message ?? null}
          replyImageIndex={replyTarget?.imageIndex}
          onClearReply={() => setReplyTarget(null)}
        />
      )}

      {openFileIndex !== -1 && (
        <MediaLightbox
          items={chatFiles}
          index={openFileIndex}
          onClose={() => setOpenFileId(null)}
          onNavigate={(i) => setOpenFileId(chatFiles[i].id)}
        />
      )}
    </div>
  );
}
