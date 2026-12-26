"use client";

import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";

const NAMES_SHOWN = 4;

export function DriveQuestion({ files, onAnswer, onCancel }: { files: File[] | null; onAnswer: (toDrive: boolean) => void; onCancel: () => void }) {
  const names = files ?? [];
  const more = names.length - NAMES_SHOWN;
  const one = names.length === 1;
  return (
    <GlassDialog alert open={files !== null} onOpenChange={(next: boolean) => { if (!next) onCancel(); }}>
      <GlassDialogContent
        className="font-body"
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        }}
      >
        <GlassDialogTitle className="font-heading">
          {one ? "Save this file to Google Drive?" : `Save these ${names.length} files to Google Drive?`}
        </GlassDialogTitle>
        <GlassDialogDescription>
          Yes saves {one ? "it" : "them"} in the customer&apos;s Received Data folder in Google Drive, and in modusys. No keeps {one ? "it" : "them"} in modusys only.
        </GlassDialogDescription>
        <ul aria-label="Files" className="mt-3 flex min-w-0 flex-col gap-1 text-sm">
          {names.slice(0, NAMES_SHOWN).map((f, i) => (
            <li key={`${i}-${f.name}`} className="truncate" title={f.name}>{f.name}</li>
          ))}
          {more > 0 && <li className="opacity-70">and {more} more</li>}
        </ul>
        <GlassDialogFooter>
          <GlassDialogClose onClick={() => onAnswer(false)}>No, modusys only</GlassDialogClose>
          <GlassDialogClose variant="solid" onClick={() => onAnswer(true)}>Yes, save to Drive</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
