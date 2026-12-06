"use client";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { GlassSlideToConfirm } from "@/components/liquid-glass/glass-slide-to-confirm";

// Generic destructive-action confirmation — for one-off deletes/discards that
// don't need the extra context an entity-specific dialog (e.g.
// DeleteArchitectDialog) provides.
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  slide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => unknown;
  // Liquid Glass pilot: confirm by sliding a glass thumb to the end instead of pressing a button
  // (for actions that can't be undone). The text is written in the track, e.g. "Slide to delete".
  slide?: string;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {slide ? (
          <div className="flex flex-col gap-3">
            <GlassSlideToConfirm
              className="w-full"
              fillClassName="bg-error text-white"
              pendingLabel="Deleting"
              successLabel="Done"
              onConfirm={async () => {
                await onConfirm();
                onOpenChange(false);
              }}
            >
              {slide}
            </GlassSlideToConfirm>
            <AlertDialogCancel className="w-full">{cancelLabel}</AlertDialogCancel>
          </div>
        ) : (
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
            className="bg-error text-white hover:bg-error/90"
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
