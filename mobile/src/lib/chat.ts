import { mergeTimeline } from '@shared/chat-timeline';
import { attachTasks, openCards, previewLine, type TaskCard, type WorkCard } from '@shared/team-chat';
import type { Message } from '../api/messages';
import type { TeamItem } from '../api/team-chat';
import { formatDay, formatTime, istToday } from './format';

export type ChatEntry = {
  id: string;
  createdAt: string;
  by: string | null;
  customerId: string | null;
  customerName: string;
  tasks: TaskCard[];
  message?: Message;
  card?: WorkCard;
  quote?: { by: string | null; text: string } | null;
  canDelete?: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const SAME_GROUP_MS = 5 * 60_000;

const istDay = (iso: string) => istToday(new Date(iso));

export function dayLabel(iso: string): string {
  const day = istDay(iso);
  if (day === istToday()) return 'Today';
  if (day === istToday(new Date(Date.now() - DAY_MS))) return 'Yesterday';
  return formatDay(day);
}

export const lastSeen = (iso: string) => (istDay(iso) === istToday() ? formatTime(iso) : dayLabel(iso).replace(/^\w{3}, /, ''));

const summary = (m: { kind: string; text?: string; pdfName?: string }) => previewLine(m.kind, m.text || m.pdfName || null) || 'Message';

const cardEntry = (card: WorkCard): ChatEntry => ({
  id: card.id,
  createdAt: card.createdAt,
  by: card.createdById,
  customerId: card.customerId,
  customerName: card.customerName,
  tasks: [],
  card,
});

export const cardTitle = (card: WorkCard) => (card.type === 'task' ? card.title : card.work.split('\n')[0]);

export function entryText(e: ChatEntry): string {
  if (e.card) return cardTitle(e.card);
  return e.message ? summary(e.message) : '';
}

export function teamEntries(items: TeamItem[]): ChatEntry[] {
  return items.map((item) => {
    if (item.type !== 'message') return cardEntry(item);
    const { replyTo, canDelete, tasks, customerId, customerName, ...m } = item;
    return {
      id: m.id,
      createdAt: m.createdAt,
      by: m.senderId,
      customerId,
      customerName,
      tasks,
      canDelete,
      quote: replyTo ? { by: replyTo.senderId, text: summary(replyTo) } : undefined,
      message: { ...m, customerId: customerId ?? '', isForwarded: false, reactions: [] },
    };
  });
}

export function ticketEntries(messages: Message[], cards: WorkCard[]): ChatEntry[] {
  const { inMessage, alone } = attachTasks(messages, cards);
  const byId = new Map(messages.map((m) => [m.id, m]));
  return mergeTimeline(messages, alone).map((e) => {
    if (e.card) return { ...cardEntry(e.card), customerName: '' };
    const m = e.message;
    const task = inMessage.get(m.id);
    const quoted = m.replyToMessageId ? byId.get(m.replyToMessageId) : undefined;
    return {
      id: m.id,
      createdAt: m.createdAt,
      by: m.senderId,
      customerId: m.customerId,
      customerName: '',
      tasks: task ? [task] : [],
      message: m,
      quote: m.replyToMessageId ? (quoted ? { by: quoted.senderId, text: summary(quoted) } : null) : undefined,
    };
  });
}

export function matchesEntry(e: ChatEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const words = e.card
    ? e.card.type === 'task' ? `${e.card.title} ${e.card.description}` : e.card.work
    : `${e.message?.text ?? ''} ${e.message?.pdfName ?? ''}`;
  return words.toLowerCase().includes(q);
}

export const startsDay = (e: ChatEntry, before: ChatEntry | undefined) => !before || istDay(before.createdAt) !== istDay(e.createdAt);

export const followsOn = (e: ChatEntry, before: ChatEntry | undefined) =>
  !!before &&
  before.message?.kind !== 'system' &&
  e.message?.kind !== 'system' &&
  before.by === e.by &&
  before.customerName === e.customerName &&
  !startsDay(e, before) &&
  Date.parse(e.createdAt) - Date.parse(before.createdAt) < SAME_GROUP_MS;

export function pendingWork(items: TeamItem[], filter: { personId?: string; search?: string } = {}): WorkCard[] {
  const cards = items.filter((i): i is WorkCard => i.type !== 'message');
  return openCards(cards, { personId: filter.personId, search: filter.search?.trim() }).reverse();
}

export function waitingFor(card: WorkCard): string[] {
  if (card.type === 'service') return card.assigneeId ? [card.assigneeId] : [];
  return card.people.filter((p) => !p.completed).map((p) => p.assigneeId);
}

export function tickable(card: WorkCard, myId: string, canTick: (assigneeId: string) => boolean): string | null {
  if (card.type !== 'task') return null;
  const open = card.people.filter((p) => !p.completed && canTick(p.assigneeId));
  const mine = open.find((p) => p.assigneeId === myId);
  if (mine) return mine.taskId;
  return card.people.filter((p) => !p.completed).length === 1 && open.length === 1 ? open[0].taskId : null;
}
