import "server-only";
import type { App } from "firebase-admin/app";
import { prisma } from "./prisma";

export type PushItem = { userId: string; type: string; message: string; relatedTaskId?: string | null };

let app: App | null | undefined;

async function firebase(): Promise<App | null> {
  if (app !== undefined) return app;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return (app = null);
  try {
    const { initializeApp, getApps, cert } = await import("firebase-admin/app");
    app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(raw)) });
  } catch (e) {
    console.error("[push] FIREBASE_SERVICE_ACCOUNT could not be read", e instanceof Error ? e.message : e);
    app = null;
  }
  return app;
}

function titleFor(type: string): string {
  switch (type) {
    case "assigned":
      return "New task";
    case "completed":
      return "Task completed";
    case "mentioned":
      return "You were mentioned";
    case "leave-requested":
      return "Leave request";
    case "leave-approved":
      return "Leave approved";
    case "leave-rejected":
      return "Leave rejected";
    case "attendance-correction":
      return "Attendance fix request";
    default:
      return "Modusys";
  }
}

const DEAD = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"]);

async function send(items: PushItem[]) {
  const fb = await firebase();
  if (!fb || items.length === 0) return;
  const tokens = await prisma.pushToken.findMany({
    where: { userId: { in: [...new Set(items.map((i) => i.userId))] } },
    select: { token: true, userId: true },
  });
  if (tokens.length === 0) return;
  const { getMessaging } = await import("firebase-admin/messaging");
  const messages = items.flatMap((item) =>
    tokens
      .filter((t) => t.userId === item.userId)
      .map((t) => ({
        token: t.token,
        notification: { title: titleFor(item.type), body: item.message },
        data: { type: item.type, relatedTaskId: item.relatedTaskId ?? "" },
        android: { priority: "high" as const },
      })),
  );
  const dead: string[] = [];
  for (let i = 0; i < messages.length; i += 500) {
    const batch = messages.slice(i, i + 500);
    const res = await getMessaging(fb).sendEach(batch);
    res.responses.forEach((r, j) => {
      if (!r.success && r.error && DEAD.has(r.error.code)) dead.push(batch[j].token);
      else if (!r.success) console.error("[push] send failed", r.error?.code);
    });
  }
  if (dead.length) await prisma.pushToken.deleteMany({ where: { token: { in: dead } } });
}

export function pushToUsers(items: PushItem[]): void {
  void send(items).catch((e) => console.error("[push]", e instanceof Error ? e.message : e));
}

export async function savePushToken(userId: string, token: string, platform: string) {
  await prisma.pushToken.upsert({
    where: { token },
    create: { userId, token, platform },
    update: { userId, platform, lastSeenAt: new Date() },
  });
}

export async function removePushToken(userId: string, token: string) {
  await prisma.pushToken.deleteMany({ where: { token, userId } });
}
