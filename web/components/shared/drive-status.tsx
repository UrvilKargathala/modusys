"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { toastStore } from "@/lib/store/toast-store";
import { cn } from "@/lib/utils";
import { canRetryDrive, type DriveCopy } from "@shared/drive-copy";

export function DriveStatus({
  copy,
  label,
  retryLabel,
  onRetry,
  className,
}: {
  copy: DriveCopy;
  label: string;
  retryLabel: string;
  onRetry: () => Promise<void>;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const failed = copy.status === "failed";
  const Icon = copy.status === "done" ? CheckCircle2 : failed ? AlertCircle : copy.status === "running" ? Loader2 : Clock;

  const retry = async () => {
    setBusy(true);
    try {
      await onRetry();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not try again", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn("flex w-full flex-col gap-1 text-[11px] font-body", className)}>
      <div className="flex items-center justify-between gap-2">
        <span role="status" className={cn("flex items-center gap-1.5", copy.status === "done" ? "text-success" : failed ? "text-error" : "text-grey-500")}>
          <Icon aria-hidden className={cn("h-3.5 w-3.5 shrink-0", copy.status === "running" && "motion-safe:animate-spin")} />
          {label}
        </span>
        {canRetryDrive(copy) && (
          <button
            type="button"
            disabled={busy}
            aria-label={retryLabel}
            onClick={() => void retry()}
            className="shrink-0 rounded px-1 py-0.5 font-medium text-primary hover:underline disabled:text-grey-400"
          >
            Try again
          </button>
        )}
      </div>
      {failed && copy.problem && <span className="break-words text-grey-600">{copy.problem}</span>}
    </div>
  );
}
