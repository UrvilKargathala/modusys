import { UserPlus, Clock3, CheckCircle2, AtSign, CalendarDays, CalendarX2, AlertTriangle, FileText, AlarmClock, Store, Wrench } from "lucide-react";
import type { NotificationType } from "@/lib/store/notifications-store";
import type { VirtualNotification } from "@shared/notifications-feed";

export const notificationStyle: Record<
  NotificationType,
  { icon: typeof UserPlus; iconClass: string; bgClass: string; actionNeeded: boolean }
> = {
  assigned: { icon: UserPlus, iconClass: "text-secondary", bgClass: "bg-secondary-transparent", actionNeeded: true },
  "due-soon": { icon: Clock3, iconClass: "text-orange", bgClass: "bg-orange-transparent", actionNeeded: true },
  completed: { icon: CheckCircle2, iconClass: "text-success", bgClass: "bg-success-transparent", actionNeeded: false },
  mentioned: { icon: AtSign, iconClass: "text-primary", bgClass: "bg-primary-transparent", actionNeeded: true },
  "leave-requested": {
    icon: CalendarDays,
    iconClass: "text-warning-900",
    bgClass: "bg-warning-transparent",
    actionNeeded: true,
  },
  "leave-approved": {
    icon: CalendarDays,
    iconClass: "text-success",
    bgClass: "bg-success-transparent",
    actionNeeded: false,
  },
  "leave-rejected": {
    icon: CalendarX2,
    iconClass: "text-error",
    bgClass: "bg-error-transparent",
    actionNeeded: false,
  },
  "attendance-correction": {
    icon: Clock3,
    iconClass: "text-info",
    bgClass: "bg-info-transparent",
    actionNeeded: true,
  },
  "app-error": {
    icon: AlertTriangle,
    iconClass: "text-error",
    bgClass: "bg-error-transparent",
    actionNeeded: true,
  },
  "vendor-enquiry": { icon: Store, iconClass: "text-teal", bgClass: "bg-teal-transparent", actionNeeded: false },
  "service-assigned": { icon: Wrench, iconClass: "text-orange", bgClass: "bg-orange-transparent", actionNeeded: true },
};

export const virtualNotificationStyle: Record<
  VirtualNotification["kind"],
  { icon: typeof UserPlus; iconClass: string; bgClass: string; actionNeeded: boolean }
> = {
  "stale-quote": { icon: AlertTriangle, iconClass: "text-warning-900", bgClass: "bg-warning-transparent", actionNeeded: false },
  "quote-status": { icon: FileText, iconClass: "text-info", bgClass: "bg-info-transparent", actionNeeded: false },
  "new-lead": { icon: UserPlus, iconClass: "text-secondary", bgClass: "bg-secondary-transparent", actionNeeded: true },
  "task-assigned": { icon: UserPlus, iconClass: "text-secondary", bgClass: "bg-secondary-transparent", actionNeeded: true },
  "task-completed": { icon: CheckCircle2, iconClass: "text-success", bgClass: "bg-success-transparent", actionNeeded: false },
  "task-due": { icon: AlarmClock, iconClass: "text-orange", bgClass: "bg-orange-transparent", actionNeeded: true },
};

export const notificationTitle: Record<string, string> = {
  assigned: "Task assigned",
  "due-soon": "Task due soon",
  completed: "Task completed",
  mentioned: "You were mentioned",
  "leave-requested": "Leave request",
  "leave-approved": "Leave approved",
  "leave-rejected": "Leave rejected",
  "attendance-correction": "Attendance fix request",
  "app-error": "App error",
  "vendor-enquiry": "New vendor enquiry",
  "service-assigned": "Service assigned",
  "stale-quote": "Quote needs follow-up",
  "quote-status": "Quote status changed",
  "new-lead": "New lead",
  "task-assigned": "Task assigned",
  "task-completed": "Task completed",
  "task-due": "Task due",
};

export function isToday(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString();
}
