type Person = { id: string; role: string };
type TaskPeople = { assigneeId: string; createdById: string };

export const canManageTasks = (user: Person) => user.role === "super-admin";

export const canSeeTask = (user: Person, task: TaskPeople) =>
  canManageTasks(user) || task.assigneeId === user.id || task.createdById === user.id;

export const canToggleTask = (user: Person, task: TaskPeople) =>
  canManageTasks(user) || task.assigneeId === user.id;

export const canRemoveTaskFile = (user: Person, task: TaskPeople, file: { uploadedById: string | null }) =>
  canManageTasks(user) || task.createdById === user.id || (canSeeTask(user, task) && file.uploadedById === user.id);

export const TASK_MAX_ASSIGNEES = 30;
