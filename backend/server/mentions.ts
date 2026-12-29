import "server-only";
import { prisma } from "./prisma";
import { pushToUsers } from "./push";
import { copyFilesFor } from "./task-files";
import type { NewFile } from "./uploads";
import { cleanFileChoice } from "@shared/task-docs";
import { TASK_TITLE_MAX } from "@shared/team-chat";

const FALLBACK_TITLES: Record<string, string> = {
  image: "Follow up on shared image",
  pdf: "Follow up on shared PDF",
  voice: "Follow up on voice note",
};

export const CHAT_FILE_FOLDER = "team";

export async function chatFilesForTasks(count: number, files: NewFile[]) {
  const own = files.map((f) => ({ ...f, ...cleanFileChoice({}) }));
  if (own.length === 0) return Array.from({ length: count }, () => own);
  const start = Date.now();
  const sets = [own, ...(await copyFilesFor(count - 1, own, CHAT_FILE_FOLDER))];
  return sets.map((set) => set.map((f, i) => ({ ...f, createdAt: new Date(start + i) })));
}

export async function createMentionTasks(input: {
  actor: { id: string; name: string };
  userIds: string[];
  text: string | null | undefined;
  kind: string;
  customerId: string | null;
  place?: string;
  files?: NewFile[];
}): Promise<string[]> {
  const userIds = [...new Set(input.userIds)].filter((id) => id !== input.actor.id);
  if (userIds.length === 0) return [];
  const customer = input.customerId
    ? await prisma.customer.findUnique({ where: { id: input.customerId }, select: { name: true } })
    : null;
  const text = (input.text ?? "").trim();
  const title = text ? text.slice(0, TASK_TITLE_MAX) : FALLBACK_TITLES[input.kind] ?? "Follow up from chat";
  const preview = text ? text.slice(0, 60) : title;
  const place = customer?.name || input.place;

  const files = await chatFilesForTasks(userIds.length, input.files ?? []).catch((e) => {
    console.error("[mentions] could not add the chat files to the task", e);
    return [];
  });

  return Promise.all(
    userIds.map(async (userId, i) => {
      const task = await prisma.task.create({
        data: {
          title,
          description: "",
          dueDate: "",
          priority: "normal",
          status: "pending",
          assigneeId: userId,
          createdById: input.actor.id,
          linkedCustomerId: input.customerId,
          files: { create: files[i] ?? [] },
        },
      });
      const n = await prisma.notification.create({
        data: {
          userId,
          type: "mentioned",
          relatedTaskId: task.id,
          message: `${input.actor.name} mentioned you${place ? ` in ${place}` : ""}: "${preview}"`,
          read: false,
        },
      });
      pushToUsers([n]);
      return task.id;
    })
  );
}
