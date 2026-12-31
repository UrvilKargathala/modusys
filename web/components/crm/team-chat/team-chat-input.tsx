"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Mic, Paperclip, Reply, Send, Square, X } from "lucide-react";
import { MentionDropdown } from "@/components/crm/pipeline/customer-panel/mention-dropdown";
import { CustomerSelect } from "@/components/crm/tasks/customer-select";
import { TASK_FILE_RULES } from "@/components/crm/tasks/task-files";
import { fileProblem } from "@/components/shared/attached-files";
import { sendTeamMessage, uploadTeamFile, type NewTeamMessage } from "@/lib/chat/team-chat";
import { toastStore } from "@/lib/store/toast-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn } from "@/lib/utils";
import { TASK_FILE_MAX_COUNT } from "@shared/file-types";
import type { OrgUser } from "@shared/models/user";
import { mentionedIn } from "@shared/team-chat";

export type ReplyTo = { type: "message" | "task" | "service" | "ticket"; id: string; name: string; text: string; customerId: string | null };

export type TeamChatInputHandle = { attach: (files: FileList | null) => void; focus: () => void };

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const replyField = { message: "replyToId", task: "replyToTaskId", service: "replyToServiceId", ticket: "replyToTicketMessageId" } as const;

export type Drafts = Map<string, { text: string; picked: string[] }>;

