"use client";

import { Clock, AlertCircle, RotateCcw, Play, Pause, MoreVertical, Copy, Pencil, Trash2, Check, CheckCheck, X as XIcon, ListTodo, Reply, Download, Info, Star, Forward, SmilePlus } from "lucide-react";
import Link from "next/link";
import { createElement, useEffect, useRef, useState, type ReactNode } from "react";
import { MessageText } from "@/components/crm/pipeline/customer-panel/message-text";
import { customerMessagesStore, useReadSummary, type CustomerMessage } from "@/lib/store/customer-messages-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { CURRENT_USER_ID } from "@/lib/auth/session";
import { toastStore } from "@/lib/store/toast-store";
import { customersStore } from "@/lib/store/customers-store";
import { downloadFiles, ZipTooBigError } from "@/lib/files/download-files";
import { ZIP_MAX_BYTES, zipFileName } from "@/lib/files/zip-names";
import { ForwardDialog } from "@/components/crm/pipeline/customer-panel/forward-dialog";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "@/components/crm/team-chat/chat-avatar";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { fileIcon } from "@/components/shared/attached-files";
import { fileKindOf, fileTypeLabel, formatFileSize, isPdfFile } from "@shared/file-types";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "🙏", "🎉"];

function timeAgo(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function VoiceBubble({ message }: { message: CustomerMessage }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const isSelf = message.senderId === CURRENT_USER_ID;
  const bars = useRef(Array.from({ length: 24 }, () => 20 + Math.random() * 80)).current;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          if (playing) audioRef.current?.pause();
          else audioRef.current?.play();
        }}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", isSelf ? "bg-white/95 text-own-bubble dark:text-white" : "bg-primary text-white")}
      >
        {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
      </button>
      <div className="flex h-6 flex-1 items-center gap-0.5">
        {bars.map((h, i) => (
          <span key={i} className={cn("w-0.5 rounded-full", isSelf ? "bg-white/60 dark:bg-primary-300" : "bg-primary-400")} style={{ height: `${h}%` }} />
        ))}
      </div>
      <span className="text-xs font-number opacity-80">
        0:{String(message.durationSec ?? 0).padStart(2, "0")}
      </span>
      <audio
        ref={audioRef}
        src={message.audioUrl}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        className="hidden"
      />
    </div>
  );
}

