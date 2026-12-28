"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, MessagesSquare, Search, SlidersHorizontal, SquareCheck, Upload } from "lucide-react";
import { MediaLightbox } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import { MessageBubble } from "@/components/crm/pipeline/customer-panel/message-bubble";
import { CustomerSelect } from "@/components/crm/tasks/customer-select";
import { TeamChatInput, type ReplyTo, type TeamChatInputHandle } from "@/components/crm/team-chat/team-chat-input";
import { WorkCard } from "@/components/crm/team-chat/work-card";
import { BulkDownloadBar, useBulkDownload } from "@/components/shared/bulk-download";
import { EmptyState } from "@/components/shared/empty-state";
import { SelectField } from "@/components/shared/select-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CURRENT_USER_ID } from "@/lib/auth/session";
import { filesIn, type ChatFile } from "@/lib/chat/chat-files";
import { deleteTeamMessage, useMarkTeamRead, useRefreshWork, useTeamFeed, type TeamFilters, type TeamItem, type TeamMessageItem } from "@/lib/chat/team-chat";
import type { CustomerMessage } from "@/lib/store/customer-messages-store";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { toastStore } from "@/lib/store/toast-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";

const NO_ITEMS: TeamItem[] = [];
const EVERYTHING: TeamFilters = { view: "all", customer: "", person: "", q: "" };

const asBubble = (m: Omit<CustomerMessage, "customerId" | "status">, customerId: string | null): CustomerMessage => ({ ...m, customerId: customerId ?? "", status: "sent" });

const filesOf = (items: TeamItem[]): ChatFile[] =>
  items.flatMap((item) => (item.type === "message" ? [...filesIn([asBubble(item, item.customerId)]), ...item.tasks.flatMap((t) => t.files)] : item.files));

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB");

