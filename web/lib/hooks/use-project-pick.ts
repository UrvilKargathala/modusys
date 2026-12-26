"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "@/lib/auth/session";
import { driveCopyMoving, type DriveCopy } from "@shared/drive-copy";
import { canStartProject, cleanProjectName } from "@shared/task-docs";

export type CustomerProject = { id: string; name: string; driveUrl: string | null; folder: DriveCopy | null };
export type ProjectPick = { id: string } | { name: string };

export const NEW_PROJECT = "new";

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

export function useProjectPick(customerId: string) {
  const user = useCurrentUser();
  const client = useQueryClient();
  const query = useCustomerProjects(customerId);
  const [state, setState] = useState({ customerId: "", id: "", name: "" });
  const mine = state.customerId === customerId ? state : { customerId, id: "", name: "" };
  const projects = query.data ?? [];
  const id = mine.id || (projects.length === 1 ? projects[0].id : "");
  const naming = query.isSuccess && (projects.length === 0 || id === NEW_PROJECT);
  const name = cleanProjectName(mine.name);
  const pick: ProjectPick | null = !query.isSuccess ? null : naming ? (name ? { name } : null) : id ? { id } : null;

  return {
    projects,
    status: query.isSuccess ? ("ready" as const) : query.isError ? ("error" as const) : ("loading" as const),
    retry: () => void query.refetch(),
    id,
    name: mine.name,
    naming,
    canStart: canStartProject(user.role, projects.length),
    pick,
    setId: (next: string) => setState({ ...mine, id: next }),
    setName: (next: string) => setState({ ...mine, name: next }),
    refresh: () => void client.invalidateQueries({ queryKey: projectsKey(customerId) }),
    clear: () => setState({ customerId: "", id: "", name: "" }),
  };
}

export type ProjectPickState = ReturnType<typeof useProjectPick>;
