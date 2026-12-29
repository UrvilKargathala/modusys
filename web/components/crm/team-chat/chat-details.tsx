"use client";

import { createElement, useMemo, useState } from "react";
import Link from "next/link";
import { ListTodo, Mail, Phone, Play, Wrench } from "lucide-react";
import { dmy } from "@/components/crm/services/service-date";
import { MediaLightbox } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import { ChatAvatar, TeamAvatar } from "@/components/crm/team-chat/chat-avatar";
import { fileIcon } from "@/components/shared/attached-files";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/lib/auth/session";
import { filesIn, teamFilesIn, type ChatFile } from "@/lib/chat/chat-files";
import { useCustomerWork, useTeamFeed, type TeamFilters } from "@/lib/chat/team-chat";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { useCustomerMessages } from "@/lib/store/customer-messages-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useEffectivePipelineStages } from "@/lib/store/custom-pipeline-stages-store";
import { taskPanelStore } from "@/lib/store/task-panel-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { stageColorTokens } from "@shared/constants/pipelineStages";
import { fileTypeLabel, formatFileSize } from "@shared/file-types";
import { canSeeTask } from "@shared/task-rules";
import { openCards, type WorkCard } from "@shared/team-chat";

const WORK_SHOWN = 4;
const PHOTOS_SHOWN = 6;
const FILES_SHOWN = 4;

const everything: TeamFilters = { view: "all", customer: "", person: "", q: "" };

const heading = "text-sm font-heading font-semibold text-grey-900";
const showAll = "text-xs font-heading text-primary hover:underline";
const row = "flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left";

