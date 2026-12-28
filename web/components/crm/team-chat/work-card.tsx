"use client";

import { createElement, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Circle, CircleCheck, ListTodo, Paperclip, Play, Reply, Wrench } from "lucide-react";
import { dmy } from "@/components/crm/services/service-date";
import { ServiceStatusBadge } from "@/components/crm/services/service-status-badge";
import { BubbleFrame, Tick, type FilePicker } from "@/components/crm/pipeline/customer-panel/message-bubble";
import { fileIcon } from "@/components/shared/attached-files";
import { useCurrentUser } from "@/lib/auth/session";
import { useRefreshWork } from "@/lib/chat/team-chat";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { taskPanelStore } from "@/lib/store/task-panel-store";
import { tasksStore } from "@/lib/store/tasks-store";
import { toastStore } from "@/lib/store/toast-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";
import { getPriority } from "@shared/constants/priority";
import { canSeeTask, canToggleTask } from "@shared/task-rules";
import type { CardFile, ServiceCard, TaskCard, WorkCard as Card } from "@shared/team-chat";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

const doneAt = (iso: string | null) => (iso ? (dmy(iso) === dmy(new Date().toISOString()) ? time(iso) : dmy(iso)) : "");

const iconButton = "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-grey-600 hover:bg-grey-900/10 hover:text-grey-900";

export function CustomerTag({ id, name, onOpen = customerPanelStore.open }: { id: string | null; name: string; onOpen?: (customerId: string) => void }) {
  if (!name) return null;
  if (!id) return <span className="min-w-0 truncate text-xs font-heading text-grey-600">{name}</span>;
  return (
    <button type="button" onClick={() => onOpen(id)} className="min-w-0 truncate text-xs font-heading text-primary hover:underline">
      {name}
    </button>
  );
}