function MessageInfo({ message, orgUsers, onClose }: { message: CustomerMessage; orgUsers: { id: string; name: string }[]; onClose: () => void }) {
  const sender = orgUsers.find((u) => u.id === message.senderId);
  const date = new Date(message.createdAt);
  const dateStr = date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

  const imageCount = message.imageUrls?.length || (message.imageUrl ? 1 : 0);
  const fileNames = message.imageNames?.length ? message.imageNames : message.imageName ? [message.imageName] : [];

  const [seenBy, setSeenBy] = useState<{ userId: string; readAt: string }[]>([]);
  const [loadingSeen, setLoadingSeen] = useState(true);

  useEffect(() => {
    if (message.status !== "sent") { setLoadingSeen(false); return; }
    fetch(`/api/customers/${message.customerId}/messages/read-receipts?messageId=${message.id}`)
      .then((r) => r.json())
      .then((d) => setSeenBy(d.receipts ?? []))
      .catch(() => {})
      .finally(() => setLoadingSeen(false));
  }, [message.id, message.customerId, message.status]);

  const rows: [string, React.ReactNode][] = [
    ["From", sender?.name ?? "Unknown"],
    ["Date", dateStr],
    ["Time", timeStr],
    [
      "Type",
      message.kind === "chat"
        ? "Text"
        : message.kind === "image"
        ? <>Photo{imageCount > 1 ? <> (<span className="font-number">{imageCount}</span>)</> : ""}</>
        : message.kind === "pdf"
        ? fileTypeLabel(message.pdfName ?? "")
        : message.kind === "voice"
        ? "Voice note"
        : "System",
    ],
  ];
  if (message.kind === "pdf" && message.pdfName) rows.push(["File", message.pdfName]);
  if (message.kind === "pdf" && typeof message.pdfSize === "number") rows.push(["Size", formatFileSize(message.pdfSize)]);
  if (fileNames.length > 0) rows.push(["File(s)", fileNames.join(", ")]);
  if (message.kind === "voice" && message.durationSec) rows.push(["Duration", `0:${String(message.durationSec).padStart(2, "0")}`]);
  if (message.editedAt) rows.push(["Edited", new Date(message.editedAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })]);

  const numberRowLabels = new Set(["Date", "Time", "Size", "Duration", "Edited"]);

  const seenUsers = seenBy
    .filter((r) => r.userId !== message.senderId)
    .map((r) => ({
      name: orgUsers.find((u) => u.id === r.userId)?.name ?? "Unknown",
      at: new Date(r.readAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }),
    }));

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs rounded-xl border border-grey-100 bg-card p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-heading text-sm font-semibold text-grey-900">Message Info</span>
          <button type="button" onClick={onClose} className="rounded p-1 text-grey-400 hover:bg-light-600 hover:text-grey-700">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-3">
              <span className="shrink-0 text-xs font-body text-grey-400">{label}</span>
              <span className={cn("text-right text-xs font-body font-medium text-grey-700", numberRowLabels.has(label) && "font-number")}>{value}</span>
            </div>
          ))}
        </div>

        {message.status === "sent" && (
          <div className="mt-3 border-t border-grey-100 pt-3">
            <div className="mb-1.5 flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-secondary" />
              <span className="text-xs font-body font-medium text-grey-700">Seen by</span>
            </div>
            {loadingSeen ? (
              <span className="text-[11px] font-body text-grey-400">Loading…</span>
            ) : seenUsers.length === 0 ? (
              <span className="text-[11px] font-body text-grey-400">No one yet</span>
            ) : (
              <div className="flex flex-col gap-1.5">
                {seenUsers.map((s) => (
                  <div key={s.name + s.at} className="flex items-center justify-between gap-2">
                    <span className="text-xs font-body font-medium text-grey-700">{s.name}</span>
                    <span className="text-[11px] font-number text-grey-400">{s.at}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ReactionPicker({ onPick, onClose }: { onPick: (emoji: string) => void; onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);

  return (
    <div ref={rootRef} className="absolute z-20 mt-1 flex gap-0.5 rounded-full border border-grey-100 bg-card px-1.5 py-1 shadow-md">
      {QUICK_REACTIONS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => { onPick(emoji); onClose(); }}
          className="rounded-full p-1 text-base hover:scale-125 hover:bg-light-600"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

function ReactionPills({ message, isSelf }: { message: CustomerMessage; isSelf: boolean }) {
  const reactions = message.reactions ?? [];
  if (reactions.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap gap-1 pt-0.5", isSelf && "justify-end")}>
      {reactions.map((r) => (
        <button
          key={r.emoji}
          type="button"
          onClick={() => customerMessagesStore.toggleReaction(message.customerId, message.id, r.emoji, CURRENT_USER_ID)}
          className={cn(
            "flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs",
            r.reactedByMe ? "border-primary bg-primary-transparent" : "border-grey-100 bg-light-600"
          )}
        >
          <span>{r.emoji}</span>
          <span className="font-number text-[10px] text-grey-600">{r.count}</span>
        </button>
      ))}
    </div>
  );
}

type TeamActions = { canDelete: boolean; onDelete: () => void };

function MessageActions({
  message,
  isSelf,
  onEdit,
  onReply,
  team,
}: {
  message: CustomerMessage;
  isSelf: boolean;
  team?: TeamActions;
  onEdit: () => void;
  onReply?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showForward, setShowForward] = useState(false);
  const [showDeleteAll, setShowDeleteAll] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const orgUsers = useOrgUsers();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const canCopy = !!message.text || message.kind === "image";
  const canEdit = !team && isSelf && (message.kind === "chat" || (message.kind === "image" && !!message.text));
  const canDeleteEveryone = team ? team.canDelete : isSelf && message.status === "sent";
  const canDeleteMe = !team && message.status === "sent";
  const canReply = !!onReply && message.status !== "pending";
  const canReact = !team && message.status === "sent";
  const canForward = !team && message.status === "sent";
  const isStarred = !!message.starred;
  const downloadUrls: { url: string; name?: string }[] =
    message.status !== "sent"
      ? []
      : message.kind === "image"
      ? (message.imageUrls && message.imageUrls.length > 0
          ? message.imageUrls.map((url, i) => ({ url, name: message.imageNames?.[i] }))
          : message.imageUrl
          ? [{ url: message.imageUrl, name: message.imageName }]
          : [])
      : message.kind === "pdf" && message.pdfUrl
      ? [{ url: message.pdfUrl, name: message.pdfName }]
      : message.kind === "voice" && message.audioUrl
      ? [{ url: message.audioUrl, name: `voice-${message.id}.webm` }]
      : [];
  const canDownload = downloadUrls.length > 0;

  if (!canCopy && !canEdit && !canDeleteMe && !canReply && !canDownload && !canReact && !canForward) return null;

  const copy = async () => {
    try {
      if (message.text) await navigator.clipboard.writeText(message.text);
      else if (message.imageUrl) await navigator.clipboard.writeText(new URL(message.imageUrl, window.location.origin).href);
      toastStore.show("Copied");
    } catch {
      toastStore.show("Copy failed", "error");
    }
    setOpen(false);
  };

  const delForMe = () => {
    customerMessagesStore.deleteMessage(message.customerId, message.id, "me");
    setOpen(false);
  };

  const delForEveryone = () => {
    setShowDeleteAll(true);
    setOpen(false);
  };

  const star = () => {
    customerMessagesStore.toggleStar(message.customerId, message.id);
    setOpen(false);
  };

  const downloadZip = async () => {
    const owner = team ? "Team Chat" : customersStore.getSnapshot().find((c) => c.id === message.customerId)?.name ?? "";
    const files = downloadUrls.map(({ url, name }, i) => ({ id: `${message.id}-${i}`, url, name: name || `file-${i + 1}` }));
    toastStore.show(`Preparing a ZIP of ${files.length} files`, "info");
    try {
      const { failed } = await downloadFiles(files, zipFileName(owner), new AbortController().signal, () => {});
      if (failed.length === files.length) toastStore.show("Could not download the files. Try again.", "error");
      else if (failed.length > 0) toastStore.show(`Not in the ZIP: ${failed.join(", ")}`, "error");
      else toastStore.show(`${files.length} files downloaded as one ZIP`, "success");
    } catch (e) {
      toastStore.show(e instanceof ZipTooBigError ? `That is over ${formatFileSize(ZIP_MAX_BYTES)}. Use Select files to download fewer.` : "Could not download the files. Try again.", "error");
    }
  };

  const download = async () => {
    setOpen(false);
    if (downloadUrls.length > 1) return downloadZip();
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    try {
      for (let i = 0; i < downloadUrls.length; i++) {
        const { url, name } = downloadUrls[i];
        if (isMobile) {
          const fname = name || "download";
          const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}download=1`);
          const blob = await res.blob();
          const file = new File([blob], fname, { type: blob.type || "application/octet-stream" });
          if (navigator.share && navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file] });
          } else {
            const objectUrl = URL.createObjectURL(blob);
            window.open(objectUrl, "_blank");
            setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
          }
        } else {
          const res = await fetch(url);
          const blob = await res.blob();
          const objectUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = objectUrl;
          a.download = name || "download";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
        }
        if (i < downloadUrls.length - 1) await new Promise((r) => setTimeout(r, 400));
      }
      toastStore.show(downloadUrls.length > 1 ? `Downloaded ${downloadUrls.length} files` : "Downloaded", "success");
    } catch {
      toastStore.show("Download failed", "error");
    }
  };

  return (
    <div ref={rootRef} className="relative flex items-center gap-0.5">
      {canReact && (
        <button
          type="button"
          aria-label="React"
          onClick={() => setShowReactionPicker((o) => !o)}
          className="flex h-6 w-6 items-center justify-center rounded-full text-grey-500 opacity-0 transition-opacity hover:bg-light-600 hover:text-grey-700 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 data-[open=true]:opacity-100"
          data-open={showReactionPicker}
        >
          <SmilePlus className="h-3.5 w-3.5" />
        </button>
      )}
      {showReactionPicker && (
        <ReactionPicker
          onClose={() => setShowReactionPicker(false)}
          onPick={(emoji) => customerMessagesStore.toggleReaction(message.customerId, message.id, emoji, CURRENT_USER_ID)}
        />
      )}
      <button
        type="button"
        aria-label="Message actions"
        onClick={() => setOpen((o) => !o)}
        className="flex h-6 w-6 items-center justify-center rounded-full text-grey-500 opacity-0 transition-opacity hover:bg-light-600 hover:text-grey-700 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 data-[open=true]:opacity-100"
        data-open={open}
      >
        <MoreVertical className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className={cn(
          "absolute z-10 mt-1 flex w-44 flex-col overflow-hidden rounded-lg border border-grey-100 bg-card py-1 shadow-lg",
          isSelf ? "right-0" : "left-0"
        )}>
          {canReply && (
            <button
              type="button"
              onClick={() => { onReply?.(); setOpen(false); }}
              className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-grey-700 hover:bg-light-600"
            >
              <Reply className="h-3.5 w-3.5 shrink-0 text-grey-400" />
              Reply
            </button>
          )}
          {canCopy && (
            <button type="button" onClick={copy} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-grey-700 hover:bg-light-600">
              <Copy className="h-3.5 w-3.5 shrink-0 text-grey-400" />
              Copy
            </button>
          )}
          {canDownload && (
            <button type="button" onClick={download} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-grey-700 hover:bg-light-600">
              <Download className="h-3.5 w-3.5 shrink-0 text-grey-400" />
              Download{downloadUrls.length > 1 ? <> (<span className="font-number">{downloadUrls.length}</span>)</> : ""}
            </button>
          )}
          {canForward && (
            <button type="button" onClick={() => { setShowForward(true); setOpen(false); }} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-grey-700 hover:bg-light-600">
              <Forward className="h-3.5 w-3.5 shrink-0 text-grey-400" />
              Forward
            </button>
          )}
          {!team && message.status === "sent" && (
            <button type="button" onClick={star} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-grey-700 hover:bg-light-600">
              <Star className={cn("h-3.5 w-3.5 shrink-0", isStarred ? "fill-warning-900 text-warning-900" : "text-grey-400")} />
              {isStarred ? "Unstar" : "Star"}
            </button>
          )}
          {!team && (
            <button type="button" onClick={() => { setShowInfo(true); setOpen(false); }} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-grey-700 hover:bg-light-600">
              <Info className="h-3.5 w-3.5 shrink-0 text-grey-400" />
              Info
            </button>
          )}
          {canEdit && (
            <button type="button" onClick={() => { onEdit(); setOpen(false); }} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-grey-700 hover:bg-light-600">
              <Pencil className="h-3.5 w-3.5 shrink-0 text-grey-400" />
              Edit
            </button>
          )}
          {(canDeleteMe || canDeleteEveryone) && <div className="my-1 border-t border-grey-100" />}
          {canDeleteMe && (
            <button type="button" onClick={delForMe} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-error hover:bg-error-transparent">
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              Delete for me
            </button>
          )}
          {canDeleteEveryone && (
            <button type="button" onClick={delForEveryone} className="flex items-center gap-2.5 px-3 py-2 text-left text-xs font-body text-error hover:bg-error-transparent">
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              Delete for everyone
            </button>
          )}
        </div>
      )}
      {showInfo && <MessageInfo message={message} orgUsers={orgUsers} onClose={() => setShowInfo(false)} />}
      {showForward && <ForwardDialog customerId={message.customerId} messageId={message.id} onClose={() => setShowForward(false)} />}
      <ConfirmDialog
        open={showDeleteAll}
        onOpenChange={setShowDeleteAll}
        title="Delete message"
        description="Delete this message for everyone? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => (team ? team.onDelete() : customerMessagesStore.deleteMessage(message.customerId, message.id, "everyone"))}
      />
    </div>
  );
}

export type FilePicker = { isTicked: (id: string) => boolean; toggle: (id: string) => void };

export function Tick({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
        on ? "border-primary bg-primary text-white" : "border-grey-300 bg-card",
        className
      )}
    >
      {on && <Check className="h-3.5 w-3.5" />}
    </span>
  );
}

export function BubbleFrame({
  senderId,
  label,
  follows = false,
  actions,
  footer,
  snug = false,
  failed = false,
  below,
  meta,
  children,
}: {
  senderId: string | null;
  label?: ReactNode;
  follows?: boolean;
  actions?: ReactNode;
  footer?: ReactNode;
  snug?: boolean;
  failed?: boolean;
  below?: ReactNode;
  meta: ReactNode;
  children: ReactNode;
}) {
  const orgUsers = useOrgUsers();
  const name = orgUsers.find((u) => u.id === senderId)?.name;
  const isSelf = senderId === CURRENT_USER_ID;
  return (
    <div className={cn("group flex gap-2.5", isSelf && "justify-end")}>
      {!isSelf && (follows ? <span className="w-8 shrink-0" /> : <ChatAvatar name={name ?? "Unknown"} />)}
      <div className={cn("flex min-w-0 max-w-[88%] flex-col gap-1 sm:max-w-[min(75%,36rem)]", isSelf ? "items-end" : "items-start")}>
        {!follows && (!isSelf || label) && (
          <div className="flex max-w-full items-center gap-2">
            {!isSelf && <span className="shrink-0 text-[13px] font-heading font-semibold text-grey-900">{name ?? "Unknown"}</span>}
            {label}
          </div>
        )}
        <div
          className={cn(
            "max-w-full overflow-hidden rounded-2xl border text-sm font-heading",
            isSelf ? "rounded-br-sm border-own-bubble bg-own-bubble text-white" : "rounded-bl-sm border-grey-100 bg-white/95 text-grey-900",
            failed && "border-error",
            footer && "w-88"
          )}
        >
          <div className={snug ? "p-1.5" : "px-3.5 py-2.5"}>{children}</div>
          {footer && <div className={cn("bg-white/95 px-3.5 py-2 text-grey-900", !isSelf && "border-t border-grey-100")}>{footer}</div>}
        </div>
        {below}
        <div className={cn("-my-0.5 flex min-h-6 items-center gap-1.5 text-[11px] font-number text-grey-600", isSelf && "flex-row-reverse")}>
          <span className="flex items-center gap-1.5">{meta}</span>
          {actions}
        </div>
      </div>
    </div>
  );
}

export function MessageBubble({
  message,
  replyTo,
  replyToImageIndex,
  onReply,
  onOpenFile,
  picker,
  team,
  label,
  follows,
  footer,
}: {
  message: CustomerMessage;
  replyTo?: CustomerMessage | null;
  replyToImageIndex?: number;
  onReply?: (imageIndex?: number) => void;
  onOpenFile: (key: string) => void;
  picker?: FilePicker;
  team?: TeamActions;
  label?: ReactNode;
  follows?: boolean;
  footer?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.text ?? "");
  const orgUsers = useOrgUsers();
  const readSummary = useReadSummary(team ? null : message.customerId);

  if (message.kind === "system" && message.text?.includes("\n")) {
    const [title, ...lines] = message.text.split("\n");
    return (
      <div className="flex justify-center py-1">
        <div className="w-full max-w-[92%] rounded-lg border border-teal-200 bg-teal-transparent px-3 py-2 text-xs font-body text-grey-700">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-semibold text-teal">{title}</span>
            <span className="font-number text-grey-400">{timeAgo(message.createdAt)}</span>
          </div>
          {lines.map((l, i) => (
            <p key={i} className="whitespace-pre-wrap break-words">{l}</p>
          ))}
        </div>
      </div>
    );
  }

  if (message.kind === "system") {
    return (
      <div className="flex justify-center py-1">
        <span className="rounded-full bg-white/85 px-3 py-1 text-xs font-heading text-grey-600">
          {message.text} · <span className="font-number">{timeAgo(message.createdAt)}</span>
        </span>
      </div>
    );
  }

  const isSelf = message.senderId === CURRENT_USER_ID;
  const seenByOthers =
    isSelf &&
    message.status === "sent" &&
    readSummary.some((r) => r.userId !== message.senderId && r.lastReadAt && r.lastReadAt >= message.createdAt);

  const saveEdit = () => {
    const next = draft.trim();
    if (next && next !== message.text) customerMessagesStore.editMessage(message.customerId, message.id, next);
    setEditing(false);
  };

  return (
    <BubbleFrame
      senderId={message.senderId}
      label={label}
      follows={follows}
      footer={footer}
      snug={message.kind === "image" || message.kind === "pdf"}
      failed={message.status === "error"}
      actions={
        <MessageActions
          message={message}
          isSelf={isSelf}
          onEdit={() => {
            setDraft(message.text ?? "");
            setEditing(true);
          }}
          onReply={onReply}
          team={team}
        />
      }
      below={
        <>
          <ReactionPills message={message} isSelf={isSelf} />
          {!team && !footer && message.status === "sent" && message.mentionedUserIds && message.mentionedUserIds.length > 0 && (
            <div className={cn("flex flex-wrap gap-1 pt-1", isSelf && "justify-end")}>
              {message.mentionedUserIds
                .filter((id) => id !== message.senderId)
                .map((mentionedId) => {
                  const u = orgUsers.find((x) => x.id === mentionedId);
                  if (!u) return null;
                  return (
                    <Link
                      key={mentionedId}
                      href="/crm?tab=tasks"
                      className="inline-flex items-center gap-1 rounded-full bg-primary-transparent px-2 py-0.5 text-[10px] font-body font-medium text-primary hover:bg-primary/20"
                      title={`A task was assigned to ${u.name}`}
                    >
                      <ListTodo className="h-3 w-3" />
                      Task → {u.name}
                    </Link>
                  );
                })}
            </div>
          )}
        </>
      }
      meta={
        <>
          {message.status === "pending" && (
            <>
              <Clock className="h-3 w-3" /> Sending…
            </>
          )}
          {message.status === "error" && (
            <button
              type="button"
              onClick={() => customerMessagesStore.retryMessage(message.customerId, message.id)}
              className="flex items-center gap-1 text-error hover:underline"
            >
              <AlertCircle className="h-3 w-3" /> Failed — tap to retry <RotateCcw className="h-3 w-3" />
            </button>
          )}
          {message.status === "sent" && (
            <>
              {message.starred && <Star className="h-3 w-3 fill-warning-900 text-warning-900" />}
              {timeAgo(message.createdAt)}
              {message.editedAt && <span className="italic text-grey-400">(edited)</span>}
              {!team && isSelf &&
                (seenByOthers ? (
                  <CheckCheck className="h-3.5 w-3.5 text-secondary" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-grey-300" />
                ))}
            </>
          )}
        </>
      }
    >
      {message.isForwarded && (
        <div className="mb-1 flex items-center gap-1 text-[11px] italic opacity-80">
          <Forward className="h-3 w-3" />
          Forwarded
        </div>
      )}
      {replyTo && (
        <ReplyQuote message={replyTo} isSelf={isSelf} imageIndex={replyToImageIndex} />
      )}
      {message.kind === "voice" ? (
        <VoiceBubble message={message} />
      ) : message.kind === "image" ? (
        <ImageGallery message={message} onReply={onReply} onOpenFile={onOpenFile} team={!!team} picker={message.status === "sent" ? picker : undefined} editing={editing} draft={draft} onDraftChange={setDraft} onSaveEdit={saveEdit} onCancelEdit={() => setEditing(false)} />
      ) : message.kind === "pdf" ? (
        <FileBubble message={message} onOpen={() => onOpenFile(message.id)} picker={message.status === "sent" ? picker : undefined} />
      ) : editing ? (
        <div className="flex items-center gap-1">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                saveEdit();
              }
              if (e.key === "Escape") setEditing(false);
            }}
            autoFocus
            rows={1}
            className="min-w-40 resize-none rounded-md bg-white/60 px-2 py-1 text-sm text-grey-900 outline-none"
          />
          <button {...SAVE_BUTTON} type="button" aria-label="Save" onClick={saveEdit} className="rounded p-1 text-current hover:bg-grey-900/10">
            <Check className="h-3.5 w-3.5" />
          </button>
          <button type="button" aria-label="Cancel" onClick={() => setEditing(false)} className="rounded p-1 text-current hover:bg-grey-900/10">
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <MessageText text={message.text ?? ""} inverted={isSelf} />
      )}
    </BubbleFrame>
  );
}

function FileBubble({ message, onOpen, picker }: { message: CustomerMessage; onOpen: () => void; picker?: FilePicker }) {
  if (!message.pdfUrl) return null;
  const name = message.pdfName ?? "Document.pdf";
  const kind = fileKindOf(name);
  const ticked = picker?.isTicked(message.id);
  return (
    <button
      type="button"
      onClick={() => (picker ? picker.toggle(message.id) : onOpen())}
      aria-label={`${picker ? "Select" : "Open"} ${name}`}
      aria-pressed={ticked}
      className={cn("flex w-full flex-col gap-1.5 rounded-lg text-left", ticked && "ring-2 ring-primary")}
    >
      {kind === "video" && (
        <span className="relative block w-full overflow-hidden rounded-lg bg-grey-900">
          <video src={`${message.pdfUrl}#t=0.1`} preload="metadata" muted playsInline className="max-h-48 w-full object-contain" />
          <span className="absolute inset-0 flex items-center justify-center bg-grey-900/20">
            <Play className="h-8 w-8 fill-white text-white" />
          </span>
        </span>
      )}
      <span className="flex w-full items-center gap-2 rounded-xl bg-light-600 px-2.5 py-2 text-grey-900">
        {picker && <Tick on={!!ticked} />}
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded text-white", isPdfFile(name) ? "bg-error" : "bg-grey-500")}>
          {createElement(fileIcon(name, kind), { className: "h-4 w-4" })}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="line-clamp-2 break-all text-sm font-heading">{name}</span>
          <span className="text-[11px] font-heading text-grey-600">
            {fileTypeLabel(name)}
            {typeof message.pdfSize === "number" && <> · <span className="font-number">{formatFileSize(message.pdfSize)}</span></>}
          </span>
        </span>
      </span>
    </button>
  );
}

function ImageGallery({
  message,
  onReply,
  onOpenFile,
  picker,
  team,
  editing,
  draft,
  onDraftChange,
  onSaveEdit,
  onCancelEdit,
}: {
  message: CustomerMessage;
  onReply?: (imageIndex?: number) => void;
  onOpenFile: (key: string) => void;
  picker?: FilePicker;
  team?: boolean;
  editing?: boolean;
  draft?: string;
  onDraftChange?: (v: string) => void;
  onSaveEdit?: () => void;
  onCancelEdit?: () => void;
}) {
  const urls =
    message.imageUrls && message.imageUrls.length > 0
      ? message.imageUrls
      : message.imageUrl
      ? [message.imageUrl]
      : [];
  const [deleteIdx, setDeleteIdx] = useState<number | null>(null);
  if (urls.length === 0) return null;

  const isSelf = message.senderId === CURRENT_USER_ID;
  const multiImage = urls.length > 1;
  const gridCls =
    urls.length === 1
      ? "grid grid-cols-1"
      : urls.length === 2
      ? "grid grid-cols-2 gap-1"
      : urls.length === 3
      ? "grid grid-cols-3 gap-1"
      : urls.length === 4
      ? "grid grid-cols-2 gap-1"
      : "grid grid-cols-3 gap-1";
  return (
    <div className="flex flex-col gap-1">
      <div className={cn(gridCls, multiImage && "max-w-[280px]")}>
        {urls.map((url, i) => (
          <div key={url + i} className={cn("group/img relative overflow-hidden rounded-lg", picker?.isTicked(`${message.id}-${i}`) && "ring-2 ring-primary")}>
            <button
              type="button"
              aria-label={`${picker ? "Select" : "Open"} ${message.imageNames?.[i] ?? `image ${i + 1}`}`}
              aria-pressed={picker?.isTicked(`${message.id}-${i}`)}
              onClick={() => (picker ? picker.toggle(`${message.id}-${i}`) : onOpenFile(`${message.id}-${i}`))}
              className="w-full"
            >
              <img
                src={url}
                alt={message.imageNames?.[i] ?? `Image ${i + 1}`}
                className={cn(
                  "w-full object-cover",
                  !multiImage ? "max-h-64 object-contain" : "h-24"
                )}
              />
            </button>
            {picker && <Tick on={picker.isTicked(`${message.id}-${i}`)} className="pointer-events-none absolute left-1.5 top-1.5" />}
            {!team && !picker && isSelf && message.status === "sent" && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteIdx(i);
                }}
                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity hover:bg-error group-hover/img:opacity-100"
                aria-label={`Remove image ${i + 1}`}
              >
                <XIcon className="h-3 w-3" />
              </button>
            )}
            {!team && !picker && multiImage && onReply && message.status === "sent" && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onReply(i); }}
                className="absolute bottom-1 right-1 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-body text-white opacity-0 transition-opacity group-hover/img:opacity-100"
              >
                <Reply className="h-3 w-3" /> Reply
              </button>
            )}
          </div>
        ))}
      </div>
      {editing && onDraftChange && onSaveEdit && onCancelEdit ? (
        <div className="flex items-center gap-1 px-1 pt-1">
          <textarea
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSaveEdit(); }
              if (e.key === "Escape") onCancelEdit();
            }}
            autoFocus
            rows={1}
            className="min-w-40 flex-1 resize-none rounded-md bg-white/60 px-2 py-1 text-sm text-grey-900 outline-none"
          />
          <button {...SAVE_BUTTON} type="button" aria-label="Save" onClick={onSaveEdit} className="rounded p-1 text-current hover:bg-grey-900/10">
            <Check className="h-3.5 w-3.5" />
          </button>
          <button type="button" aria-label="Cancel" onClick={onCancelEdit} className="rounded p-1 text-current hover:bg-grey-900/10">
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : message.text ? (
        <p className="whitespace-pre-wrap break-words px-2 pb-1 pt-1.5 text-sm font-heading">{message.text}</p>
      ) : null}
      <ConfirmDialog
        open={deleteIdx !== null}
        onOpenChange={(v) => { if (!v) setDeleteIdx(null); }}
        title="Delete photo"
        description="Are you sure you want to delete this photo? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteIdx !== null) {
            customerMessagesStore.removeImage(message.customerId, message.id, deleteIdx);
            setDeleteIdx(null);
          }
        }}
      />
    </div>
  );
}

