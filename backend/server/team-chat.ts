import "server-only";
import { Prisma, type TeamMessage } from "@prisma/client";
import { prisma } from "./prisma";
import { TEAM_CHAT_PAGE } from "@shared/notification-link";
import { CHAT_FILE_FOLDER, createMentionTasks } from "./mentions";
import { pushToComputers } from "./push";
import { deleteUploadIfUnused, headObject } from "./s3";
import { serializeService, serializeTask } from "./serialize";
import { SERVICE_WITH_FILES } from "./services";
import { TASK_WITH_FILES } from "./task-files";
import { addToGallery, readUploads } from "./uploads";
import type { TaskPriority } from "@shared/constants/priority";
import {
  canDeleteTeamMessage,
  feedPage,
  groupTasks,
  openCards,
  previewLine,
  TEAM_PAGE,
  teamMessageParts,
  ticketText,
  type CardFile,
  type CardTask,
  type ServiceCard,
  type TaskCard,
  type TeamCustomers,
  type WorkCard,
} from "@shared/team-chat";
import type { teamMessageInput } from "@shared/team-chat-input";
import type { z } from "zod";

type User = { id: string; name: string; role: string };

type TaskRow = Prisma.TaskGetPayload<{ include: typeof TASK_WITH_FILES }>;
type ServiceRow = Prisma.ServiceGetPayload<{ include: typeof SERVICE_WITH_FILES }>;

export type FeedQuery = {
  before?: Date;
  from?: Date;
  customerId?: string;
  personId?: string;
  pendingOnly: boolean;
  search?: string;
};

const cardFiles = (files: CardFile[]): CardFile[] => files.map(({ id, type, name, url, sizeBytes }) => ({ id, type, name, url, sizeBytes }));

const withoutChatFiles = (task: TaskRow): TaskRow => ({ ...task, files: task.files.filter((f) => !f.key.startsWith(`${CHAT_FILE_FOLDER}/`)) });

async function customerNames(ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  const rows = wanted.length ? await prisma.customer.findMany({ where: { id: { in: wanted } }, select: { id: true, name: true } }) : [];
  return new Map(rows.map((c) => [c.id, c.name]));
}

function toTaskCards(rows: TaskRow[], names: Map<string, string>): TaskCard[] {
  return groupTasks(
    rows.map((row): CardTask => {
      const t = serializeTask(row);
      return {
        id: t.id,
        title: t.title,
        description: t.description,
        dueDate: t.dueDate,
        priority: t.priority as TaskPriority,
        assigneeId: t.assigneeId,
        createdById: t.createdById,
        customerId: t.customerId,
        customerName: (t.customerId && names.get(t.customerId)) || "",
        completed: t.completed,
        completedAt: t.completedAt,
        createdAt: t.createdAt,
        files: cardFiles(t.files),
      };
    })
  );
}

function toServiceCards(rows: ServiceRow[], names: Map<string, string>): ServiceCard[] {
  return rows.map((row) => {
    const s = serializeService(row);
    return {
      type: "service",
      id: s.id,
      customerId: s.customerId,
      customerName: (s.customerId && names.get(s.customerId)) || s.customerName,
      work: s.work,
      date: s.date,
      status: s.status,
      assigneeId: s.assigneeId,
      createdById: s.createdById,
      createdAt: s.createdAt,
      files: cardFiles(s.files),
    };
  });
}

export async function customerWork(customerId: string): Promise<WorkCard[]> {
  const [tasks, services, names] = await Promise.all([
    prisma.task.findMany({ where: { linkedCustomerId: customerId }, include: TASK_WITH_FILES }),
    prisma.service.findMany({ where: { customerId, deletedAt: null }, include: SERVICE_WITH_FILES }),
    customerNames([customerId]),
  ]);
  return feedPage<WorkCard>([toTaskCards(tasks, names), toServiceCards(services, names)], Infinity).items;
}

const teamImageUrl = (id: string, i: number) => `/api/files/team_${id}?i=${i}`;

