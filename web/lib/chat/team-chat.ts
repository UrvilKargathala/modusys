"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CustomerMessage } from "@/lib/store/customer-messages-store";
import { uploadToStorage } from "@/lib/upload-to-storage";
import type { TaskCard, TeamCustomers, WorkCard } from "@shared/team-chat";

type ChatBody = Omit<CustomerMessage, "customerId" | "status">;

export type TeamMessageItem = ChatBody & {
  type: "message";
  customerId: string | null;
  customerName: string;
  replyTo: ChatBody | null;
  canDelete: boolean;
  tasks: TaskCard[];
};

export type TeamItem = TeamMessageItem | WorkCard;

type Feed = { items: TeamItem[]; from: string | null; hasMore: boolean };

export type TeamFilters = { view: "all" | "pending"; customer: string; person: string; q: string };

export type NewTeamMessage = {
  text: string;
  files?: { key: string; name: string }[];
  voice?: { key: string; durationSec: number };
  mentionedUserIds?: string[];
  customerId?: string;
  replyToId?: string;
  replyToTaskId?: string;
  replyToServiceId?: string;
  replyToTicketMessageId?: string;
};

const FEED = "team-chat";
const UNREAD = ["team-chat-unread"];
const WORK = "customer-work";

async function readJson<T>(res: Response, fallback: string): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) throw new Error(body?.error ?? fallback);
  return body as T;
}

function loadFeed(filters: TeamFilters, range: { from?: string; before?: string }) {
  const params = new URLSearchParams(Object.entries({ ...filters, ...range }).filter(([, v]) => v));
  return fetch(`/api/team-chat?${params}`, { cache: "no-store" }).then((res) => readJson<Feed>(res, "Could not load Team Chat"));
}

export function useTeamFeed(filters: TeamFilters, refreshMs = 4000) {
  const client = useQueryClient();
  const key = [FEED, filters];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const shown = client.getQueryData<Feed>(key);
      if (!shown?.from) return loadFeed(filters, {});
      const { items } = await loadFeed(filters, { from: shown.from });
      return { ...shown, items };
    },
    retry: 1,
    refetchInterval: refreshMs,
  });

  const loadOlder = async () => {
    const shown = client.getQueryData<Feed>(key);
    if (!shown?.from) return;
    const older = await loadFeed(filters, { before: shown.from });
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<Feed>(key, (now) => ({
      items: [...older.items, ...(now?.items ?? [])],
      from: older.from ?? shown.from,
      hasMore: older.hasMore,
    }));
  };

  return { ...query, loadOlder };
}

export const useTeamCustomers = () =>
  useQuery({
    queryKey: [FEED, "customers"],
    queryFn: () => fetch("/api/team-chat/customers", { cache: "no-store" }).then((res) => readJson<TeamCustomers>(res, "Could not load customers")),
    retry: 1,
    refetchInterval: 10_000,
  });

export function useRefreshWork() {
  const client = useQueryClient();
  return () => Promise.all([client.invalidateQueries({ queryKey: [FEED] }), client.invalidateQueries({ queryKey: [WORK] })]);
}

export const useCustomerWork = (customerId: string) =>
  useQuery({
    queryKey: [WORK, customerId],
    queryFn: () => fetch(`/api/customers/${customerId}/work`, { cache: "no-store" }).then((res) => readJson<WorkCard[]>(res, "Could not load tasks")),
    retry: 1,
    refetchInterval: 8000,
  });

export type TeamReadState = { unread: number; lastReadAt: string | null };

export const useTeamReadState = () =>
  useQuery({
    queryKey: UNREAD,
    queryFn: () => fetch("/api/team-chat/read", { cache: "no-store" }).then((res) => readJson<TeamReadState>(res, "Could not load")),
    retry: false,
    refetchInterval: 20_000,
  }).data;

export const useTeamUnread = () => useTeamReadState()?.unread ?? 0;

export function useMarkTeamRead() {
  const client = useQueryClient();
  return async () => {
    const res = await fetch("/api/team-chat/read", { method: "POST" }).catch(() => null);
    const read: { lastReadAt: string } | null = res?.ok ? await res.json().catch(() => null) : null;
    if (read) client.setQueryData<TeamReadState>(UNREAD, { unread: 0, lastReadAt: read.lastReadAt });
  };
}

export const uploadTeamFile = (file: File | Blob, onProgress?: (percent: number) => void) => uploadToStorage("/api/team-chat/presign", file, onProgress);

export async function sendTeamMessage(message: NewTeamMessage) {
  const res = await fetch("/api/team-chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(message),
  });
  await readJson(res, "Could not send. Try again.");
}

export async function deleteTeamMessage(id: string) {
  await readJson(await fetch(`/api/team-chat/${id}`, { method: "DELETE" }), "Could not delete the message. Try again.");
}
