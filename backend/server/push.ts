import "server-only";
import type { App } from "firebase-admin/app";
import type { TokenMessage } from "firebase-admin/messaging";
import { alertLink } from "@shared/notification-link";
import { prisma } from "./prisma";
import { SESSION_MAX_AGE_SECONDS } from "./session-token";

export type PushItem = { userId: string; type: string; message: string; relatedTaskId?: string | null };

export type ComputerAlert = { title: string; body: string; url: string; tag?: string };

const COMPUTER = "web";
const COMPUTER_ALERT_SECONDS = 60 * 60 * 24 * 3;
const COMPUTER_BODY_MAX = 300;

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

const computerUsedRecently = () => ({ gte: new Date(Date.now() - SESSION_MAX_AGE_SECONDS * 1000) });

const toComputer = (token: string, alert: ComputerAlert): TokenMessage => ({
  token,
  data: { title: alert.title, body: alert.body.slice(0, COMPUTER_BODY_MAX), url: alert.url, tag: alert.tag ?? "" },
  webpush: { headers: { Urgency: "high", TTL: String(COMPUTER_ALERT_SECONDS) } },
});

const toPhone = (token: string, item: PushItem): TokenMessage => ({
  token,
  notification: { title: titleFor(item.type), body: item.message },
  data: { type: item.type, relatedTaskId: item.relatedTaskId ?? "" },
  android: { priority: "high" },
});

async function send(items: PushItem[]) {
  const fb = await firebase();
  if (!fb || items.length === 0) return;
  const tokens = await prisma.pushToken.findMany({
    where: {
      userId: { in: [...new Set(items.map((i) => i.userId))] },
      OR: [{ platform: { not: COMPUTER } }, { lastSeenAt: computerUsedRecently() }],
    },
    select: { token: true, userId: true, platform: true },
  });
  const messages = items.flatMap((item) =>
    tokens
      .filter((t) => t.userId === item.userId)
      .map((t) =>
        t.platform === COMPUTER
          ? toComputer(t.token, { title: titleFor(item.type), body: item.message, url: alertLink(item.type, item.relatedTaskId) })
          : toPhone(t.token, item),
      ),
  );
  await deliver(fb, messages);
}

async function sendToComputers(alert: ComputerAlert, exceptUserIds: string[]) {
  const fb = await firebase();
  if (!fb) return;
  const tokens = await prisma.pushToken.findMany({
    where: { platform: COMPUTER, userId: { notIn: exceptUserIds }, lastSeenAt: computerUsedRecently() },
    select: { token: true, userId: true },
  });
  if (tokens.length === 0) return;
  const active = await prisma.user.findMany({
    where: { id: { in: [...new Set(tokens.map((t) => t.userId))] }, status: "active" },
    select: { id: true },
  });
  const activeIds = new Set(active.map((u) => u.id));
  await deliver(fb, tokens.filter((t) => activeIds.has(t.userId)).map((t) => toComputer(t.token, alert)));
}

async function deliver(fb: App, messages: TokenMessage[]) {
  if (messages.length === 0) return;
  const { getMessaging } = await import("firebase-admin/messaging");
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

export function pushToComputers(alert: ComputerAlert, exceptUserIds: string[]): void {
  void sendToComputers(alert, exceptUserIds).catch((e) => console.error("[push]", e instanceof Error ? e.message : e));
}

export type ComputerAlertsConfig = { apiKey: string; appId: string; projectId: string; senderId: string; pushKey: string };

export function computerAlertsConfig(): ComputerAlertsConfig | null {
  const apiKey = process.env.FIREBASE_WEB_API_KEY?.trim();
  const appId = process.env.FIREBASE_WEB_APP_ID?.trim();
  const pushKey = process.env.FIREBASE_WEB_PUSH_KEY?.trim();
  const account = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!apiKey || !appId || !pushKey || !account) return null;
  try {
    const projectId = (JSON.parse(account) as { project_id?: string }).project_id;
    const senderId = appId.split(":")[1];
    return projectId && senderId ? { apiKey, appId, projectId, senderId, pushKey } : null;
  } catch {
    return null;
  }
}

export const saveComputer = (userId: string, token: string) => savePushToken(userId, token, COMPUTER);

export async function removeComputer(token: string) {
  await prisma.pushToken.deleteMany({ where: { token, platform: COMPUTER } });
}

export async function removeComputersOf(userId: string) {
  await prisma.pushToken.deleteMany({ where: { userId, platform: COMPUTER } });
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
