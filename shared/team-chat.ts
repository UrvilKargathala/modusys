import { z } from "zod";
import type { TaskPriority } from "./constants/priority";
import type { FileKind } from "./file-types";
import type { ServiceStatus } from "./services";
import { taskChatMessages, type ChatFile, type TaskChatMessage } from "./task-chat";
import { canSeeTask } from "./task-rules";

export const TEAM_PAGE = 40;

const SAME_TASK_MS = 5000;
const SAME_POST_MS = 10_000;
export const TASK_TITLE_MAX = 120;

type Person = { id: string; role: string };

export type CardFile = { id: string; type: FileKind; name: string; url: string; sizeBytes: number };

export type CardTask = {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  assigneeId: string;
  createdById: string;
  customerId: string | null;
  customerName: string;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  files: CardFile[];
};

export type TaskCard = Omit<CardTask, "assigneeId" | "completed" | "completedAt"> & {
  type: "task";
  people: { taskId: string; assigneeId: string; completed: boolean; completedAt: string | null }[];
};

export type ServiceCard = {
  type: "service";
  id: string;
  customerId: string | null;
  customerName: string;
  work: string;
  date: string;
  status: ServiceStatus;
  assigneeId: string | null;
  createdById: string;
  createdAt: string;
  files: CardFile[];
};

export type WorkCard = TaskCard | ServiceCard;

const byDate = (a: { id: string; createdAt: string }, b: { id: string; createdAt: string }) =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

export function groupTasks(tasks: CardTask[]): TaskCard[] {
  const sorted = [...tasks].sort(byDate);
  const cards: TaskCard[] = [];
  for (const { assigneeId, completed, completedAt, ...task } of sorted) {
    const person = { taskId: task.id, assigneeId, completed, completedAt };
    const same = cards.find(
      (c) =>
        c.title === task.title &&
        c.createdById === task.createdById &&
        c.customerId === task.customerId &&
        Date.parse(task.createdAt) - Date.parse(c.createdAt) < SAME_TASK_MS &&
        !c.people.some((p) => p.assigneeId === assigneeId)
    );
    if (same) same.people.push(person);
    else cards.push({ ...task, type: "task", people: [person] });
  }
  return cards;
}

type Posted = { id: string; senderId: string | null; text?: string; mentionedUserIds?: string[]; createdAt: string };

export function attachTasks<C extends WorkCard>(messages: Posted[], cards: C[]): { inMessage: Map<string, TaskCard>; alone: C[] } {
  const inMessage = new Map<string, TaskCard>();
  const alone = cards.filter((c) => {
    if (c.type !== "task") return true;
    const home = messages.find((m) => {
      const text = m.text?.trim() ?? "";
      return (
        !inMessage.has(m.id) &&
        m.senderId === c.createdById &&
        (text === c.title || text.slice(0, TASK_TITLE_MAX) === c.title) &&
        c.people.some((p) => m.mentionedUserIds?.includes(p.assigneeId)) &&
        Math.abs(Date.parse(m.createdAt) - Date.parse(c.createdAt)) < SAME_POST_MS
      );
    });
    if (home) inMessage.set(home.id, c);
    return !home;
  });
  return { inMessage, alone };
}

export const openCards = <C extends WorkCard>(cards: C[], { personId, search = "" }: { personId?: string; search?: string }): C[] => {
  const q = search.toLowerCase();
  return cards.filter((c) => {
    const waitingOn = c.type === "task" ? c.people.filter((p) => !p.completed).map((p) => p.assigneeId) : c.status === "done" ? [] : [c.assigneeId];
    const words = `${c.customerName} ${c.type === "task" ? `${c.title} ${c.description}` : c.work}`.toLowerCase();
    return waitingOn.length > 0 && (!personId || waitingOn.includes(personId)) && words.includes(q);
  });
};

export type ChatPreview = { at: string; by: string | null; text: string };

export type TeamCustomers = {
  last: ChatPreview | null;
  pending: number;
  customers: { id: string; name: string; pending: number; last: ChatPreview }[];
};

const NO_TEXT: Record<string, string> = { image: "Photo", voice: "Voice note", pdf: "File" };

export function previewLine(kind: string, text: string | null): string {
  const line = text?.replace(/\s+/g, " ").trim() || NO_TEXT[kind] || "";
  if (kind === "task") return `Task: ${line}`;
  return kind === "service" ? `Service: ${line}` : line;
}

export function feedPage<T extends { id: string; createdAt: string }>(lists: T[][], limit: number): { items: T[]; hasMore: boolean } {
  const all = lists.flat().sort((a, b) => byDate(b, a));
  return { items: all.slice(0, limit).reverse(), hasMore: all.length > limit };
}

export const canOpenTaskFile = (
  user: Person,
  task: { assigneeId: string; createdById: string; linkedCustomerId: string | null },
  sharedInTeamChat: boolean
) => canSeeTask(user, task) || task.linkedCustomerId !== null || sharedInTeamChat;

export const canDeleteTeamMessage = (user: Person, message: { senderId: string | null }) =>
  message.senderId === user.id || user.role === "super-admin";

export function mentionedIn(text: string, picked: string[], people: { id: string; name: string }[]): string[] {
  let left = text;
  const found = new Set<string>();
  const byLongestName = people.filter((p) => picked.includes(p.id)).sort((a, b) => b.name.length - a.name.length);
  for (const p of byLongestName) {
    const tag = `@${p.name}`;
    if (!left.includes(tag)) continue;
    found.add(p.id);
    left = left.split(tag).join(" ");
  }
  return picked.filter((id) => found.has(id));
}

export function teamMessageParts(text: string, files: ChatFile[], mentionedUserIds: string[]): TaskChatMessage[] {
  if (files.length === 0) return text ? [{ kind: "chat", text, mentionedUserIds }] : [];
  const parts = taskChatMessages(text, files, mentionedUserIds);
  return parts
    .map((p) => (p.text === "" ? { ...p, text: undefined } : p))
    .filter((p) => p.kind !== "chat" || p.text);
}

export const ticketText = (text: string | undefined, about: string | null) =>
  about ? `About "${about}"${text ? `: ${text}` : ""}` : text;

const id = z.string().min(1).max(60);

export const teamMessageInput = z
  .object({
    text: z.string().trim().max(4000, "Keep it under 4,000 letters").default(""),
    files: z.array(z.object({ key: z.string(), name: z.string() })).default([]),
    voice: z.object({ key: z.string().max(400), durationSec: z.number().int().min(0).max(3600) }).optional(),
    mentionedUserIds: z.array(id).max(30).default([]),
    customerId: id.nullish(),
    replyToId: id.nullish(),
    replyToTaskId: id.nullish(),
    replyToServiceId: id.nullish(),
    replyToTicketMessageId: id.nullish(),
  })
  .refine((b) => b.text || b.files.length > 0 || b.voice, "Write a message or add a file");
