"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, ArrowDown, Upload, Search, ChevronUp, ChevronDown, X, Star, SquareCheck } from "lucide-react";
import { BulkDownloadBar, useBulkDownload } from "@/components/shared/bulk-download";
import { EmptyState } from "@/components/shared/empty-state";
import { MediaLightbox } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import { MessageBubble } from "@/components/crm/pipeline/customer-panel/message-bubble";
import { MessageInput, type MessageInputHandle } from "@/components/crm/pipeline/customer-panel/message-input";
import { WorkCard } from "@/components/crm/team-chat/work-card";
import { filesIn } from "@/lib/chat/chat-files";
import { useCustomerWork } from "@/lib/chat/team-chat";
import { mergeTimeline } from "@/lib/chat/timeline";
import { useCustomerMessages, type CustomerMessage } from "@/lib/store/customer-messages-store";
import { useChatPresence } from "@/lib/store/chat-presence-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";
import type { WorkCard as Card } from "@shared/team-chat";

const NO_CARDS: Card[] = [];

const cardFiles = (cards: Card[]) => cards.flatMap((c) => (c.type === "service" ? c.files : []));

const cardText = (c: Card) => (c.type === "task" ? `${c.title} ${c.description}` : c.work);

export function ActivityFeed({ customerId, customerName }: { customerId: string; customerName: string }) {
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

  const work = useCustomerWork(customerId);
  const cards = work.data ?? NO_CARDS;
  const timeline = useMemo(() => mergeTimeline(messages, cards), [messages, cards]);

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

  const jumpToBottom = () => {
    scrolledUp.current = false;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    setUserScrolledUp(false);
  };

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
      ) : (
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
          {bulk.files.length > 0 && (
            <button
              type="button"
              onClick={bulk.startSelecting}
              aria-label="Select files to download"
              title="Select files to download"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-grey-400 shadow-sm hover:text-primary"
            >
              <SquareCheck className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setStarredOnly((v) => !v)}
            aria-label={starredOnly ? "Show all messages" : "Show starred messages"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full shadow-sm",
              starredOnly ? "bg-warning-100 text-warning-900" : "bg-card text-grey-400 hover:text-warning-900"
            )}
          >
            <Star className={cn("h-4 w-4", starredOnly && "fill-warning-900")} />
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search in chat"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-grey-400 shadow-sm hover:text-primary"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      )}

      <div ref={scrollRef} onScroll={handleScroll} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ backgroundImage: "url(/v748-toon-106.jpg)", backgroundSize: "cover", backgroundPosition: "center" }}>
        <div ref={contentRef} className="p-4">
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
                const msgDate = new Date(entry.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
                const prevDate = idx > 0 ? new Date(visible[idx - 1].createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : null;
                const showDate = idx === 0 || msgDate !== prevDate;
                const isCurrentMatch = matches[currentMatchIdx]?.id === entry.id;
                const message = entry.message;
                return (
                  <div
                    key={entry.id}
                    ref={(el) => {
                      if (el) messageRefs.current.set(entry.id, el);
                      else messageRefs.current.delete(entry.id);
                    }}
                    className={isCurrentMatch ? "-m-1 rounded-lg bg-warning-100/60 p-1 transition-colors" : undefined}
                  >
                    {showDate && (
                      <div className="flex justify-center py-2">
                        <span className="rounded-full bg-grey-100 px-3 py-0.5 text-[11px] font-body font-medium text-grey-500">
                          {msgDate}
                        </span>
                      </div>
                    )}
                    {message ? (
                      <MessageBubble
                        message={message}
                        replyTo={message.replyToMessageId ? messagesById.get(message.replyToMessageId) ?? null : null}
                        replyToImageIndex={message.replyToImageIndex}
                        onReply={(imageIndex?: number) => setReplyTarget({ message, imageIndex })}
                        onOpenFile={setOpenFileId}
                        picker={bulk.selecting ? bulk : undefined}
                      />
                    ) : (
                      <WorkCard card={entry.card} inTicket onOpenFile={setOpenFileId} picker={bulk.selecting ? bulk : undefined} />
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

      <MessageInput
        ref={messageInputRef}
        customerId={customerId}
        replyTarget={replyTarget?.message ?? null}
        replyImageIndex={replyTarget?.imageIndex}
        onClearReply={() => setReplyTarget(null)}
      />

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
