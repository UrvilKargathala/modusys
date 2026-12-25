"use client";

import { useEffect } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X, ChevronLeft, ChevronRight, Download, Trash2 } from "lucide-react";
import { isPdfFile, type FileKind } from "@shared/file-types";

export type ViewerItem = { id: string; name: string; url: string; type: FileKind };

export function MediaLightbox({
  items,
  index,
  onClose,
  onNavigate,
  onDelete,
}: {
  items: ViewerItem[];
  index: number;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
  onDelete?: (id: string) => void;
}) {
  const item = items[index];

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key === "ArrowRight" && index < items.length - 1) onNavigate(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onNavigate(index - 1);
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [index, items.length, onClose, onNavigate]);

  if (!item) return null;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup aria-label={item.name} className="fixed inset-0 z-[200] flex items-center justify-center bg-grey-900/90 outline-none">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="absolute right-4 top-4 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <a
            href={item.url}
            download={item.name}
            aria-label="Download"
            className="absolute right-16 top-4 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <Download className="h-5 w-5" />
          </a>

          {onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(item.id);
                if (items.length > 1) onNavigate(index > 0 ? index - 1 : 0);
                else onClose();
              }}
              aria-label="Delete"
              className="absolute right-28 top-4 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-error"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          )}

          {index > 0 && (
            <button
              type="button"
              onClick={() => onNavigate(index - 1)}
              aria-label="Previous"
              className="absolute left-4 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          {index < items.length - 1 && (
            <button
              type="button"
              onClick={() => onNavigate(index + 1)}
              aria-label="Next"
              className="absolute right-4 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}

          <div className="flex max-h-[85vh] max-w-[90vw] flex-col items-center gap-3">
            {item.type === "image" ? (
              <img
                src={item.url}
                alt={item.name}
                className="max-h-[80vh] max-w-[90vw] cursor-zoom-in object-contain transition-transform hover:scale-125"
              />
            ) : item.type === "video" ? (
              <video src={item.url} controls autoPlay className="max-h-[80vh] max-w-[90vw]" />
            ) : isPdfFile(item.name) ? (
              <iframe src={item.url} title={item.name} className="h-[78vh] w-[80vw] max-w-4xl rounded-lg bg-white" />
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-lg bg-card p-10 text-grey-500">
                <span className="font-body text-sm">{item.name}</span>
                <a href={item.url} download={item.name} className="text-xs text-primary underline">
                  Download document
                </a>
              </div>
            )}
            <span className="text-sm font-body text-white/70">{item.name}</span>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