function messageBody(m: TeamMessage) {
  const imageUrls = m.imageKeys.map((_, i) => teamImageUrl(m.id, i));
  return {
    id: m.id,
    kind: m.kind as "chat" | "image" | "pdf" | "voice",
    senderId: m.senderId,
    text: m.text ?? undefined,
    mentionedUserIds: m.mentionedUserIds,
    audioUrl: m.audioKey ? `/api/files/team_${m.id}` : undefined,
    durationSec: m.durationSec ?? undefined,
    imageUrl: imageUrls[0],
    imageName: m.imageNames[0],
    imageUrls,
    imageNames: m.imageNames,
    pdfUrl: m.pdfKey ? `/api/files/team_${m.id}` : undefined,
    pdfName: m.pdfName ?? undefined,
    pdfSize: m.pdfSize ?? undefined,
    createdAt: m.createdAt.toISOString(),
  };
}

const firstLine = (text: string) => text.split("\n")[0].slice(0, 80);

async function repliedTo(rows: TeamMessage[]) {
  const ids = (pick: (m: TeamMessage) => string | null) => [...new Set(rows.map(pick).filter((id): id is string => !!id))];
  const [messageIds, taskIds, serviceIds] = [ids((m) => m.replyToId), ids((m) => m.replyToTaskId), ids((m) => m.replyToServiceId)];
  const [messages, tasks, services] = await Promise.all([
    messageIds.length ? prisma.teamMessage.findMany({ where: { id: { in: messageIds } } }) : [],
    taskIds.length ? prisma.task.findMany({ where: { id: { in: taskIds } }, select: { id: true, title: true, createdById: true } }) : [],
    serviceIds.length ? prisma.service.findMany({ where: { id: { in: serviceIds } }, select: { id: true, work: true, createdById: true } }) : [],
  ]);
  const about = (id: string, senderId: string, text: string) => ({ id, kind: "chat" as const, senderId, text });
  return (m: TeamMessage) => {
    const message = m.replyToId && messages.find((x) => x.id === m.replyToId);
    if (message) return messageBody(message);
    const task = m.replyToTaskId && tasks.find((x) => x.id === m.replyToTaskId);
    if (task) return about(task.id, task.createdById, `Task: ${task.title}`);
    const service = m.replyToServiceId && services.find((x) => x.id === m.replyToServiceId);
    if (service) return about(service.id, service.createdById, `Service: ${firstLine(service.work)}`);
    return null;
  };
}

async function openWork({ customerId, ...filter }: { customerId?: string; personId?: string; search?: string }): Promise<WorkCard[]> {
  const chats = customerId ? [] : await prisma.teamMessage.findMany({ where: { customerId: null, taskIds: { isEmpty: false } }, select: { taskIds: true } });
  const shown: Prisma.TaskWhereInput = customerId
    ? { linkedCustomerId: customerId }
    : { OR: [{ linkedCustomerId: { not: null } }, { id: { in: chats.flatMap((m) => m.taskIds) } }] };
  const waiting = await prisma.task.findMany({ where: { AND: [shown, { status: { not: "completed" } }] }, select: { title: true }, distinct: ["title"] });
  const [tasks, services] = await Promise.all([
    prisma.task.findMany({ where: { AND: [shown, { title: { in: waiting.map((t) => t.title) } }] }, include: TASK_WITH_FILES }),
    prisma.service.findMany({ where: { customerId, deletedAt: null, status: { not: "done" } }, include: SERVICE_WITH_FILES }),
  ]);
  const names = await customerNames([...tasks.map((t) => t.linkedCustomerId), ...services.map((s) => s.customerId)]);
  return openCards(feedPage<WorkCard>([toTaskCards(tasks, names), toServiceCards(services, names)], Infinity).items, filter);
}

type LastRow = { customerId: string | null; name: string | null; createdAt: Date; by: string | null; kind: string; text: string | null };

const preview = (r: LastRow) => ({ at: r.createdAt.toISOString(), by: r.by, text: previewLine(r.kind, r.text) });