function CardFiles({ files, onOpen, picker }: { files: CardFile[]; onOpen: (id: string) => void; picker?: FilePicker }) {
  return (
    <ul className="mt-2 grid grid-cols-3 gap-1.5">
      {files.map((f) => {
        const ticked = picker?.isTicked(f.id);
        return (
          <li key={f.id}>
            <button
              type="button"
              title={f.name}
              aria-label={`${picker ? "Select" : "Open"} ${f.name}`}
              aria-pressed={ticked}
              onClick={() => (picker ? picker.toggle(f.id) : onOpen(f.id))}
              className={cn("relative flex h-20 w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-lg bg-light-600 p-1.5", ticked && "ring-2 ring-primary")}
            >
              {f.type === "image" ? (
                <img src={f.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <>
                  {createElement(f.type === "video" ? Play : fileIcon(f.name, f.type), { className: "h-5 w-5 text-grey-600" })}
                  <span className="line-clamp-2 w-full break-all text-center text-[10px] text-grey-700">{f.name}</span>
                </>
              )}
              {picker && <Tick on={!!ticked} className="absolute left-1 top-1" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function TaskStatus({ card, withDescription = false }: { card: TaskCard; withDescription?: boolean }) {
  const user = useCurrentUser();
  const users = useOrgUsers();
  const refresh = useRefreshWork();
  const [saving, setSaving] = useState("");
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? "Someone";
  const priority = getPriority(card.priority);
  const mine = card.people.find((p) => canSeeTask(user, { assigneeId: p.assigneeId, createdById: card.createdById }));

  const toggle = async (taskId: string, completed: boolean) => {
    setSaving(taskId);
    try {
      await tasksStore.setCompleted(taskId, completed);
      await refresh();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not update the task. Try again.", "error");
    } finally {
      setSaving("");
    }
  };

  return (
    <section aria-label={`Task: ${card.title}`} className="flex flex-col">
      {withDescription && card.description && <p className="line-clamp-4 whitespace-pre-wrap break-words text-xs text-grey-700">{card.description}</p>}
      <div className="flex min-h-7 items-center gap-1.5 text-xs text-grey-700">
        <ListTodo className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          Task
          {priority.key !== "normal" && `, ${priority.label.toLowerCase()} priority`}
          {card.dueDate && <>, due <span className="font-number">{dmy(card.dueDate)}</span></>}
        </span>
        {mine && (
          <button
            type="button"
            aria-label="Open task"
            title="Open task"
            className={iconButton}
            onClick={() => {
              customerPanelStore.close();
              taskPanelStore.open(mine.taskId);
            }}
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
        )}
      </div>
      <ul className="flex flex-col">
        {card.people.map((p) => {
          const label = `${p.completed ? "Reopen" : "Mark done"} for ${nameOf(p.assigneeId)}`;
          const icon = p.completed ? <CircleCheck className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5" />;
          return (
            <li key={p.taskId} className="flex min-h-8 items-center gap-1.5 text-sm">
              {canToggleTask(user, { assigneeId: p.assigneeId, createdById: card.createdById }) ? (
                <button type="button" aria-label={label} title={p.completed ? "Reopen" : "Mark done"} disabled={saving === p.taskId} onClick={() => void toggle(p.taskId, !p.completed)} className={cn(iconButton, "-ml-1 disabled:opacity-50")}>
                  {icon}
                </button>
              ) : (
                <span className="-ml-1 flex h-7 w-7 shrink-0 items-center justify-center text-grey-500">{icon}</span>
              )}
              <span className="min-w-0 flex-1 truncate">{nameOf(p.assigneeId)}</span>
              <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] text-grey-900", p.completed ? "bg-success/10" : "bg-warning/20")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", p.completed ? "bg-success" : "bg-warning")} />
                {p.completed ? <span>Done <span className="font-number">{doneAt(p.completedAt)}</span></span> : "Pending"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ServiceState({ card, nameOf }: { card: ServiceCard; nameOf: (id: string) => string }) {
  return (
    <section aria-label={`Service for ${card.customerName}`} className="flex flex-col">
      <div className="flex min-h-7 items-center gap-1.5 text-xs text-grey-700">
        <Wrench className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          Service{card.date && <>, <span className="font-number">{dmy(card.date)}</span></>}
        </span>
        <Link href={`/crm?tab=services&service=${card.id}`} onClick={() => customerPanelStore.close()} aria-label="Open service" title="Open service" className={iconButton}>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="flex min-h-8 items-center gap-2 text-sm">
        <span className="min-w-0 flex-1 truncate">{card.assigneeId ? nameOf(card.assigneeId) : "No person set"}</span>
        <ServiceStatusBadge status={card.status} />
      </div>
    </section>
  );
}

export function WorkCard({
  card,
  inTicket = false,
  follows,
  onOpenFile,
  onReply,
  onOpenCustomer,
  picker,
}: {
  card: Card;
  inTicket?: boolean;
  follows?: boolean;
  onOpenFile: (id: string) => void;
  onReply?: () => void;
  onOpenCustomer?: (customerId: string) => void;
  picker?: FilePicker;
}) {
  const users = useOrgUsers();
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? "Someone";
  const isTask = card.type === "task";
  const description = isTask ? card.description : "";

  return (
    <BubbleFrame
      senderId={card.createdById}
      follows={follows}
      label={!inTicket && card.customerName && <CustomerTag id={card.customerId} name={card.customerName} onOpen={onOpenCustomer} />}
      meta={time(card.createdAt)}
      footer={isTask ? <TaskStatus card={card} /> : <ServiceState card={card} nameOf={nameOf} />}
      actions={
        onReply && (
          <button type="button" onClick={onReply} aria-label="Reply" title="Reply" className="flex h-6 w-6 items-center justify-center rounded-full text-grey-500 opacity-0 transition-opacity hover:bg-light-600 hover:text-grey-700 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
            <Reply className="h-3.5 w-3.5" />
          </button>
        )
      }
    >
      <p className="whitespace-pre-wrap break-words">{isTask ? card.title : card.work}</p>
      {description && <p className="mt-1 line-clamp-4 whitespace-pre-wrap break-words text-xs opacity-85">{description}</p>}
      {card.files.length > 0 &&
        (inTicket && isTask ? (
          <span className="mt-1 inline-flex items-center gap-1 text-xs opacity-85">
            <Paperclip className="h-3.5 w-3.5" />
            <span className="font-number">{card.files.length}</span> {card.files.length === 1 ? "file" : "files"}
          </span>
        ) : (
          <CardFiles files={card.files} onOpen={onOpenFile} picker={picker} />
        ))}
    </BubbleFrame>
  );
}
