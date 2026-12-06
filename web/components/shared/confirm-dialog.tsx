"use client";

import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { GlassSlideToConfirm } from "@/components/liquid-glass/glass-slide-to-confirm";

// Generic destructive-action confirmation — for one-off deletes/discards that
// don't need the extra context an entity-specific dialog (e.g.
// DeleteArchitectDialog) provides.
// Liquid Glass: an alert dialog of glass (a press outside does not close it; focus starts on Cancel).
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
  // Confirm by sliding a glass thumb to the end instead of pressing a button
  // (for actions that can't be undone). The text is written in the track, e.g. "Slide to delete".
  slide?: string;
}) {
  return (
    <GlassDialog alert open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <GlassDialogContent className="font-body">
        <GlassDialogTitle className="font-heading">{title}</GlassDialogTitle>
        {description && <GlassDialogDescription>{description}</GlassDialogDescription>}
        {slide ? (
          <div className="mt-4 flex flex-col gap-3">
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
            <GlassDialogFooter>
              <GlassDialogClose>{cancelLabel}</GlassDialogClose>
            </GlassDialogFooter>
          </div>
        ) : (
          <GlassDialogFooter>
            <GlassDialogClose>{cancelLabel}</GlassDialogClose>
            <GlassDialogClose
              variant="solid"
              className="bg-error! text-white"
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {confirmLabel}
            </GlassDialogClose>
          </GlassDialogFooter>
        )}
      </GlassDialogContent>
    </GlassDialog>
  );
}
