"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, FolderOpen } from "lucide-react";
import { DriveStatus } from "@/components/shared/drive-status";
import { useCustomerProjects, useRetryDriveFolder } from "@/lib/hooks/use-customer-projects";
import type { Customer } from "@shared/models/customer";
import { driveFolderLabel } from "@shared/drive-copy";

export function DriveFolderLinks({ customer }: { customer: Customer }) {
  const { data, isError, refetch } = useCustomerProjects(customer.id);
  const retryFolder = useRetryDriveFolder(customer.id);
  const folders = (data ?? []).filter((p) => p.driveUrl !== null);
  const place = `${customer.stage}|${customer.name}`;
  const lastPlace = useRef(place);

  useEffect(() => {
    if (lastPlace.current === place) return;
    lastPlace.current = place;
    const timer = setTimeout(() => void refetch(), 1500);
    return () => clearTimeout(timer);
  }, [place, refetch]);

  if (isError) return <p className="px-5 pt-3 text-xs font-body text-grey-500">Could not check for a Drive folder.</p>;
  if (folders.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5 px-5 pt-3">
      {folders.map((p) => (
        <div key={p.id} className="flex flex-col gap-1">
          <a
            href={p.driveUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            title="Opens only for people with access to the shared drive"
            className="flex min-w-0 items-center gap-2 rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-primary hover:bg-light-600"
          >
            <FolderOpen aria-hidden className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">
              Open Drive folder{p.name && <span className="text-grey-500"> · {p.name}</span>}
            </span>
            <ExternalLink aria-hidden className="h-3.5 w-3.5 shrink-0 text-grey-400" />
          </a>
          {p.folder && (
            <DriveStatus
              copy={p.folder}
              label={driveFolderLabel(p.folder)}
              retryLabel={`Try again to update the Drive folder for ${p.name || customer.name}`}
              onRetry={() => retryFolder(p.id)}
              className="px-1"
            />
          )}
        </div>
      ))}
    </div>
  );
}