function ReplyQuote({ message, isSelf, imageIndex }: { message: CustomerMessage; isSelf: boolean; imageIndex?: number }) {
  const orgUsers = useOrgUsers();
  const sender = orgUsers.find((u) => u.id === message.senderId);

  const urls = message.imageUrls?.length ? message.imageUrls : message.imageUrl ? [message.imageUrl] : [];
  const targetUrl = typeof imageIndex === "number" && urls[imageIndex] ? urls[imageIndex] : null;

  const snippet =
    targetUrl
      ? "Photo"
      : message.text ||
        (message.kind === "image"
          ? "Photo"
          : message.kind === "pdf"
          ? message.pdfName ?? "File"
          : message.kind === "voice"
          ? "Voice note"
          : "Message");
  return (
    <div
      className={cn(
        "mb-1.5 flex items-start gap-2 rounded-lg border-l-[3px] bg-light-600 px-2.5 py-1.5",
        isSelf ? "border-primary-400" : "border-primary"
      )}
    >
      <Reply className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-body font-medium text-primary">
          {sender?.name ?? "Someone"}
        </div>
        <div className="truncate text-xs font-body text-grey-600">{snippet}</div>
      </div>
      {targetUrl && (
        <img src={targetUrl} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
      )}
    </div>
  );
}
