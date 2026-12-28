import { z } from "zod";
import type { TaskPriority } from "./constants/priority";
import type { FileKind } from "./file-types";
import type { ServiceStatus } from "./services";
import { taskChatMessages, type ChatFile, type TaskChatMessage } from "./task-chat";
import { canSeeTask } from "./task-rules";

export const TEAM_PAGE = 40;

const SAME_TASK_MS = 5000;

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
  createdAt: string;
  files: CardFile[];
};

export type TaskCard = Omit<CardTask, "assigneeId" | "completed"> & {
  type: "task";
  people: { taskId: string; assigneeId: string; completed: boolean }[];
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
  for (const { assigneeId, completed, ...task } of sorted) {
    const person = { taskId: task.id, assigneeId, completed };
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
  })
  .refine((b) => b.text || b.files.length > 0 || b.voice, "Write a message or add a file");
