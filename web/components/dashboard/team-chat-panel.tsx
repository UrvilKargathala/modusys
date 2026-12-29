"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Circle, ListTodo, MessagesSquare, Paperclip, Wrench } from "lucide-react";
import { ChatAvatar } from "@/components/crm/team-chat/chat-avatar";
import { WorkRow } from "@/components/crm/team-chat/chat-details";
import { DashboardPanel } from "@/components/dashboard/dashboard-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { latestRows, type LatestRow } from "@/lib/chat/latest";
import { useRefreshWork, useTeamFeed, useTeamUnread, type TeamFilters } from "@/lib/chat/team-chat";
import { lastSeenLabel } from "@/lib/chat/when";
import { tasksStore } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";
import type { WorkCard } from "@shared/team-chat";

const SHOWN = 5;
const SHOWN_ON_PHONE = 3;
const REFRESH_MS = 10_000;

const everything: TeamFilters = { view: "all", customer: "", person: "", q: "" };
const pendingOnly: TeamFilters = { ...everything, view: "pending" };

const chatLink = (customerId: string | null) => `/crm?tab=team-chat&chat=${customerId ?? "all"}`;
const linkCls = "text-xs font-heading text-primary hover:underline";
const phoneHidden = (index: number) => index >= SHOWN_ON_PHONE && "max-md:hidden";

function Half({ title, count, link, query, empty, children }: { title: string; count?: number; link?: ReactNode; query: { isPending: boolean; isError: boolean; data?: unknown; refetch: () => unknown }; empty: string | false; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-1 px-3 py-4">
      <div className="flex min-h-5 items-baseline justify-between gap-3 px-2">
        <h4 className="text-sm font-heading font-semibold text-grey-900">
          {title}
          {!!count && <span className="font-number font-normal text-grey-600"> {count}</span>}
        </h4>
        {link}
      </div>
      {query.isPending ? (
        <div className="flex flex-col gap-2 px-2 pt-1" aria-label={`Loading ${title.toLowerCase()}`}>
          {[1, 2, 3].map((n) => <Skeleton key={n} className="h-11 w-full" />)}
        </div>
      ) : query.isError && !query.data ? (
        <p role="alert" className="px-2 pt-1 text-xs font-heading text-grey-700">
          Could not load this.{" "}
          <button type="button" onClick={() => void query.refetch()} className="text-primary hover:underline">Try again</button>
        </p>
      ) : empty ? (
        <p className="px-2 pt-1 text-xs font-heading text-grey-600">{empty}</p>
      ) : (
        <ul className="flex flex-col">{children}</ul>
      )}
    </section>
  );
}

function MessageRow({ row, name }: { row: LatestRow; name: string }) {
  return (
    <Link href={chatLink(row.customerId)} className="flex items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-light-600 focus-visible:ring-2 focus-visible:ring-primary">
      <ChatAvatar name={name} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[13px] font-heading text-grey-900"><span className="font-semibold">{name.split(" ")[0]}</span>: {row.text}</span>
        <span className="flex min-w-0 items-center gap-2 text-xs font-heading text-grey-600">
          <span className="min-w-0 truncate">{row.customerName || "All team"}</span>
          {row.files > 0 && (
            <span className="flex shrink-0 items-center gap-1">
              <Paperclip className="h-3 w-3" />
              <span><span className="font-number">{row.files}</span> {row.files === 1 ? "file" : "files"}</span>
            </span>
          )}
        </span>
      </span>
      <span className="shrink-0 self-start pt-0.5 text-[11px] font-number text-grey-600">{lastSeenLabel(row.at)}</span>
    </Link>
  );
}

function PendingRow({ card, nameOf }: { card: WorkCard; nameOf: (id: string | null) => string }) {
  const refresh = useRefreshWork();
  const [saving, setSaving] = useState(false);
  const waiting = card.type === "task" ? card.people.filter((p) => !p.completed) : [];
  const only = waiting.length === 1 ? waiting[0] : null;

  const finish = async (taskId: string) => {
    setSaving(true);
    try {
      await tasksStore.setCompleted(taskId, true);
      await refresh();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not update the task. Try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-start gap-1">
      {only ? (
        <button type="button" disabled={saving} onClick={() => void finish(only.taskId)} aria-label={`Mark done for ${nameOf(only.assigneeId)}: ${card.type === "task" ? card.title : ""}`} title="Mark done" className="mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-grey-600 hover:bg-success/10 hover:text-success disabled:opacity-50">
          <Circle className="h-5 w-5" />
        </button>
      ) : (
        <span className="mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center text-grey-600">
          {card.type === "task" ? <ListTodo className="h-4 w-4" /> : <Wrench className="h-4 w-4" />}
        </span>
      )}
      <div className="min-w-0 flex-1"><WorkRow card={card} withCustomer withIcon={false} /></div>
    </div>
  );
}

export function TeamChatPanel() {
  const feed = useTeamFeed(everything, REFRESH_MS);
  const pending = useTeamFeed(pendingOnly, REFRESH_MS);
  const unread = useTeamUnread();
  const users = useOrgUsers();
  const nameOf = (id: string | null) => users.find((u) => u.id === id)?.name ?? "Someone";
  const latest = latestRows(feed.data?.items ?? [], SHOWN);
  const work = (pending.data?.items ?? []).filter((i) => i.type !== "message");

  return (
    <DashboardPanel
      icon={MessagesSquare}
      tone="bg-primary-transparent text-primary"
      title="Team Chat"
      className="h-auto"
      bodyClassName="grid grid-cols-1 divide-y divide-grey-100 p-0 lg:grid-cols-2 lg:divide-x lg:divide-y-0"
      actions={
        <>
          {unread > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-heading text-white"><span className="font-number">{unread > 99 ? "99+" : unread}</span> new</span>}
          <Link href={chatLink(null)} className={linkCls}>Open chat</Link>
        </>
      }
    >
      <Half title="Latest messages" query={feed} empty={latest.length === 0 && "No messages yet. Open the chat to send the first one."}>
        {latest.map((row, i) => <li key={row.id} className={cn(phoneHidden(i))}><MessageRow row={row} name={nameOf(row.by)} /></li>)}
      </Half>
      <Half title="Pending work" count={work.length} query={pending} empty={work.length === 0 && "Nothing is pending."} link={work.length > 0 && <Link href={`${chatLink(null)}&view=pending`} className={linkCls}>Show all</Link>}>
        {work.slice(-SHOWN).reverse().map((card, i) => <li key={card.id} className={cn(phoneHidden(i))}><PendingRow card={card} nameOf={nameOf} /></li>)}
      </Half>
    </DashboardPanel>
  );
}
