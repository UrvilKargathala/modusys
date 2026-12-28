import "server-only";
import { prisma } from "./prisma";
import { pushToUsers } from "./push";
import { TASK_TITLE_MAX } from "@shared/team-chat";

const FALLBACK_TITLES: Record<string, string> = {
  image: "Follow up on shared image",
  pdf: "Follow up on shared PDF",
  voice: "Follow up on voice note",
};

export async function createMentionTasks(input: {
  actor: { id: string; name: string };
  userIds: string[];
  text: string | null | undefined;
  kind: string;
  customerId: string | null;
  place?: string;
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

  return Promise.all(
    userIds.map(async (userId) => {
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
