"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { driveOnFor, type DriveSettings, type DriveSettingsView } from "@shared/drive-settings";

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

const USE_KEY = ["drive-use"];

async function loadUse(): Promise<DriveSettings> {
  const res = await fetch(`${URL}/use`, { cache: "no-store" });
  if (!res.ok) throw new Error("Could not check Google Drive");
  return (await res.json()) as DriveSettings;
}

export function useDriveUse(customerId: string) {
  const { data } = useQuery({ queryKey: USE_KEY, queryFn: loadUse, retry: 1 });
  const offForCustomer = !!data && customerId !== "" && !driveOnFor(data, customerId);
  return { ask: data?.mode !== "off" && !offForCustomer, offForCustomer };
}

export function useSaveDriveSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: (view) => {
      client.setQueryData(KEY, view);
      void client.invalidateQueries({ queryKey: USE_KEY });
      void client.invalidateQueries({ queryKey: ["customer-projects"] });
    },
  });
}

type AddedFolders = { added: { customers: number; shared: boolean; stages: boolean }; view: DriveSettingsView };

async function addFolders(): Promise<AddedFolders> {
  const res = await fetch(`${URL}/folders`, { method: "POST" });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Could not add the folders. Check your connection.");
  return body as AddedFolders;
}

export function useAddDriveFolders() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: addFolders,
    onSuccess: ({ view }) => {
      client.setQueryData(KEY, view);
      void client.invalidateQueries({ queryKey: ["customer-projects"] });
    },
  });
}