export async function teamCustomers(user: User): Promise<TeamCustomers> {
  const work = Prisma.sql`
    SELECT "linkedCustomerId" AS "customerId", "createdAt", "createdById" AS by, 'task' AS kind, left(title, 200) AS text FROM "Task" WHERE "linkedCustomerId" IS NOT NULL
    UNION ALL
    SELECT "customerId", "createdAt", "createdById", 'service', left(work, 200) FROM "Service" WHERE "deletedAt" IS NULL`;
  const [open, latest, [team]] = await Promise.all([
    openWork({}),
    prisma.$queryRaw<(LastRow & { customerId: string; name: string })[]>`
      SELECT * FROM (
        SELECT DISTINCT ON (x."customerId") x.*, c.name FROM (
          SELECT "customerId", "createdAt", "senderId" AS by, kind, left(coalesce(nullif(text, ''), "pdfName"), 200) AS text
          FROM "Message" WHERE kind <> 'system' AND NOT (${user.id} = ANY("deletedForUserIds"))
          UNION ALL ${work}
        ) x JOIN "Customer" c ON c.id = x."customerId" AND c."deletedAt" IS NULL
        ORDER BY x."customerId", x."createdAt" DESC
      ) newest ORDER BY "createdAt" DESC`,
    prisma.$queryRaw<LastRow[]>`
      SELECT * FROM (
        SELECT "customerId", "createdAt", "senderId" AS by, kind, left(coalesce(nullif(text, ''), "pdfName"), 200) AS text FROM "TeamMessage"
        UNION ALL ${work}
      ) x ORDER BY "createdAt" DESC LIMIT 1`,
  ]);
  return {
    last: team ? preview(team) : null,
    pending: open.length,
    customers: latest.map((r) => ({ id: r.customerId, name: r.name, pending: open.filter((c) => c.customerId === r.customerId).length, last: preview(r) })),
  };
}

export async function teamFeed(user: User, q: FeedQuery) {
  if (q.pendingOnly) return { items: await openWork(q), from: null, hasMore: false };

  const createdAt: Prisma.DateTimeFilter = q.from ? { gte: q.from } : q.before ? { lt: q.before } : {};
  const has = q.search ? ({ contains: q.search, mode: "insensitive" } as const) : undefined;
  const named = has ? (await prisma.customer.findMany({ where: { name: has }, select: { id: true } })).map((c) => c.id) : [];
  const shared = { orderBy: { createdAt: "desc" }, take: q.from ? undefined : TEAM_PAGE + 1 } as const;

  const [messages, tasks, services] = await Promise.all([
    prisma.teamMessage.findMany({
      where: {
        createdAt,
        customerId: q.customerId,
        AND: [
          q.personId ? { OR: [{ senderId: q.personId }, { mentionedUserIds: { has: q.personId } }] } : {},
          has ? { OR: [{ text: has }, { pdfName: has }, { customerId: { in: named } }] } : {},
        ],
      },
      ...shared,
    }),
    prisma.task.findMany({
      where: {
        createdAt,
        linkedCustomerId: q.customerId ?? { not: null },
        AND: [
          q.personId ? { OR: [{ assigneeId: q.personId }, { createdById: q.personId }] } : {},
          has ? { OR: [{ title: has }, { description: has }, { linkedCustomerId: { in: named } }] } : {},
        ],
      },
      include: TASK_WITH_FILES,
      ...shared,
    }),
    prisma.service.findMany({
      where: {
        createdAt,
        deletedAt: null,
        customerId: q.customerId,
        AND: [
          q.personId ? { OR: [{ assigneeId: q.personId }, { createdById: q.personId }] } : {},
          has ? { OR: [{ work: has }, { customerName: has }, { customerId: { in: named } }] } : {},
        ],
      },
      include: SERVICE_WITH_FILES,
      ...shared,
    }),
  ]);

  const raw = feedPage<{ id: string; createdAt: string }>(
    [messages, tasks, services].map((rows) => rows.map((r) => ({ id: r.id, createdAt: r.createdAt.toISOString() }))),
    q.from ? Infinity : TEAM_PAGE
  );
  const kept = new Set(raw.items.map((r) => r.id));
  const pageMessages = messages.filter((m) => kept.has(m.id));
  const pageTasks = tasks.filter((t) => kept.has(t.id));
  const pageServices = services.filter((s) => kept.has(s.id));

  const ownTaskIds = pageMessages.flatMap((m) => m.taskIds);
  const fromChat = new Set(
    pageTasks.length === 0
      ? []
      : (await prisma.teamMessage.findMany({ where: { taskIds: { hasSome: pageTasks.map((t) => t.id) } }, select: { taskIds: true } })).flatMap((m) => m.taskIds)
  );
  const [chatTasks, replyOf] = await Promise.all([
    ownTaskIds.length ? prisma.task.findMany({ where: { id: { in: ownTaskIds } }, include: TASK_WITH_FILES }) : [],
    repliedTo(pageMessages),
  ]);
  const names = await customerNames([
    ...pageMessages.map((m) => m.customerId),
    ...[...pageTasks, ...chatTasks].map((t) => t.linkedCustomerId),
    ...pageServices.map((s) => s.customerId),
  ]);

  const messageItems = pageMessages.map((m) => ({
    type: "message" as const,
    ...messageBody(m),
    customerId: m.customerId,
    customerName: (m.customerId && names.get(m.customerId)) || "",
    replyTo: replyOf(m),
    canDelete: canDeleteTeamMessage(user, m),
    tasks: toTaskCards(chatTasks.filter((t) => m.taskIds.includes(t.id)).map(withoutChatFiles), names),
  }));
  const items = feedPage<(typeof messageItems)[number] | WorkCard>(
    [messageItems, toTaskCards(pageTasks.filter((t) => !fromChat.has(t.id)), names), toServiceCards(pageServices, names)],
    Infinity
  ).items;
  return { items, from: raw.items[0]?.createdAt ?? null, hasMore: raw.hasMore };
}