export function TeamChatTab() {
  const [filters, setFilters] = useState(EVERYTHING);
  const [search, setSearch] = useState("");
  const [replyTo, setReplyTo] = useState<ReplyTo | null>(null);
  const [openFileId, setOpenFileId] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [scrolledUp, setScrolledUp] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const users = useOrgUsers();
  const feed = useTeamFeed(filters);
  const refresh = useRefreshWork();
  const markRead = useMarkTeamRead();
  const items = feed.data?.items ?? NO_ITEMS;
  const files = useMemo(() => filesOf(items), [items]);
  const bulk = useBulkDownload(files, "Team Chat");
  const openIndex = files.findIndex((f) => f.id === openFileId);

  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const input = useRef<TeamChatInputHandle>(null);
  const away = useRef(false);
  const lastTop = useRef(0);
  const keepFromBottom = useRef<number | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const newest = items.at(-1)?.id;
  const latestMarkRead = useRef(markRead);
  useEffect(() => {
    latestMarkRead.current = markRead;
  });
  useEffect(() => {
    if (newest) void latestMarkRead.current();
  }, [newest]);

  useEffect(() => {
    const box = list.current;
    const inner = content.current;
    if (!box || !inner) return;
    const observer = new ResizeObserver(() => {
      if (!away.current) box.scrollTop = box.scrollHeight;
    });
    observer.observe(box);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  const oldest = items[0]?.id;
  useLayoutEffect(() => {
    const box = list.current;
    if (!box || keepFromBottom.current === null) return;
    box.scrollTop = box.scrollHeight - keepFromBottom.current;
    keepFromBottom.current = null;
  }, [oldest]);

  const goToEnd = () => {
    away.current = false;
    setScrolledUp(false);
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  };

  const change = (next: Partial<TeamFilters>) => {
    goToEnd();
    bulk.stopSelecting();
    setFilters((f) => ({ ...f, ...next }));
  };

  const onScroll = () => {
    const box = list.current;
    if (!box) return;
    const up = box.scrollTop < lastTop.current;
    lastTop.current = box.scrollTop;
    if (box.scrollHeight - box.scrollTop - box.clientHeight <= 120) away.current = false;
    else if (up) away.current = true;
    setScrolledUp(away.current);
  };

  const older = async () => {
    const box = list.current;
    if (!box) return;
    setLoadingOlder(true);
    away.current = true;
    keepFromBottom.current = box.scrollHeight - box.scrollTop;
    try {
      await feed.loadOlder();
    } catch {
      keepFromBottom.current = null;
      toastStore.show("Could not load older messages. Try again.", "error");
    } finally {
      setLoadingOlder(false);
    }
  };

  const remove = async (message: TeamMessageItem) => {
    try {
      await deleteTeamMessage(message.id);
      await refresh();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not delete the message. Try again.", "error");
    }
  };

  const nameOf = (id: string | null) => users.find((u) => u.id === id)?.name ?? "Someone";
  const reply = (to: ReplyTo) => {
    setReplyTo(to);
    input.current?.focus();
  };
  const picker = bulk.selecting ? bulk : undefined;
  const filtered = filters.view === "work" || !!(filters.customer || filters.person || filters.q);
  const filterClass = "w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary";

  const card = (item: Exclude<TeamItem, TeamMessageItem>) => (
    <WorkCard
      key={item.id}
      card={item}
      picker={picker}
      onOpenFile={setOpenFileId}
      onReply={() => reply({ type: item.type, id: item.id, name: nameOf(item.createdById), text: item.type === "task" ? item.title : item.work, customerId: item.customerId })}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[auto_10rem_10rem_minmax(0,1fr)] lg:grid-cols-[auto_13rem_13rem_minmax(0,1fr)]">
        <div className="col-span-2 flex gap-2 md:col-span-1">
          <div role="group" aria-label="What to show" className="flex flex-1 rounded-lg bg-light-600 p-0.5">
            {([["all", "All"], ["work", "Work only"]] as const).map(([view, label]) => (
              <button
                key={view}
                type="button"
                aria-pressed={filters.view === view}
                onClick={() => change({ view })}
                className={cn("flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-body font-medium", filters.view === view ? "bg-card text-primary shadow-sm" : "text-grey-500 hover:text-grey-700")}
              >
                {label}
              </button>
            ))}
          </div>
          <Button type="button" variant="outline" size="icon-lg" aria-label="Filters and search" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)} className="relative md:hidden">
            <SlidersHorizontal />
            {(filters.customer || filters.person || filters.q) && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-error" />}
          </Button>
        </div>
        <div className={cn("min-w-0 md:block", !filtersOpen && "hidden")}>
          <CustomerSelect aria-label="Filter by customer" emptyLabel="All customers" value={filters.customer} onChange={(e) => change({ customer: e.target.value })} />
        </div>
        <div className={cn("min-w-0 md:block", !filtersOpen && "hidden")}>
          <SelectField aria-label="Filter by person" value={filters.person} onChange={(e) => change({ person: e.target.value })} className={filterClass}>
            <option value="">All people</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </SelectField>
        </div>
        <div className={cn("relative col-span-2 md:col-span-1 md:block", !filtersOpen && "hidden")}>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-400" />
          <Input
            value={search}
            aria-label="Search Team Chat"
            placeholder="Search messages, tasks and customers"
            className="h-9 pl-8"
            onChange={(e) => {
              const q = e.target.value;
              setSearch(q);
              clearTimeout(searchTimer.current);
              searchTimer.current = setTimeout(() => change({ q: q.trim() }), 300);
            }}
          />
        </div>
      </div>

      <div
        className="relative flex h-[calc(100dvh-26.5rem)] min-h-[22rem] md:h-[calc(100dvh-23.5rem)] lg:h-[calc(100dvh-15.5rem)] flex-col overflow-hidden rounded-xl border border-grey-100 bg-card shadow-sm"
        onDragOver={(e) => {
          e.preventDefault();
          if (e.dataTransfer.types.includes("Files")) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          input.current?.attach(e.dataTransfer.files);
        }}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm">
            <Upload className="h-8 w-8 text-primary" />
            <span className="text-sm font-body font-medium text-primary">Drop files to attach</span>
          </div>
        )}
        {bulk.selecting ? (
          <div className="border-b border-grey-100 bg-card px-3 py-2">
            <BulkDownloadBar bulk={bulk} />
          </div>
        ) : (
          files.length > 0 && (
            <button
              type="button"
              onClick={bulk.startSelecting}
              aria-label="Select files to download"
              title="Select files to download"
              className="absolute right-4 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-card text-grey-400 shadow-sm hover:text-primary"
            >
              <SquareCheck className="h-4 w-4" />
            </button>
          )
        )}

        <div
          ref={list}
          onScroll={onScroll}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-cover bg-center"
          style={{ backgroundImage: "url(/v748-toon-106.jpg)" }}
        >
          <div ref={content} className="flex flex-col gap-3 p-4">
            {feed.isPending ? (
              <div className="flex flex-col gap-3" aria-label="Loading Team Chat">
                <Skeleton className="h-16 w-2/3" />
                <Skeleton className="mx-auto h-32 w-full max-w-md" />
                <Skeleton className="ml-auto h-16 w-2/3" />
              </div>
            ) : feed.isError && !feed.data ? (
              <EmptyState icon={MessagesSquare} message="Could not load Team Chat. Check your connection." cta={{ label: "Try again", onClick: () => void feed.refetch() }} />
            ) : items.length === 0 ? (
              <EmptyState icon={MessagesSquare} message={filtered ? "Nothing matches these filters." : "No messages yet. Say hello to the team."} />
            ) : (
              <>
                {feed.data?.hasMore && (
                  <Button type="button" variant="outline" size="sm" className="mx-auto" disabled={loadingOlder} onClick={() => void older()}>
                    {loadingOlder ? "Loading…" : "Show older"}
                  </Button>
                )}
                {items.map((item, i) => (
                  <div key={item.id} className="flex flex-col gap-3">
                    {(i === 0 || day(items[i - 1].createdAt) !== day(item.createdAt)) && (
                      <span className="mx-auto rounded-full bg-grey-100 px-3 py-0.5 text-[11px] font-number font-medium text-grey-500">{day(item.createdAt)}</span>
                    )}
                    {item.type !== "message" ? (
                      card(item)
                    ) : (
                      <>
                        <div className="flex flex-col gap-1">
                          <MessageBubble
                            message={asBubble(item, item.customerId)}
                            replyTo={item.replyTo && asBubble(item.replyTo, null)}
                            onReply={() =>
                              reply({ type: "message", id: item.id, name: nameOf(item.senderId), text: item.text || item.pdfName || (item.kind === "voice" ? "Voice note" : "Photo"), customerId: item.customerId })
                            }
                            onOpenFile={setOpenFileId}
                            picker={picker}
                            team={{ canDelete: item.canDelete, onDelete: () => void remove(item) }}
                          />
                          {item.customerId && item.customerName && (
                            <button
                              type="button"
                              onClick={() => customerPanelStore.open(item.customerId!)}
                              className={cn(
                                "mx-9 max-w-[75%] truncate rounded-full bg-card px-2.5 py-0.5 text-[11px] font-body font-medium text-primary shadow-sm hover:underline",
                                item.senderId === CURRENT_USER_ID ? "self-end" : "self-start"
                              )}
                            >
                              {item.customerName}
                            </button>
                          )}
                        </div>
                        {item.tasks.map(card)}
                      </>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {scrolledUp && (
          <button
            type="button"
            onClick={goToEnd}
            className="absolute bottom-24 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-body font-medium text-white shadow-md"
          >
            Go to newest <ArrowDown className="h-3 w-3" />
          </button>
        )}

        <TeamChatInput
          ref={input}
          replyTo={replyTo}
          onClearReply={() => setReplyTo(null)}
          defaultCustomerId={filters.customer}
          onSent={() => {
            goToEnd();
            return refresh();
          }}
        />
      </div>

      {openIndex !== -1 && (
        <MediaLightbox items={files} index={openIndex} onClose={() => setOpenFileId(null)} onNavigate={(i) => setOpenFileId(files[i].id)} />
      )}
    </div>
  );
}
