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

export type ReplyTo = { type: "message" | "task" | "service"; id: string; name: string; text: string; customerId: string | null };

export type TeamChatInputHandle = { attach: (files: FileList | null) => void; focus: () => void };

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const replyField = { message: "replyToId", task: "replyToTaskId", service: "replyToServiceId" } as const;

export const TeamChatInput = forwardRef<TeamChatInputHandle, {
  replyTo: ReplyTo | null;
  onClearReply: () => void;
  defaultCustomerId: string;
  onSent: () => Promise<unknown>;
}>(function TeamChatInput({ replyTo, onClearReply, defaultCustomerId, onSent }, ref) {
  const users = useOrgUsers();
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [customerPick, setCustomerPick] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [recording, setRecording] = useState<number | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  const customerId = replyTo?.customerId || (customerPick ?? defaultCustomerId);
  const sending = progress !== null;
  const canSend = !sending && (text.trim() !== "" || files.length > 0);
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
    setCustomerPick(null);
    onClearReply();
    await onSent();
  };

  const send = async () => {
    if (!canSend) return;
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
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not send. Try again.", "error");
    } finally {
      setProgress(null);
    }
  };

  const sendVoice = async (blob: Blob, durationSec: number) => {
    setProgress(0);
    try {
      await post({ text: "", voice: { key: await uploadTeamFile(blob, setProgress), durationSec } });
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

  const round = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full";

  return (
    <div className="flex flex-col gap-2 border-t border-grey-100 bg-card p-3">
      {replyTo && (
        <div className="flex items-start gap-2 rounded-md border-l-2 border-primary bg-light-600/60 px-2 py-1.5">
          <Reply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 text-xs font-body">
            <div className="font-medium text-primary">Replying to {replyTo.name}</div>
            <div className="truncate text-grey-600">{replyTo.text}</div>
          </div>
          <button type="button" onClick={onClearReply} aria-label="Cancel reply" className="rounded p-1 text-grey-400 hover:bg-light-600 hover:text-grey-700">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {files.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {files.map((file, i) => (
            <li key={`${file.name}-${file.size}-${i}`} className="flex max-w-56 items-center gap-1 rounded-full bg-light-600 py-1 pl-3 pr-1 text-xs font-body text-grey-700">
              <span className="truncate">{file.name}</span>
              <button type="button" disabled={sending} aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((_, n) => n !== i))} className="rounded-full p-1 text-grey-400 hover:text-error">
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {isRecording ? (
        <div className="flex items-center gap-3 rounded-lg bg-error-transparent px-3 py-2">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-error" />
          <span className="flex-1 text-sm font-number text-error">Recording… {clock(recording)}</span>
          <button type="button" onClick={() => recorder.current?.stop()} aria-label="Stop and send" className="flex h-8 w-8 items-center justify-center rounded-full bg-error text-white">
            <Square className="h-3.5 w-3.5 fill-white" />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
          <div className="w-full shrink-0 sm:w-52">
            <CustomerSelect
              aria-label="Customer for this message"
              emptyLabel="No customer"
              value={customerId}
              disabled={sending || !!replyTo?.customerId}
              onChange={(e) => setCustomerPick(e.target.value)}
            />
          </div>
          <div className="relative flex min-w-0 flex-1 items-end gap-2">
            {matches.length > 0 && <MentionDropdown users={matches} onSelect={mention} />}
            <button type="button" disabled={sending} onClick={() => fileInput.current?.click()} aria-label="Attach files" className={cn(round, "text-grey-400 hover:bg-light-600 hover:text-primary")}>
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
            <textarea
              ref={textarea}
              value={text}
              rows={1}
              maxLength={4000}
              disabled={sending}
              aria-label="Message to the team"
              placeholder="Message… type @ to give someone a task"
              onChange={(e) => typed(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey) return;
                e.preventDefault();
                void send();
              }}
              className="field-sizing-content max-h-32 min-h-9 min-w-0 flex-1 resize-none overflow-y-auto rounded-2xl border border-grey-100 bg-light-600/60 px-3 py-2 text-sm font-body text-grey-900 outline-none placeholder:truncate placeholder:text-grey-400 focus:border-primary"
            />
            <button type="button" disabled={sending} onClick={() => void record()} aria-label="Record voice note" className={cn(round, "text-grey-400 hover:bg-light-600 hover:text-primary")}>
              <Mic className="h-4 w-4" />
            </button>
            <button type="button" disabled={!canSend} onClick={() => void send()} aria-label="Send message" className={cn(round, canSend ? "bg-teal text-grey-900 hover:bg-teal/80" : "bg-grey-100 text-grey-300")}>
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      {(sending || customerId) && (
        <p role="status" className="text-[11px] font-body text-grey-500">
          {sending ? <>Sending <span className="font-number">{Math.round(progress)}%</span></> : "This also goes to the customer's own chat."}
        </p>
      )}
    </div>
  );
});
