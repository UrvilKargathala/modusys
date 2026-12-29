import { taskFileMime } from '@shared/file-types';
import type { TaskCard, TeamCustomers, WorkCard } from '@shared/team-chat';
import { api } from './client';
import type { ChatDraft, MessageKind } from './messages';
import { uploadFile, type LocalFile } from './upload';

export type TeamMessage = {
  type: 'message';
  id: string;
  kind: Exclude<MessageKind, 'system'>;
  senderId: string | null;
  text?: string;
  mentionedUserIds: string[];
  imageUrls: string[];
  audioUrl?: string;
  durationSec?: number;
  pdfUrl?: string;
  pdfName?: string;
  createdAt: string;
  customerId: string | null;
  customerName: string;
  replyTo: { senderId: string | null; kind: string; text?: string; pdfName?: string } | null;
  canDelete: boolean;
  tasks: TaskCard[];
};

export type TeamItem = TeamMessage | WorkCard;
export type TeamFeed = { items: TeamItem[]; from: string | null; hasMore: boolean };

export type TeamTarget = {
  customerId?: string;
  replyToId?: string;
  replyToTaskId?: string;
  replyToServiceId?: string;
  replyToTicketMessageId?: string;
};

const BASE = '/api/team-chat';

export function loadTeamFeed(query: { view?: 'pending'; from?: string; before?: string }) {
  const params = Object.entries(query)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`);
  return api<TeamFeed>(`${BASE}${params.length ? `?${params.join('&')}` : ''}`);
}

export function listTeamCustomers() {
  return api<TeamCustomers>(`${BASE}/customers`);
}

export function getTeamUnread() {
  return api<{ unread: number }>(`${BASE}/read`).then((r) => r.unread);
}

export function markTeamRead() {
  return api<{ ok: boolean }>(`${BASE}/read`, { method: 'POST' });
}

export function listCustomerWork(customerId: string) {
  return api<WorkCard[]>(`/api/customers/${encodeURIComponent(customerId)}/work`);
}

export function deleteTeamMessage(id: string) {
  return api<{ ok: boolean }>(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

const EXTENSION: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'application/pdf': 'pdf' };

export function nameWithType(file: LocalFile): string {
  return taskFileMime(file.name) ? file.name : `${file.name}.${EXTENSION[file.type.toLowerCase()] ?? 'jpg'}`;
}

export async function sendTeamMessage(draft: ChatDraft, target: TeamTarget) {
  const files = await Promise.all(
    [...draft.photos, ...draft.pdfs].map(async (f) => {
      const name = nameWithType(f);
      return { key: await uploadFile(`${BASE}/presign`, { uri: f.uri, type: f.type, name }), name };
    }),
  );
  return api<{ id: string }>(BASE, { body: { text: draft.text, files, mentionedUserIds: draft.mentionedUserIds, ...target } });
}

export async function sendTeamVoice(uri: string, durationSec: number, target: TeamTarget) {
  const key = await uploadFile(`${BASE}/presign`, { uri, type: 'audio/mp4', name: `voice-note-${Date.now()}.mp4` });
  return api<{ id: string }>(BASE, { body: { voice: { key, durationSec }, ...target } });
}
