"use client";

import { useState, type ReactNode } from "react";
import { ListChecks, Search } from "lucide-react";
import { ChatAvatar, TeamAvatar } from "@/components/crm/team-chat/chat-avatar";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useTeamCustomers, useTeamUnread } from "@/lib/chat/team-chat";
import { lastSeenLabel } from "@/lib/chat/when";
import { useCustomers } from "@/lib/store/customers-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";
import { shortAddress } from "@shared/customer-address";
import type { ChatPreview } from "@shared/team-chat";

function Row({ name, avatar, last, hint, selected, badge, onOpen }: { name: string; avatar?: ReactNode; last?: ChatPreview | null; hint?: string; selected: boolean; badge?: ReactNode; onOpen: () => void }) {
  const users = useOrgUsers();
  const by = last?.by && users.find((u) => u.id === last.by)?.name.split(" ")[0];
  return (
    <li>
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={onOpen}
        className={cn("flex w-full items-center gap-3 border-b border-l-[3px] border-b-grey-100/70 py-3 pl-3 pr-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary", selected ? "border-l-primary bg-primary-200/70 dark:bg-primary-100" : "border-l-transparent hover:bg-light-600")}
      >
        {avatar ?? <ChatAvatar name={name} className="h-10 w-10 text-xs" />}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-heading font-semibold text-grey-900">{name}</span>
            {last && <span className="shrink-0 text-[11px] font-number text-grey-600">{lastSeenLabel(last.at)}</span>}
          </span>
          <span className="flex min-h-5 items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-xs font-heading text-grey-600">{last ? `${by ? `${by}: ` : ""}${last.text}` : hint}</span>
            {badge}
          </span>
        </span>
      </button>
    </li>
  );
}

export function CustomerList({ selected, onSelect }: { selected: string; onSelect: (customerId: string) => void }) {
  const [query, setQuery] = useState("");
  const list = useTeamCustomers();
  const everyone = useCustomers();
  const unread = useTeamUnread();
  const q = query.trim().toLowerCase();
  const active = list.data?.customers ?? [];
  const addressOf = (id: string) => {
    const c = everyone.find((x) => x.id === id);
    return c ? shortAddress(c) : "";
  };
  const shown = active.filter((c) => `${c.name} ${addressOf(c.id)}`.toLowerCase().includes(q));
  const quiet = q ? everyone.filter((c) => !active.some((a) => a.id === c.id) && `${c.name} ${shortAddress(c)}`.toLowerCase().includes(q)) : [];

  return (
    <div className="flex h-full min-h-0 flex-col bg-white/60">
      <div className="relative flex h-16 shrink-0 items-center border-b border-grey-100 px-3">
        <Search className="pointer-events-none absolute left-6 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-500" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search customers" placeholder="Search customers" className="h-10 rounded-full pl-9" />
      </div>
      <nav aria-label="Team Chat conversations" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {list.isPending ? (
          <div className="flex flex-col gap-3 p-3" aria-label="Loading customers">
            {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-11 w-full" />)}
          </div>
        ) : (
          <>
            {list.isError && !list.data && (
              <p role="alert" className="px-3 py-2 text-xs font-heading text-grey-700">
                Could not load the customer list.{" "}
                <button type="button" onClick={() => void list.refetch()} className="text-primary hover:underline">Try again</button>
              </p>
            )}
            <ul>
              {!q && (
                <Row
                  name="All team"
                  avatar={<TeamAvatar />}
                  last={list.data?.last}
                  hint="Messages, tasks and services"
                  selected={selected === ""}
                  onOpen={() => onSelect("")}
                  badge={unread > 0 && <span aria-label={`${unread} new`} className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-number text-white">{unread > 99 ? "99+" : unread}</span>}
                />
              )}
              {shown.map((c) => (
                <Row
                  key={c.id}
                  name={c.name}
                  last={c.last}
                  selected={selected === c.id}
                  onOpen={() => onSelect(c.id)}
                  badge={c.pending > 0 && <span aria-label={`${c.pending} pending`} title={`${c.pending} pending`} className="flex shrink-0 items-center gap-1 rounded-full bg-warning/20 px-1.5 py-0.5 text-[11px] font-number text-grey-900"><ListChecks className="h-3 w-3" />{c.pending}</span>}
                />
              ))}
              {quiet.map((c) => (
                <Row key={c.id} name={c.name} hint={shortAddress(c) || "No messages yet"} selected={selected === c.id} onOpen={() => onSelect(c.id)} />
              ))}
            </ul>
            {q && shown.length + quiet.length === 0 && <p className="px-3 py-6 text-center text-sm font-heading text-grey-600">No customer matches “{query.trim()}”.</p>}
          </>
        )}
      </nav>
    </div>
  );
}