export type TeamFeed = Awaited<ReturnType<typeof teamFeed>>;

async function readVoice(voice: { key: string; durationSec: number } | undefined, userId: string) {
  if (!voice) return null;
  if (!voice.key.startsWith(`team/${userId}/`)) return { error: "Invalid voice note" } as const;
  const [head, saved] = await Promise.all([headObject(voice.key).catch(() => null), prisma.teamMessage.count({ where: { audioKey: voice.key } })]);
  if (!head || saved > 0) return { error: "Voice note not found in storage" } as const;
  return voice;
}

export async function postTeamMessage(user: User, input: z.infer<typeof teamMessageInput>) {
  const uploads = await readUploads(input.files, user.id, "team", (keys) =>
    prisma.teamMessage.count({ where: { OR: [{ imageKeys: { hasSome: keys } }, { pdfKey: { in: keys } }] } })
  );
  if ("error" in uploads) return uploads;
  const voice = await readVoice(input.voice, user.id);
  if (voice && "error" in voice) return voice;

  const [reply, quoted, task, service, people] = await Promise.all([
    input.replyToId
      ? prisma.teamMessage.findUnique({ where: { id: input.replyToId } })
      : input.replyToTicketMessageId
        ? prisma.teamMessage.findFirst({ where: { ticketMessageId: input.replyToTicketMessageId } })
        : null,
    input.replyToTicketMessageId ? prisma.message.findUnique({ where: { id: input.replyToTicketMessageId } }) : null,
    input.replyToTaskId ? prisma.task.findUnique({ where: { id: input.replyToTaskId } }) : null,
    input.replyToServiceId ? prisma.service.findFirst({ where: { id: input.replyToServiceId, deletedAt: null } }) : null,
    input.mentionedUserIds.length ? prisma.user.findMany({ where: { id: { in: input.mentionedUserIds } }, select: { id: true } }) : [],
  ]);
  if (input.replyToTaskId && !task?.linkedCustomerId && !(await prisma.teamMessage.count({ where: { taskIds: { has: input.replyToTaskId } } }))) {
    return { error: "Task not found" };
  }
  const customerId = input.customerId ?? reply?.customerId ?? quoted?.customerId ?? task?.linkedCustomerId ?? service?.customerId ?? null;
  if (customerId && !(await prisma.customer.count({ where: { id: customerId, deletedAt: null } }))) return { error: "Customer not found" };

  if (input.replyToTicketMessageId && (!quoted || quoted.customerId !== customerId)) return { error: "Message not found" };

  const mentioned = people.map((p) => p.id);
  const parts: Prisma.TeamMessageUncheckedCreateInput[] = teamMessageParts(input.text, uploads.files, mentioned).map((p) => ({
    kind: p.kind,
    senderId: user.id,
    text: p.text,
    mentionedUserIds: p.mentionedUserIds,
    imageKeys: p.imageKeys,
    imageNames: p.imageNames,
    pdfKey: p.pdfKey,
    pdfName: p.pdfName,
    pdfSize: p.pdfSize,
  }));
  if (voice) parts.push({ kind: "voice", senderId: user.id, audioKey: voice.key, durationSec: voice.durationSec });

  const about = task?.title ?? (service ? firstLine(service.work) : null);
  const quotedLine = quoted && !reply ? previewLine(quoted.kind, quoted.text || quoted.pdfName).slice(0, 80) : null;
  const start = Date.now();
  const last = await prisma.$transaction(async (tx) => {
    let saved: TeamMessage | null = null;
    for (const [i, part] of parts.entries()) {
      const createdAt = new Date(start + i);
      const ticket = customerId
        ? await tx.message.create({
            data: {
              customerId,
              kind: part.kind,
              senderId: user.id,
              text: i === 0 ? ticketText(part.text ?? undefined, about) : part.text,
              mentionedUserIds: part.mentionedUserIds,
              audioKey: part.audioKey,
              durationSec: part.durationSec,
              imageKeys: part.imageKeys,
              imageNames: part.imageNames,
              imageName: Array.isArray(part.imageNames) ? part.imageNames[0] : undefined,
              pdfKey: part.pdfKey,
              pdfName: part.pdfName,
              pdfSize: part.pdfSize,
              replyToMessageId: i === 0 ? (quoted?.id ?? (reply?.customerId === customerId ? reply.ticketMessageId : null)) : null,
              createdAt,
            },
          })
        : null;
      saved = await tx.teamMessage.create({
        data: {
          ...part,
          text: i === 0 ? ticketText(part.text ?? undefined, quotedLine) : part.text,
          customerId,
          ticketMessageId: ticket?.id,
          ...(i === 0 && { replyToId: reply?.id, replyToTaskId: task?.id, replyToServiceId: service?.id }),
          createdAt,
        },
      });
    }
    if (customerId) await addToGallery(tx, customerId, uploads.files);
    return saved;
  });
  if (!last) return { error: "Write a message or add a file" };

  const taskIds = await createMentionTasks({ actor: user, userIds: mentioned, text: input.text, kind: parts[0].kind ?? "chat", customerId, place: "Team Chat", files: uploads.files });
  if (taskIds.length > 0) await prisma.teamMessage.update({ where: { id: last.id }, data: { taskIds } });
  void alertComputers(user, parts[0], customerId, mentioned);
  return { id: last.id };
}

