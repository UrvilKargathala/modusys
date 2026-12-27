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

const folderWord = (n: number) => `${n} ${n === 1 ? "folder" : "folders"}`;

export function DriveFoldersCard({ view, unsaved }: { view: DriveSettingsView; unsaved: boolean }) {
  const add = useAddDriveFolders();
  const [asking, setAsking] = useState(false);
  const total = view.toAdd.reduce((sum, g) => sum + g.customers.length, 0);

  const submit = () => {
    setAsking(false);
    add.mutate(undefined, {
      onSuccess: ({ added }) => toastStore.show(added > 0 ? `Adding ${folderWord(added)} to Google Drive` : "Every customer already has a folder", "success"),
      onError: (e) => toastStore.show(e.message, "error"),
    });
  };

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-sm font-semibold text-grey-900">Customer folders</h2>
        <p className="text-xs font-body text-grey-500">
          Makes one empty folder per customer, inside the folder for their stage. Folders inside it are made only when a file needs them.
        </p>
      </div>

      {total === 0 ? (
        <p className="text-sm font-body text-grey-500">
          {view.jobs.waiting > 0 ? "Folders are being added. This page updates by itself." : "Every customer who uses Google Drive has a folder."}
        </p>
      ) : (
        <>
          <ul aria-label="Customers without a folder" className="divide-y divide-grey-100 rounded-lg border border-grey-100 bg-card">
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
          </ul>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {unsaved && <span role="status" className="text-xs font-body text-grey-500">Save the setting above first.</span>}
            <Button type="button" disabled={!view.ready || unsaved || add.isPending} onClick={() => setAsking(true)}>
              {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderPlus className="h-4 w-4" />}
              Add {folderWord(total)}
            </Button>
          </div>
        </>
      )}

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Add {folderWord(total)} to Google Drive?</AlertDialogTitle>
            <AlertDialogDescription>
              Everyone who can open the shared drive will see them. Folders that already exist are not changed. modusys never deletes Drive folders, so removing one later is done by hand.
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
