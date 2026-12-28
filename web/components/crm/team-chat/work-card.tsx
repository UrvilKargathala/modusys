"use client";

import { createElement, useState } from "react";
import Link from "next/link";
import { Calendar, Check, ListTodo, Paperclip, Play, Reply, Wrench } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { dmy } from "@/components/crm/services/service-date";
import { ServiceStatusBadge } from "@/components/crm/services/service-status-badge";
import { Tick, type FilePicker } from "@/components/crm/pipeline/customer-panel/message-bubble";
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
import type { CardFile, TaskCard, WorkCard as Card } from "@shared/team-chat";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

function CardFiles({ files, onOpen, picker }: { files: CardFile[]; onOpen: (id: string) => void; picker?: FilePicker }) {
  return (
    <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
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
              className={cn("relative flex h-20 w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-grey-100 bg-light-600 p-1.5", ticked && "ring-2 ring-primary")}
            >
              {f.type === "image" ? (
                <img src={f.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <>
                  {createElement(f.type === "video" ? Play : fileIcon(f.name, f.type), { className: "h-5 w-5 text-grey-500" })}
                  <span className="line-clamp-2 w-full break-all text-center text-[10px] font-body text-grey-600">{f.name}</span>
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

function TaskPeople({ card, nameOf }: { card: TaskCard; nameOf: (id: string) => string }) {
  const user = useCurrentUser();
  const refresh = useRefreshWork();
  const [saving, setSaving] = useState("");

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
    <ul className="flex flex-col gap-1.5">
      {card.people.map((p) => (
        <li key={p.taskId} className="flex min-h-7 flex-wrap items-center gap-2 text-xs font-body text-grey-700">
          <span className="min-w-0 flex-1 truncate">
            Given to <span className="font-medium text-grey-900">{nameOf(p.assigneeId)}</span>
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", p.completed ? "bg-success-transparent text-success" : "bg-warning-transparent text-grey-700")}>
            {p.completed ? "Done" : "Pending"}
          </span>
          {canToggleTask(user, { assigneeId: p.assigneeId, createdById: card.createdById }) && (
            <Button type="button" size="xs" variant={p.completed ? "outline" : "default"} disabled={saving === p.taskId} onClick={() => void toggle(p.taskId, !p.completed)}>
              {!p.completed && <Check />}
              {p.completed ? "Reopen" : "Mark done"}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function WorkCard({
  card,
  inTicket = false,
  onOpenFile,
  onReply,
  picker,
}: {
  card: Card;
  inTicket?: boolean;
  onOpenFile: (id: string) => void;
  onReply?: () => void;
  picker?: FilePicker;
}) {
  const user = useCurrentUser();
  const users = useOrgUsers();
  const nameOf = (id: string | null) => users.find((u) => u.id === id)?.name ?? "Someone";
  const isTask = card.type === "task";
  const priority = isTask ? getPriority(card.priority) : null;
  const mine = isTask ? card.people.find((p) => canSeeTask(user, { assigneeId: p.assigneeId, createdById: card.createdById })) : undefined;
  const due = isTask ? card.dueDate : card.date;
  const filesBelow = inTicket && isTask;
  const link = buttonVariants({ variant: "ghost", size: "xs" });

  return (
    <article
      aria-label={isTask ? `Task: ${card.title}` : `Service for ${card.customerName}`}
      className={cn("mx-auto flex w-full max-w-md flex-col gap-2 rounded-xl border border-l-4 border-grey-100 bg-card p-3 shadow-sm", isTask ? "border-l-primary" : "border-l-orange")}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-body text-grey-500">
        <span className={cn("inline-flex items-center gap-1 font-semibold uppercase tracking-wide", isTask ? "text-primary" : "text-orange")}>
          {isTask ? <ListTodo className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
          {isTask ? "Task" : "Service"}
        </span>
        {priority && priority.key !== "normal" && (
          <span className={cn("rounded-full px-2 py-0.5 font-medium", priority.light, priority.solid)}>{priority.label}</span>
        )}
        {!inTicket && card.customerName && (
          card.customerId ? (
            <button type="button" onClick={() => customerPanelStore.open(card.customerId!)} className="min-w-0 truncate font-medium text-primary hover:underline">
              {card.customerName}
            </button>
          ) : (
            <span className="min-w-0 truncate font-medium text-grey-700">{card.customerName}</span>
          )
        )}
      </div>

      <p className="whitespace-pre-wrap break-words text-sm font-body font-medium text-grey-900">{isTask ? card.title : card.work}</p>
      {isTask && card.description && <p className="line-clamp-4 whitespace-pre-wrap break-words text-xs font-body text-grey-600">{card.description}</p>}

      {isTask ? (
        <TaskPeople card={card} nameOf={nameOf} />
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-xs font-body text-grey-700">
          {card.assigneeId && <span>Given to <span className="font-medium text-grey-900">{nameOf(card.assigneeId)}</span></span>}
          <ServiceStatusBadge status={card.status} />
        </div>
      )}

      {card.files.length > 0 &&
        (filesBelow ? (
          <span className="inline-flex items-center gap-1 text-xs font-body text-grey-500">
            <Paperclip className="h-3.5 w-3.5" />
            <span className="font-number">{card.files.length}</span> {card.files.length === 1 ? "file" : "files"}
          </span>
        ) : (
          <CardFiles files={card.files} onOpen={onOpenFile} picker={picker} />
        ))}

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-grey-100 pt-2 text-[11px] font-body text-grey-500">
        <span className="min-w-0 flex-1">
          {nameOf(card.createdById)} · <span className="font-number">{time(card.createdAt)}</span>
        </span>
        {due && (
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            <span className="font-number">{dmy(due)}</span>
          </span>
        )}
        {onReply && (
          <button type="button" onClick={onReply} className={link}>
            <Reply /> Reply
          </button>
        )}
        {mine && (
          <button
            type="button"
            className={link}
            onClick={() => {
              customerPanelStore.close();
              taskPanelStore.open(mine.taskId);
            }}
          >
            Open task
          </button>
        )}
        {!isTask && (
          <Link href={`/crm?tab=services&service=${card.id}`} onClick={() => customerPanelStore.close()} className={link}>
            Open service
          </Link>
        )}
      </div>
    </article>
  );
}
