import { api } from './client';
import { uploadFile, type LocalFile } from './upload';

export type MessageKind = 'chat' | 'system' | 'voice' | 'image' | 'pdf';

export type Message = {
  id: string;
  customerId: string;
  kind: MessageKind;
  senderId: string | null;
  text?: string;
  imageUrls: string[];
  audioUrl?: string;
  durationSec?: number;
  pdfUrl?: string;
  pdfName?: string;
  isForwarded: boolean;
  reactions: { emoji: string; count: number; reactedByMe: boolean }[];
  editedAt?: string;
  createdAt: string;
  replyToMessageId?: string;
  starred?: boolean;
  mentionedUserIds?: string[];
};

export type ChatDraft = {
  text: string;
  photos: LocalFile[];
  pdfs: (LocalFile & { size: number })[];
  mentionedUserIds: string[];
};

export function listMessages(customerId: string) {
  return api<Message[]>(`/api/customers/${encodeURIComponent(customerId)}/messages`);
}

const thread = (customerId: string) => `/api/customers/${encodeURIComponent(customerId)}/messages`;

export function sendNote(customerId: string, text: string, mentionedUserIds: string[] = [], replyToMessageId?: string) {
  return api<Message>(thread(customerId), { body: { kind: 'chat', text, mentionedUserIds, replyToMessageId } });
}

export async function sendImages(customerId: string, files: LocalFile[], caption: string, mentionedUserIds: string[] = [], replyToMessageId?: string) {
  const imageKeys = await Promise.all(files.map((f) => uploadFile(`${thread(customerId)}/presign`, f)));
  return api<Message>(thread(customerId), {
    body: { kind: 'image', imageKeys, imageNames: files.map((f) => f.name), text: caption || undefined, mentionedUserIds, replyToMessageId },
  });
}

export async function sendPdf(customerId: string, file: LocalFile & { size: number }) {
  const pdfKey = await uploadFile(`${thread(customerId)}/presign`, file);
  return api<Message>(thread(customerId), { body: { kind: 'pdf', pdfKey, pdfName: file.name, pdfSize: file.size } });
}

export async function sendDraft(customerId: string, draft: ChatDraft, replyToMessageId?: string) {
  if (draft.photos.length) await sendImages(customerId, draft.photos, draft.text, draft.mentionedUserIds, replyToMessageId);
  for (const pdf of draft.pdfs) await sendPdf(customerId, pdf);
  if (!draft.photos.length && draft.text) await sendNote(customerId, draft.text, draft.mentionedUserIds, replyToMessageId);
}

export async function sendVoice(customerId: string, uri: string, durationSec: number) {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase() === 'mp4' ? 'mp4' : 'm4a';
  const audioKey = await uploadFile(`${thread(customerId)}/presign`, { uri, type: 'audio/mp4', name: `voice-note-${Date.now()}.${ext}` });
  return api<Message>(thread(customerId), { body: { kind: 'voice', audioKey, durationSec } });
}

export function markNotesRead(customerId: string) {
  return api<unknown>(`/api/customers/${encodeURIComponent(customerId)}/messages/read-receipts`, { method: 'POST' });
}

const one = (customerId: string, messageId: string) => `${thread(customerId)}/${encodeURIComponent(messageId)}`;

export function reactToMessage(customerId: string, messageId: string, emoji: string) {
  return api<Message>(`${one(customerId, messageId)}/reactions`, { body: { emoji } });
}

export function toggleStar(customerId: string, messageId: string) {
  return api<Message>(`${one(customerId, messageId)}/star`, { method: 'POST' });
}

export function deleteMessage(customerId: string, messageId: string, scope: 'me' | 'everyone') {
  return api<{ ok: boolean; scope: string }>(`${one(customerId, messageId)}?scope=${scope}`, { method: 'DELETE' });
}

export function editMessage(customerId: string, messageId: string, text: string) {
  return api<Message>(one(customerId, messageId), { method: 'PATCH', body: { text } });
}

export function forwardMessage(customerId: string, messageId: string, targetCustomerIds: string[]) {
  return api<unknown>(`${one(customerId, messageId)}/forward`, { body: { targetCustomerIds } });
}

export function messageReaders(customerId: string, messageId: string) {
  return api<{ receipts: { userId: string; readAt: string }[] }>(
    `${thread(customerId)}/read-receipts?messageId=${encodeURIComponent(messageId)}`,
  ).then((r) => r.receipts);
}
