"use client";

import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { DriveFoldersCard } from "@/components/admin/drive-folders-card";
import { CustomerSelect } from "@/components/crm/tasks/customer-select";
import { useCustomers } from "@/lib/store/customers-store";
import { useDriveSettings, useSaveDriveSettings } from "@/lib/hooks/use-drive-settings";
import { toastStore } from "@/lib/store/toast-store";
import { cn } from "@/lib/utils";
import { shortAddress } from "@shared/customer-address";
import {
  DRIVE_MODES,
  driveModeText,
  driveSettingsProblem,
  sameDriveSettings,
  type DriveSettings,
  type DriveSettingsView,
} from "@shared/drive-settings";
import { useUnsaved } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

export function DriveSettingsForm() {
  const { data, isError, refetch } = useDriveSettings();
  if (data) return <Form view={data} />;
  if (isError) {
    return (
      <Card role="alert" className="flex flex-col items-start gap-3 p-4">
        <p className="text-sm font-body text-error">Could not load the Drive setting.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>Try again</Button>
      </Card>
    );
  }
  return (
    <div role="status" aria-label="Loading the Drive setting" className="flex flex-col gap-3">
      {DRIVE_MODES.map((m) => <Skeleton key={m} className="h-16 w-full rounded-xl" />)}
    </div>
  );
}

function Form({ view }: { view: DriveSettingsView }) {
  const customers = useCustomers();
  const save = useSaveDriveSettings();
  const [draft, setDraft] = useState<DriveSettings | null>(null);
  const saved: DriveSettings = { mode: view.mode, customerIds: view.customers.map((c) => c.id) };
  const now = draft ?? saved;
  const changed = !sameDriveSettings(now, saved);
  useUnsaved(changed, "the Google Drive setting");
  const problem = driveSettingsProblem(now);

  const chosen = now.customerIds.map((id) => {
    const known = view.customers.find((c) => c.id === id);
    const listed = customers.find((c) => c.id === id);
    return { id, name: known?.name ?? listed?.name ?? "Customer", hint: known?.hint ?? (listed ? shortAddress(listed) : "") };
  });

  const submit = () =>
    save.mutate(now, {
      onSuccess: (next) => {
        setDraft(null);
        toastStore.show(`Google Drive: ${driveModeText[next.mode].label}`, "success");
      },
      onError: (e) => toastStore.show(e.message, "error"),
    });

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {!view.ready && (
        <p role="status" className="rounded-lg border border-warning bg-warning-transparent px-3 py-2 text-sm font-body text-grey-700">
          Google Drive is not connected on this server yet. You can save a choice, but nothing is copied until it is connected.
        </p>
      )}

      <Card className="p-4">
        <fieldset disabled={save.isPending} className="flex flex-col gap-2">
          <legend className="mb-3 font-heading text-sm font-semibold text-grey-900">Who uses Google Drive</legend>
          {DRIVE_MODES.map((mode) => (
            <label
              key={mode}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 focus-within:ring-2 focus-within:ring-primary",
                now.mode === mode ? "border-primary bg-primary-transparent" : "border-grey-100 bg-card hover:bg-light-600",
              )}
            >
              <input
                type="radio"
                name="drive-mode"
                value={mode}
                checked={now.mode === mode}
                onChange={() => setDraft({ ...now, mode })}
                className="mt-1 h-4 w-4 shrink-0 accent-primary outline-none"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-body font-medium text-grey-900">{driveModeText[mode].label}</span>
                <span className="text-xs font-body text-grey-500">{driveModeText[mode].help}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {now.mode === "chosen" && (
          <div className="flex flex-col gap-3 border-t border-grey-100 pt-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="drive-customer">Add a customer</Label>
              <CustomerSelect
                id="drive-customer"
                value=""
                emptyLabel="Select a customer"
                disabled={save.isPending}
                onChange={(e) => {
                  const id = e.target.value;
                  if (id && !now.customerIds.includes(id)) setDraft({ ...now, customerIds: [...now.customerIds, id] });
                }}
              />
            </div>
            {chosen.length === 0 ? (
              <p className="text-sm font-body text-grey-500">No customers picked yet.</p>
            ) : (
              <ul aria-label="Chosen customers" className="divide-y divide-grey-100 rounded-lg border border-grey-100 bg-card">
                {chosen.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-body text-grey-900">{c.name}</span>
                      {c.hint && <span className="truncate text-xs font-body text-grey-500">{c.hint}</span>}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={save.isPending}
                      aria-label={`Remove ${c.name}`}
                      onClick={() => setDraft({ ...now, customerIds: now.customerIds.filter((id) => id !== c.id) })}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <ul className="flex list-disc flex-col gap-1 pl-4 text-xs font-body text-grey-500">
          <li>Files added while Drive is off for a customer are not copied later.</li>
          <li>Switching a customer off keeps their Drive folder and pauses files still waiting.</li>
        </ul>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {changed && problem && <span role="status" className="text-xs font-body text-error">{problem}</span>}
          {changed && (
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setDraft(null)}>Cancel</Button>
          )}
          <Button {...SAVE_BUTTON} type="button" disabled={!changed || problem !== null || save.isPending} onClick={submit}>
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Save
          </Button>
        </div>
      </Card>

      {view.mode !== "off" && <DriveFoldersCard view={view} unsaved={changed} />}

      <Card className="p-4">
        <h2 className="font-heading text-sm font-semibold text-grey-900">Waiting work</h2>
        <dl className="grid grid-cols-3 gap-3">
          {([["Waiting", view.jobs.waiting], ["Paused", view.jobs.paused], ["Failed", view.jobs.failed]] as const).map(([label, count]) => (
            <div key={label} className="flex flex-col">
              <dt className="text-xs font-body text-grey-500">{label}</dt>
              <dd className={cn("text-lg font-number font-semibold", label === "Failed" && count > 0 ? "text-error" : "text-grey-900")}>{count}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