export function WorkRow({ card, withCustomer, withIcon = true }: { card: WorkCard; withCustomer: boolean; withIcon?: boolean }) {
  const user = useCurrentUser();
  const users = useOrgUsers();
  const first = (id: string | null) => users.find((u) => u.id === id)?.name.split(" ")[0] ?? "Someone";
  const isTask = card.type === "task";
  const mine = isTask && card.people.find((p) => canSeeTask(user, { assigneeId: p.assigneeId, createdById: card.createdById }));
  const waiting = isTask ? card.people.filter((p) => !p.completed).map((p) => first(p.assigneeId)) : card.assigneeId ? [first(card.assigneeId)] : [];
  const date = isTask ? card.dueDate : card.date;
  const inside = (
    <>
      {withIcon && (
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-warning/20 text-grey-900">
          {isTask ? <ListTodo className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 break-words text-[13px] font-heading text-grey-900">{isTask ? card.title : card.work}</span>
        <span className="truncate text-xs font-heading text-grey-600">
          {[withCustomer && card.customerName, waiting.join(", ")].filter(Boolean).join(", ") || "No person set"}
          {date && <>, {isTask ? "due " : ""}<span className="font-number">{dmy(date)}</span></>}
        </span>
      </span>
    </>
  );
  if (!isTask) return <Link href={`/crm?tab=services&service=${card.id}`} className={`${row} hover:bg-light-600`}>{inside}</Link>;
  if (!mine) return <div className={row}>{inside}</div>;
  return <button type="button" onClick={() => taskPanelStore.open(mine.taskId)} className={`${row} hover:bg-light-600`}>{inside}</button>;
}

function Work({ cards, failed, withCustomer, onShowPending }: { cards?: WorkCard[]; failed: boolean; withCustomer: boolean; onShowPending: () => void }) {
  return (
    <section aria-label="Pending work" className="flex flex-col gap-1 border-b border-grey-100 px-3 py-4">
      <div className="flex items-baseline justify-between px-2">
        <h3 className={heading}>Pending{cards && cards.length > 0 && <span className="font-number font-normal text-grey-600"> {cards.length}</span>}</h3>
        {cards && cards.length > WORK_SHOWN && <button type="button" onClick={onShowPending} className={showAll}>Show all</button>}
      </div>
      {cards ? (
        cards.length === 0 ? <p className="px-2 pt-1 text-xs font-heading text-grey-600">Nothing is pending.</p> : cards.slice(-WORK_SHOWN).reverse().map((c) => <WorkRow key={c.id} card={c} withCustomer={withCustomer} />)
      ) : failed ? (
        <p role="alert" className="px-2 pt-1 text-xs font-heading text-grey-600">Could not load the pending work.</p>
      ) : (
        <div className="flex flex-col gap-2 px-2 pt-1" aria-label="Loading pending work"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
      )}
    </section>
  );
}

function Files({ files }: { files: ChatFile[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const newest = useMemo(() => [...files].reverse(), [files]);
  const photos = newest.filter((f) => f.type === "image");
  const others = newest.filter((f) => f.type !== "image");
  const index = newest.findIndex((f) => f.id === openId);
  const more = photos.length > PHOTOS_SHOWN || others.length > FILES_SHOWN;
  return (
    <section aria-label="Files in this chat" className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-baseline justify-between">
        <h3 className={heading}>Files{files.length > 0 && <span className="font-number font-normal text-grey-600"> {files.length}</span>}</h3>
        {more && <button type="button" onClick={() => setAll(!all)} className={showAll}>{all ? "Show less" : "Show all"}</button>}
      </div>
      {files.length === 0 && <p className="text-xs font-heading text-grey-600">No files yet.</p>}
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-1.5">
          {photos.slice(0, all ? undefined : PHOTOS_SHOWN).map((f) => (
            <li key={f.id}>
              <button type="button" onClick={() => setOpenId(f.id)} aria-label={`Open ${f.name}`} title={f.name} className="block aspect-square w-full overflow-hidden rounded-lg bg-light-600">
                <img src={f.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="-mx-2 flex flex-col">
          {others.slice(0, all ? undefined : FILES_SHOWN).map((f) => (
            <li key={f.id}>
              <button type="button" onClick={() => setOpenId(f.id)} aria-label={`Open ${f.name}`} className={`${row} items-center hover:bg-light-600`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-transparent text-primary">
                  {createElement(f.type === "video" ? Play : fileIcon(f.name, f.type), { className: "h-4 w-4" })}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-heading text-grey-900">{f.name}</span>
                  <span className="text-[11px] font-heading text-grey-600">
                    {fileTypeLabel(f.name)}
                    {f.sizeBytes !== undefined && <>, <span className="font-number">{formatFileSize(f.sizeBytes)}</span></>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {index !== -1 && <MediaLightbox items={newest} index={index} onClose={() => setOpenId(null)} onNavigate={(i) => setOpenId(newest[i].id)} />}
    </section>
  );
}

function TeamDetails({ onShowPending }: { onShowPending: () => void }) {
  const pending = useTeamFeed({ ...everything, view: "pending" });
  const feed = useTeamFeed(everything);
  const people = useOrgUsers();
  const files = useMemo(() => teamFilesIn(feed.data?.items ?? []), [feed.data]);
  return (
    <>
      <div className="flex flex-col items-center gap-1 border-b border-grey-100 px-5 py-5 text-center">
        <TeamAvatar className="mb-1 h-14 w-14" />
        <span className="text-base font-heading font-semibold text-grey-900">All team</span>
        <span className="text-xs font-heading text-grey-600"><span className="font-number">{people.length}</span> people</span>
      </div>
      <Work cards={pending.data?.items.filter((i) => i.type !== "message")} failed={pending.isError} withCustomer onShowPending={onShowPending} />
      <Files files={files} />
    </>
  );
}

function CustomerDetails({ customerId, onShowPending }: { customerId: string; onShowPending: () => void }) {
  const customer = useCustomers().find((c) => c.id === customerId);
  const stages = useEffectivePipelineStages();
  const work = useCustomerWork(customerId);
  const messages = useCustomerMessages(customerId);
  const files = useMemo(() => [...filesIn(messages), ...(work.data ?? []).flatMap((c) => (c.type === "service" ? c.files : []))], [messages, work.data]);
  const stage = stages.find((s) => s.key === customer?.stage);
  const colors = stage && stageColorTokens[stage.color];
  const phone = customer?.mobile?.replace(/[^\d+]/g, "");
  return (
    <>
      {customer && (
        <div className="flex flex-col items-center gap-1.5 border-b border-grey-100 px-5 py-5 text-center">
          <ChatAvatar name={customer.name} className="mb-1 h-14 w-14 text-base" />
          <span className="max-w-full break-words text-base font-heading font-semibold text-grey-900">{customer.name}</span>
          {stage && colors && (
            <span className="rounded-full px-2.5 py-0.5 text-xs font-heading" style={{ backgroundColor: colors.light, color: colors.solid }}>{stage.label}</span>
          )}
          {phone && <a href={`tel:${phone}`} className="flex items-center gap-1.5 text-xs text-grey-700 hover:text-primary"><Phone className="h-3.5 w-3.5" /><span className="font-number">{customer.mobile}</span></a>}
          {customer.email && <a href={`mailto:${customer.email}`} className="flex max-w-full items-center gap-1.5 text-xs font-heading text-grey-700 hover:text-primary"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{customer.email}</span></a>}
          <button type="button" onClick={() => customerPanelStore.open(customerId)} className={showAll}>Open ticket</button>
        </div>
      )}
      <Work cards={work.data && openCards(work.data, {})} failed={work.isError} withCustomer={false} onShowPending={onShowPending} />
      <Files files={files} />
    </>
  );
}

export function ChatDetails({ customerId, onShowPending }: { customerId: string; onShowPending: () => void }) {
  return (
    <aside aria-label="Chat details" className="h-full w-72 shrink-0 overflow-y-auto overscroll-contain border-l border-grey-100 bg-white/60 2xl:w-80">
      {customerId ? <CustomerDetails customerId={customerId} onShowPending={onShowPending} /> : <TeamDetails onShowPending={onShowPending} />}
    </aside>
  );
}