export const TeamChatInput = forwardRef<TeamChatInputHandle, {
  replyTo: ReplyTo | null;
  onClearReply: () => void;
  customerId?: string;
  drafts: Drafts;
  onTyping?: () => void;
  onSent: () => Promise<unknown>;
}>(function TeamChatInput({ replyTo, onClearReply, customerId: fixedCustomerId = "", drafts, onTyping, onSent }, ref) {
  const users = useOrgUsers();
  const [text, setText] = useState(() => drafts.get(fixedCustomerId)?.text ?? "");
  const [picked, setPicked] = useState(() => drafts.get(fixedCustomerId)?.picked ?? []);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [customerPick, setCustomerPick] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [recording, setRecording] = useState<number | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  const customerId = fixedCustomerId || replyTo?.customerId || customerPick;
  const sending = progress !== null;
  const hasContent = text.trim() !== "" || files.length > 0;
  const canSend = !sending && hasContent;
  const matches: OrgUser[] = mentionQuery === null ? [] : users.filter((u) => u.name.toLowerCase().includes(mentionQuery.toLowerCase()));

  const attach = (list: FileList | null) => {
    const good: File[] = [];
    for (const file of Array.from(list ?? [])) {
      const problem = fileProblem(file, TASK_FILE_RULES);
      if (problem) toastStore.show(problem, "error");
      else good.push(file);
    }
    if (files.length + good.length > TASK_FILE_MAX_COUNT) toastStore.show(`Add up to ${TASK_FILE_MAX_COUNT} files at a time`, "error");
    setFiles([...files, ...good].slice(0, TASK_FILE_MAX_COUNT));
    textarea.current?.focus();
  };

  useImperativeHandle(ref, () => ({ attach, focus: () => textarea.current?.focus() }));

  useEffect(() => {
    drafts.set(fixedCustomerId, { text, picked });
  }, [drafts, fixedCustomerId, text, picked]);

  const isRecording = recording !== null;
  useEffect(() => {
    if (!isRecording) return;
    const t = setInterval(() => setRecording((s) => (s === null ? s : s + 1)), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  useEffect(
    () => () => {
      const active = recorder.current;
      if (!active || active.state === "inactive") return;
      active.onstop = null;
      active.stop();
      active.stream.getTracks().forEach((t) => t.stop());
    },
    []
  );

  const typed = (value: string) => {
    setText(value);
    onTyping?.();
    const upToCursor = value.slice(0, textarea.current?.selectionStart ?? value.length);
    const at = upToCursor.lastIndexOf("@");
    setMentionQuery(at === -1 || /\s/.test(upToCursor.slice(at + 1)) ? null : upToCursor.slice(at + 1));
  };

  const mention = (user: OrgUser) => {
    const cursor = textarea.current?.selectionStart ?? text.length;
    const at = text.slice(0, cursor).lastIndexOf("@");
    setText(`${text.slice(0, at)}@${user.name} ${text.slice(cursor)}`);
    setPicked([...new Set([...picked, user.id])]);
    setMentionQuery(null);
    textarea.current?.focus();
  };

  const post = async (message: Omit<NewTeamMessage, "customerId">) => {
    await sendTeamMessage({
      ...message,
      customerId: customerId || undefined,
      ...(replyTo && { [replyField[replyTo.type]]: replyTo.id }),
    });
    setCustomerPick("");
    onClearReply();
  };

  const send = async () => {
    if (!canSend) return;
    const typing = document.activeElement === textarea.current;
    setProgress(0);
    try {
      const uploads: { key: string; name: string }[] = [];
      for (const [i, file] of files.entries()) {
        const key = await uploadTeamFile(file, (percent) => setProgress(((i + percent / 100) / files.length) * 100)).catch(() => {
          throw new Error(`Could not upload ${file.name}. Try again.`);
        });
        uploads.push({ key, name: file.name });
      }
      await post({ text: text.trim(), files: uploads, mentionedUserIds: mentionedIn(text, picked, users) });
      setText("");
      setPicked([]);
      setFiles([]);
      drafts.delete(fixedCustomerId);
      await onSent();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not send. Try again.", "error");
    } finally {
      setProgress(null);
      if (typing) requestAnimationFrame(() => textarea.current?.focus());
    }
  };

  const sendVoice = async (blob: Blob, durationSec: number) => {
    setProgress(0);
    try {
      await post({ text: "", voice: { key: await uploadTeamFile(blob, setProgress), durationSec } });
      await onSent();
    } catch {
      toastStore.show("Could not send the voice note. Try again.", "error");
    } finally {
      setProgress(null);
    }
  };
  const latestSendVoice = useRef(sendVoice);
  useEffect(() => {
    latestSendVoice.current = sendVoice;
  });

  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const active = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const started = Date.now();
      active.ondataavailable = (e) => chunks.push(e.data);
      active.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(null);
        const type = active.mimeType.includes("mp4") ? "audio/mp4" : "audio/webm";
        void latestSendVoice.current(new Blob(chunks, { type }), Math.round((Date.now() - started) / 1000));
      };
      active.start();
      recorder.current = active;
      setRecording(0);
    } catch {
      toastStore.show("Allow the microphone in your browser settings to record a voice note.", "error");
    }
  };

  const note = sending ? (
    <>Sending <span className="font-number">{Math.round(progress)}%</span></>
  ) : customerId && (hasContent || !fixedCustomerId) ? (
    fixedCustomerId ? "This also shows in All team." : "This also goes to the customer's own chat."
  ) : null;

  const round = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full";

  return (
    <div className="border-t border-grey-100 bg-white/60 p-2 max-md:bg-card max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:px-4 sm:py-3">
      <div className="flex w-full flex-col gap-1.5 rounded-2xl border border-grey-200 bg-white/95 p-1.5 focus-within:border-primary">
        {replyTo && (
          <div className="flex items-start gap-2 rounded-2xl bg-light-600 px-3 py-1.5">
            <Reply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 text-xs font-heading">
              <div className="text-primary">Replying to {replyTo.name}</div>
              <div className="truncate text-grey-700">{replyTo.text}</div>
            </div>
            <button type="button" onClick={onClearReply} aria-label="Cancel reply" className="rounded-full p-1 text-grey-600 hover:bg-grey-100 hover:text-grey-900">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {files.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 px-1.5 pt-1">
            {files.map((file, i) => (
              <li key={`${file.name}-${file.size}-${i}`} className="flex max-w-56 items-center gap-1 rounded-full bg-light-600 py-1 pl-3 pr-1 text-xs font-heading text-grey-800">
                <span className="truncate">{file.name}</span>
                <button type="button" disabled={sending} aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((_, n) => n !== i))} className="rounded-full p-1 text-grey-600 hover:text-error">
                  <X className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {isRecording ? (
          <div className="flex items-center gap-3 pl-3">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-error motion-reduce:animate-none" />
            <span className="flex-1 text-sm font-number text-error">Recording… {clock(recording)}</span>
            <button type="button" onClick={() => recorder.current?.stop()} aria-label="Stop and send" className={cn(round, "bg-error text-white")}>
              <Square className="h-3.5 w-3.5 fill-white" />
            </button>
          </div>
        ) : (
          <div className="relative flex flex-col gap-1">
            {matches.length > 0 && <MentionDropdown users={matches} onSelect={mention} />}
            <textarea
              ref={textarea}
              value={text}
              rows={1}
              maxLength={4000}
              disabled={sending}
              aria-label="Message to the team"
              placeholder="Message, @name for a task"
              onChange={(e) => typed(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey) return;
                e.preventDefault();
                void send();
              }}
              className="field-sizing-content max-h-32 min-h-9 w-full resize-none overflow-y-auto bg-[#0000]! px-2 py-2 text-sm font-heading text-grey-900 outline-none placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap placeholder:text-grey-500"
            />
            <div className="flex items-center gap-1">
              <button type="button" disabled={sending} onClick={() => fileInput.current?.click()} aria-label="Attach files" title="Attach files" className={cn(round, "text-grey-600 hover:bg-light-600 hover:text-primary")}>
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={TASK_FILE_RULES.accept}
                className="hidden"
                aria-label="Files for Team Chat"
                onChange={(e) => {
                  attach(e.target.files);
                  e.target.value = "";
                }}
              />
              <button type="button" disabled={sending} onClick={() => void record()} aria-label="Record voice note" title="Record voice note" className={cn(round, "text-grey-600 hover:bg-light-600 hover:text-primary")}>
                <Mic className="h-4 w-4" />
              </button>
              {!fixedCustomerId && (
                <CustomerSelect
                  aria-label="Customer for this message"
                  emptyLabel="No customer"
                  value={customerId}
                  disabled={sending || !!replyTo?.customerId}
                  onChange={(e) => setCustomerPick(e.target.value)}
                  className={cn(
                    "ml-1 h-8 min-w-0 max-w-44 rounded-full px-3 text-xs font-heading outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    customerId ? "bg-primary-transparent text-primary" : "bg-light-600 text-grey-700"
                  )}
                />
              )}
              <span role="status" className="min-w-0 flex-1 truncate px-2 text-[11px] font-heading text-grey-600 max-sm:invisible">{note}</span>
              <button type="button" disabled={!canSend} onClick={() => void send()} aria-label="Send message" title="Send" className={cn(round, hasContent ? "bg-primary text-white hover:bg-primary/90" : "bg-light-600 text-grey-500", sending && "opacity-50")}>
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