async function alertComputers(user: User, first: Prisma.TeamMessageUncheckedCreateInput, customerId: string | null, mentioned: string[]) {
  try {
    const customer = customerId ? await prisma.customer.findUnique({ where: { id: customerId }, select: { name: true } }) : null;
    const line = previewLine(first.kind ?? "chat", first.text || first.pdfName || null);
    pushToComputers(
      { title: `${user.name} in Team Chat`, body: customer ? `${customer.name}: ${line}` : line, url: TEAM_CHAT_PAGE, tag: "team-chat" },
      [user.id, ...mentioned]
    );
  } catch (e) {
    console.error("[push] team chat alert failed", e instanceof Error ? e.message : e);
  }
}

export async function removeTeamMessage(message: TeamMessage) {
  await prisma.$transaction([
    prisma.teamMessage.delete({ where: { id: message.id } }),
    prisma.message.deleteMany({ where: { id: message.ticketMessageId ?? "" } }),
  ]);
  const keys = [...message.imageKeys, message.audioKey, message.pdfKey].filter((k): k is string => !!k);
  await Promise.all(keys.map((k) => deleteUploadIfUnused(k)));
}

export async function teamUnread(userId: string) {
  const read = await prisma.teamChatRead.findUnique({ where: { userId } });
  const others = { createdAt: { gt: read?.lastReadAt ?? new Date(0) } };
  const messages = prisma.teamMessage.count({ where: { ...others, senderId: { not: userId } } });
  if (!read) return { unread: await messages, lastReadAt: null };
  const counts = await Promise.all([
    messages,
    prisma.task.count({ where: { ...others, createdById: { not: userId }, linkedCustomerId: { not: null } } }),
    prisma.service.count({ where: { ...others, createdById: { not: userId }, deletedAt: null } }),
  ]);
  return { unread: counts.reduce((a, b) => a + b, 0), lastReadAt: read.lastReadAt };
}

export const markTeamRead = (userId: string) => {
  const lastReadAt = new Date();
  return prisma.teamChatRead.upsert({ where: { userId }, create: { userId, lastReadAt }, update: { lastReadAt } });
};
