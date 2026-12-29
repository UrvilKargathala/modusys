import type { CardFile } from '@shared/team-chat';
import { api } from './client';

export type Task = {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: string;
  assigneeId: string;
  createdById: string;
  customerId: string | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  files?: CardFile[];
};

export function listAllTasks() {
  return api<Task[]>('/api/tasks');
}

export function listMyTasks() {
  return api<Task[]>('/api/tasks?assigneeId=me');
}

export function setTaskDone(id: string, done: boolean) {
  return api<Task>(`/api/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: { completed: done } });
}

export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent';

export function createTask(input: { title: string; description: string; dueDate: string; priority: TaskPriority; linkedCustomerId: string; assigneeId?: string }) {
  return api<Task>('/api/tasks', { body: input });
}

export function updateTask(id: string, input: { title: string; description: string; dueDate: string; priority: TaskPriority; linkedCustomerId: string; assigneeId: string }) {
  return api<Task>(`/api/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: input });
}

export function deleteTask(id: string) {
  return api<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
