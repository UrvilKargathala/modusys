"use client";

import { useQuery } from "@tanstack/react-query";

const REFRESH_MS = 60_000;

async function load(): Promise<string[]> {
  const res = await fetch("/api/crm/follow-ups", { cache: "no-store" });
  if (!res.ok) throw new Error("Could not load follow-ups");
  return ((await res.json()) as { customerIds: string[] }).customerIds;
}

export const useFollowUps = () => useQuery({ queryKey: ["crm-follow-ups"], queryFn: load, retry: 1, refetchInterval: REFRESH_MS });
