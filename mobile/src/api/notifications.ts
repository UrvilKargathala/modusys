import { api } from './client';

export type AppNotification = {
  id: string;
  userId: string;
  type: string;
  relatedTaskId: string;
  message: string;
  read: boolean;
  createdAt: string;
  live?: { kind: LiveKind; customerId?: string; taskId?: string };
};

export type LiveKind = 'stale-quote' | 'quote-status' | 'new-lead' | 'task-assigned' | 'task-completed';

export type LiveNotification = {
  id: string;
  kind: LiveKind;
  message: string;
  createdAt: string;
  href?: string;
  customerId?: string;
  taskId?: string;
};

export function listLiveNotifications() {
  return api<LiveNotification[]>('/api/mobile/notifications');
}

export function listNotifications() {
  return api<AppNotification[]>('/api/notifications');
}

export function markNotificationRead(id: string) {
  return api<{ ok: true }>(`/api/notifications/${encodeURIComponent(id)}`, { method: 'PATCH', body: {} });
}

export function markAllNotificationsRead() {
  return api<{ ok: true }>('/api/notifications/mark-all-read', { method: 'POST' });
}
