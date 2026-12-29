"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ListChecks, PanelRight, Search, Upload } from "lucide-react";
import { ActivityFeed } from "@/components/crm/pipeline/customer-panel/activity-feed";
import { ChatDetails } from "@/components/crm/team-chat/chat-details";
import { ChatAvatar, TeamAvatar } from "@/components/crm/team-chat/chat-avatar";
import { TeamChatInput, type Drafts, type ReplyTo, type TeamChatInputHandle } from "@/components/crm/team-chat/team-chat-input";
import { TeamFeed, type TeamFeedHandle } from "@/components/crm/team-chat/team-feed";
import { headerButton } from "@/components/crm/team-chat/header-button";
import { SelectField } from "@/components/shared/select-field";
import { Input } from "@/components/ui/input";
import { useRefreshWork, useTeamCustomers, type TeamFilters } from "@/lib/chat/team-chat";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";
import { shortAddress } from "@shared/customer-address";

export function Conversation({
  customerId,
  startPending,
  drafts,
  opened,
  onBack,
  onOpenCustomer,
  details,
}: {
  customerId: string;
  startPending: boolean;
  drafts: Drafts;
  opened: boolean;
  onBack: () => void;
  onOpenCustomer: (customerId: string) => void;
  details: { fits: boolean; open: boolean; onToggle: () => void };
}) {
  const [pending, setPending] = useState(startPending);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [found, setFound] = useState({ q: "", person: "" });
  const [replyTo, setReplyTo] = useState<ReplyTo | null>(null);
  const [dragging, setDragging] = useState(false);
  const [tools, setTools] = useState<HTMLElement | null>(null);
  const users = useOrgUsers();
  const customers = useCustomers();
  const list = useTeamCustomers();
  const refresh = useRefreshWork();
  const input = useRef<TeamChatInputHandle>(null);
  const feed = useRef<TeamFeedHandle>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const listed = list.data?.customers.find((c) => c.id === customerId);
  const customer = customers.find((c) => c.id === customerId);
  const name = customerId ? (customer?.name ?? listed?.name ?? "Customer") : "All team";
  const pendingCount = customerId ? (listed?.pending ?? 0) : (list.data?.pending ?? 0);
  const ticket = !!customerId && !pending;
  const filters: TeamFilters = { view: pending ? "pending" : "all", customer: customerId, ...found };

  const clearSearch = () => {
    clearTimeout(searchTimer.current);
    setSearchOpen(false);
    setSearch("");
    setFound({ q: "", person: "" });
  };

  const showPending = () => {
    setPending(!pending);
    clearSearch();
  };

  const reply = (to: ReplyTo) => {
    setReplyTo(to);
    input.current?.focus();
  };

  return (
    <div className="flex h-full">
      <section aria-label={name} className="flex h-full min-w-0 flex-1 flex-col">
        <header className="flex min-h-16 items-center gap-1 border-b border-grey-100 bg-white/60 px-2 py-2 max-md:bg-card max-md:pt-[calc(0.5rem+env(safe-area-inset-top))] sm:px-4">
          <button type="button" onClick={onBack} aria-label="Back to the list" className={cn(headerButton, "md:hidden")}>
            <ArrowLeft className="h-4 w-4" />
          </button>
          {customerId ? <ChatAvatar name={name} className="h-10 w-10 text-xs" /> : <TeamAvatar />}
          <div className="min-w-0 flex-1 px-2">
            <h2 className="truncate text-base font-heading font-semibold text-grey-900">
              {customerId ? (
                <button type="button" onClick={() => customerPanelStore.open(customerId)} title="Open customer details" className="max-w-full truncate align-bottom hover:text-primary hover:underline">{name}</button>
              ) : (
                name
              )}
            </h2>
            <p className="truncate text-xs font-heading text-grey-600">{pending ? "Pending tasks and open services" : customerId ? (customer && shortAddress(customer)) || "Same chat as in the ticket" : "Everyone can see this chat"}</p>
          </div>
          <button
            type="button"
            aria-pressed={pending}
            onClick={showPending}
            aria-label={`${pendingCount} pending`}
            className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-heading", pending ? "border-primary bg-primary text-white" : "border-grey-200 text-grey-800 hover:bg-light-600")}
          >
            <ListChecks className="h-4 w-4" />
            <span><span className="font-number">{pendingCount}</span><span className="hidden sm:inline"> pending</span></span>
          </button>
          <div ref={setTools} className="flex shrink-0 items-center" />
          {!ticket && (
            <button type="button" onClick={() => (searchOpen ? clearSearch() : setSearchOpen(true))} aria-expanded={searchOpen} aria-label={searchOpen ? "Close search" : "Search and filter"} title={searchOpen ? "Close search" : "Search and filter"} className={cn(headerButton, searchOpen && "bg-primary-transparent text-primary")}>
              <Search className="h-4 w-4" />
            </button>
          )}
          {details.fits && (
            <button type="button" onClick={details.onToggle} aria-pressed={details.open} aria-label={details.open ? "Hide details" : "Show details"} title={details.open ? "Hide details" : "Show details"} className={cn(headerButton, details.open && "bg-primary-transparent text-primary")}>
              <PanelRight className="h-4 w-4" />
            </button>
          )}
        </header>

        {searchOpen && !ticket && (
          <div className="grid grid-cols-1 gap-2 border-b border-grey-100 bg-white/60 px-3 py-2 max-md:bg-card sm:px-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
            <Input
              autoFocus
              value={search}
              aria-label="Search messages, tasks and services"
              placeholder="Search messages and tasks"
              className="h-9"
              onChange={(e) => {
                const text = e.target.value;
                setSearch(text);
                clearTimeout(searchTimer.current);
                searchTimer.current = setTimeout(() => setFound((f) => ({ ...f, q: text.trim() })), 300);
              }}
            />
            <SelectField
              aria-label={pending ? "Pending with" : "Filter by person"}
              value={found.person}
              onChange={(e) => {
                const person = e.target.value;
                setFound((f) => ({ ...f, person }));
              }}
              className="h-9 w-full rounded-lg border border-grey-100 bg-card px-3 text-sm font-heading text-grey-900 outline-none focus:border-primary"
            >
              <option value="">All people</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </SelectField>
          </div>
        )}

        {ticket ? (
          <ActivityFeed customerId={customerId} customerName={name} teamDrafts={drafts} tools={tools} />
        ) : (
          <div
            className="relative flex min-h-0 flex-1 flex-col"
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
                <span className="text-sm font-heading text-primary">Drop files to attach</span>
              </div>
            )}
            <TeamFeed key={JSON.stringify(filters)} ref={feed} filters={filters} marksRead={!customerId && !pending && !found.q && !found.person} opened={opened} tools={tools} onReply={reply} onOpenCustomer={onOpenCustomer} />
            <TeamChatInput
              ref={input}
              replyTo={replyTo}
              onClearReply={() => setReplyTo(null)}
              customerId={customerId}
              drafts={drafts}
              onSent={() => {
                feed.current?.goToEnd();
                setPending(false);
                clearSearch();
                return refresh();
              }}
            />
          </div>
        )}
      </section>
      {details.fits && details.open && <ChatDetails customerId={customerId} onShowPending={() => {
            clearSearch();
            setPending(true);
          }} />}
    </div>
  );
}
