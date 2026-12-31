"use client";

import { useState } from "react";
import { ChevronRight, FolderPlus, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAddDriveFolders } from "@/lib/hooks/use-drive-settings";
import { toastStore } from "@/lib/store/toast-store";
import type { DriveSettingsView } from "@shared/drive-settings";

const joinWords = new Intl.ListFormat("en-GB");
const customerWord = (n: number) => `${n} ${n === 1 ? "customer" : "customers"}`;

export function DriveFoldersCard({ view, unsaved }: { view: DriveSettingsView; unsaved: boolean }) {
  const add = useAddDriveFolders();
  const [asking, setAsking] = useState(false);
  const total = view.toAdd.reduce((sum, g) => sum + g.customers.length, 0);
  const places = joinWords.format(
    [view.stagesToAdd && "the stage folders", total > 0 && customerWord(total), view.sharedToAdd && "the shared folders"].filter((p) => p !== false),
  );

  const submit = () => {
    setAsking(false);
    add.mutate(undefined, {
      onSuccess: ({ added }) =>
        toastStore.show(added.customers > 0 || added.shared || added.stages ? "Updating the folders in Google Drive" : "No folders are missing", "success"),
      onError: (e) => toastStore.show(e.message, "error"),
    });
  };

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-sm font-semibold text-grey-900">Folders in Google Drive</h2>
        <p className="text-xs font-body text-grey-500">
          New customers get their folders by themselves: Received Data with Measurements, and Generated Data with Drawings, Selections, PDF
          Documents, PI and Production Documents. Cancelled customers get only their own folder. When a customer&apos;s stage changes in
          the CRM, their folder moves to the same stage in Drive.
        </p>
      </div>

      {places === "" ? (
        <p className="text-sm font-body text-grey-500">
          {view.jobs.waiting > 0 ? "Folders are being added. This page updates by itself." : "No folders are missing."}
        </p>
      ) : (
        <>
          <ul aria-label="Folders to add" className="divide-y divide-grey-100 rounded-lg border border-grey-100 bg-card">
            {view.stagesToAdd && (
              <li className="px-3 py-2 pl-9 text-sm font-body text-grey-900">
                One folder for each CRM stage, Inquiry to Cancelled
                <span className="block text-xs text-grey-500">Each customer&apos;s folder then moves to their current stage.</span>
              </li>
            )}
            {view.toAdd.map((g) => (
              <li key={g.folder}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm font-body text-grey-900 outline-none hover:bg-light-600 focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                    <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-grey-400 transition-transform group-open:rotate-90" />
                    <span className="min-w-0 flex-1 truncate">{g.folder}</span>
                    <span className="font-number font-semibold">{g.customers.length}</span>
                  </summary>
                  <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto px-9 pb-3 text-xs font-body text-grey-600">
                    {g.customers.map((c) => <li key={c.id} className="break-words">{c.folderName}</li>)}
                  </ul>
                </details>
              </li>
            ))}
            {view.sharedToAdd && (
              <li className="px-3 py-2 pl-9 text-sm font-body text-grey-900">Price List &amp; Catalogue and Social Media folders</li>
            )}
          </ul>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {unsaved && <span role="status" className="text-xs font-body text-grey-500">Save the setting above first.</span>}
            <Button type="button" disabled={!view.ready || unsaved || add.isPending} onClick={() => setAsking(true)}>
              {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderPlus className="h-4 w-4" />}
              Add missing folders
            </Button>
          </div>
        </>
      )}

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Add the missing folders to Google Drive?</AlertDialogTitle>
            <AlertDialogDescription>
              This covers {places}. Everyone who can open the shared drive will see them. {view.stagesToAdd ? "Stage folders that already exist get a new number, and customer folders move to their current stage. Files inside and links to them stay the same." : "Folders that already exist are not changed."} modusys never deletes Drive folders, so removing one later is done by hand.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={submit}>Add folders</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
