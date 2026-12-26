"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DriveSettings, DriveSettingsView } from "@shared/drive-settings";

const KEY = ["drive-settings"];
const URL = "/api/drive-settings";

async function load(): Promise<DriveSettingsView> {
  const res = await fetch(URL, { cache: "no-store" });
  if (!res.ok) throw new Error("Could not load the Drive setting");
  return (await res.json()) as DriveSettingsView;
}

async function save(settings: DriveSettings): Promise<DriveSettingsView> {
  const res = await fetch(URL, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Could not save. Check your connection.");
  return body as DriveSettingsView;
}

export const useDriveSettings = () =>
  useQuery({
    queryKey: KEY,
    queryFn: load,
    retry: 1,
    refetchInterval: (query) => (query.state.data?.jobs.waiting ? 5000 : false),
  });

export function useSaveDriveSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: (view) => {
      client.setQueryData(KEY, view);
      void client.invalidateQueries({ queryKey: ["customer-projects"] });
    },
  });
}
