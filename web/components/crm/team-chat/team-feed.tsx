"use client";

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ListChecks, MessagesSquare, SquareCheck } from "lucide-react";
import { MediaLightbox } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import { MessageBubble } from "@/components/crm/pipeline/customer-panel/message-bubble";
import { headerButton } from "@/components/crm/team-chat/header-button";
import type { ReplyTo } from "@/components/crm/team-chat/team-chat-input";
import { CustomerTag, TaskStatus, WorkCard } from "@/components/crm/team-chat/work-card";
import { BulkDownloadBar, useBulkDownload } from "@/components/shared/bulk-download";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { asBubble, teamFilesIn } from "@/lib/chat/chat-files";
import { deleteTeamMessage, useMarkTeamRead, useRefreshWork, useTeamFeed, type TeamFilters, type TeamItem, type TeamMessageItem } from "@/lib/chat/team-chat";
import { day, dayLabel, followsOn } from "@/lib/chat/when";
import { toastStore } from "@/lib/store/toast-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";

const NO_ITEMS: TeamItem[] = [];

const sent = (item: TeamItem) => ({ by: item.type === "message" ? item.senderId : item.createdById, at: item.createdAt });

const continues = (item: TeamItem, before: TeamItem | undefined) => !!before && before.customerName === item.customerName && followsOn(sent(item), sent(before));

export type TeamFeedHandle = { goToEnd: () => void };

export const TeamFeed = forwardRef<TeamFeedHandle, {
  filters: TeamFilters;
  marksRead: boolean;
  opened: boolean;
  tools: HTMLElement | null;
  onReply: (to: ReplyTo) => void;
  onOpenCustomer: (customerId: string) => void;
}>(function TeamFeed({ filters, marksRead, opened, tools, onReply, onOpenCustomer }, ref) {
  const [openFileId, setOpenFileId] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [scrolledUp, setScrolledUp] = useState(false);
  const users = useOrgUsers();
  const feed = useTeamFeed(filters);
  const refresh = useRefreshWork();
  const markRead = useMarkTeamRead();
  const items = feed.data?.items ?? NO_ITEMS;
  const files = useMemo(() => teamFilesIn(items), [items]);
  const bulk = useBulkDownload(files, "Team Chat");
  const openIndex = files.findIndex((f) => f.id === openFileId);
  const pending = filters.view === "pending";

  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const away = useRef(false);
  const lastTop = useRef(0);
  const keepFromBottom = useRef<number | null>(null);

  const newest = items.at(-1)?.id;
  const latestMarkRead = useRef(markRead);
  useEffect(() => {
    latestMarkRead.current = markRead;
  });
  useEffect(() => {
    if (newest && marksRead && (opened || list.current?.offsetParent)) void latestMarkRead.current();
  }, [newest, marksRead, opened]);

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
  const picker = bulk.selecting ? bulk : undefined;

  useImperativeHandle(ref, () => ({ goToEnd }));

  const card = (item: Exclude<TeamItem, TeamMessageItem>, follows = false) => (
    <WorkCard
      key={item.id}
      card={item}
      follows={follows}
      picker={picker}
      onOpenFile={setOpenFileId}
      onOpenCustomer={onOpenCustomer}
      onReply={() => onReply({ type: item.type, id: item.id, name: nameOf(item.createdById), text: item.type === "task" ? item.title : item.work, customerId: item.customerId })}
    />
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {bulk.selecting ? (
        <div className="border-b border-grey-100 bg-card px-3 py-2">
          <BulkDownloadBar bulk={bulk} />
        </div>
      ) : (
        files.length > 0 &&
        tools &&
        createPortal(
          <button type="button" onClick={bulk.startSelecting} aria-label="Select files to download" title="Select files to download" className={headerButton}>
            <SquareCheck className="h-4 w-4" />
          </button>,
          tools
        )
      )}

      <div
        ref={list}
        onScroll={onScroll}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-primary-100/60"
      >
        <div ref={content} className="flex w-full flex-col gap-3 px-3 py-4 sm:px-6">
          {feed.isPending ? (
            <div className="flex flex-col gap-3" aria-label="Loading Team Chat">
              <Skeleton className="h-16 w-2/3" />
              <Skeleton className="h-32 w-full max-w-md" />
              <Skeleton className="ml-auto h-16 w-2/3" />
            </div>
          ) : feed.isError && !feed.data ? (
            <EmptyState icon={MessagesSquare} message="Could not load Team Chat. Check your connection." cta={{ label: "Try again", onClick: () => void feed.refetch() }} />
          ) : items.length === 0 ? (
            <EmptyState icon={pending ? ListChecks : MessagesSquare} message={filters.q || filters.person ? "Nothing matches this search." : pending ? "Nothing is pending." : "No messages yet. Say hello to the team."} />
          ) : (
            <>
              {feed.data?.hasMore && (
                <Button type="button" variant="outline" size="sm" className="mx-auto" disabled={loadingOlder} onClick={() => void older()}>
                  {loadingOlder ? "Loading…" : "Show older"}
                </Button>
              )}
              {items.map((item, i) => {
                const newDay = i === 0 || day(items[i - 1].createdAt) !== day(item.createdAt);
                const follows = continues(item, items[i - 1]);
                return (
                  <div key={item.id} className={cn("flex flex-col gap-3", follows && "-mt-2")}>
                    {newDay && (
                      <span className="mx-auto my-1 rounded-full border border-grey-100 bg-white/95 px-3 py-1 text-[11px] font-number text-grey-700">{dayLabel(item.createdAt)}</span>
                    )}
                    {item.type !== "message" ? (
                      card(item, follows)
                    ) : (
                      <MessageBubble
                        message={asBubble(item, item.customerId)}
                        replyTo={item.replyTo && asBubble(item.replyTo, null)}
                        follows={follows}
                        label={item.customerName && <CustomerTag id={item.customerId} name={item.customerName} onOpen={onOpenCustomer} />}
                        footer={item.tasks.length > 0 && item.tasks.map((t) => <TaskStatus key={t.id} card={t} />)}
                        onReply={() =>
                          onReply({ type: "message", id: item.id, name: nameOf(item.senderId), text: item.text || item.pdfName || (item.kind === "voice" ? "Voice note" : "Photo"), customerId: item.customerId })
                        }
                        onOpenFile={setOpenFileId}
                        picker={picker}
                        team={{ canDelete: item.canDelete, onDelete: () => void remove(item) }}
                      />
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {scrolledUp && (
        <div className="relative z-10 h-0">
          <button
            type="button"
            onClick={goToEnd}
            className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-heading text-white"
          >
            Go to newest <ArrowDown className="h-3 w-3" />
          </button>
        </div>
      )}

      {openIndex !== -1 && (
        <MediaLightbox items={files} index={openIndex} onClose={() => setOpenFileId(null)} onNavigate={(i) => setOpenFileId(files[i].id)} />
      )}
    </div>
  );
});
