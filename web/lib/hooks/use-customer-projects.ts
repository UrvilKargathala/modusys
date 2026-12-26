"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { driveCopyMoving, type DriveCopy } from "@shared/drive-copy";

export type CustomerProject = { id: string; name: string; driveUrl: string | null; folder: DriveCopy | null };

async function fetchProjects(customerId: string): Promise<CustomerProject[]> {
  const res = await fetch(`/api/customers/${customerId}/projects`, { cache: "no-store" });
  if (!res.ok) throw new Error("Could not load projects");
  return (await res.json()) as CustomerProject[];
}

const projectsKey = (customerId: string) => ["customer-projects", customerId];

export const useCustomerProjects = (customerId: string) =>
  useQuery({
    queryKey: projectsKey(customerId),
    queryFn: () => fetchProjects(customerId),
    enabled: customerId !== "",
    retry: 1,
    refetchInterval: (query) => (query.state.data?.some((p) => p.folder && driveCopyMoving(p.folder)) ? 3000 : false),
  });

export function useRetryDriveFolder(customerId: string) {
  const client = useQueryClient();
  return async (projectId: string) => {
    const res = await fetch(`/api/customers/${customerId}/projects/${projectId}/drive`, { method: "POST" });
    if (!res.ok) throw new Error("Could not try again. Check your connection.");
    client.setQueryData(projectsKey(customerId), (await res.json()) as CustomerProject[]);
  };
}

export function useRefreshProjects() {
  const client = useQueryClient();
  return (customerId: string) => void client.invalidateQueries({ queryKey: projectsKey(customerId) });
}
