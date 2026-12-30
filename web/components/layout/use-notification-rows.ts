"use client";

import { useQuoteNo } from "@/lib/quotes/quote-no";
import { useRouter } from "next/navigation";
import { useNotifications, notificationsStore } from "@/lib/store/notifications-store";
import { virtualReadStore, useReadVirtualIds } from "@/lib/store/virtual-read-store";
import type { NotificationRow } from "@/components/layout/notification-panel";
import { notificationStyle, virtualNotificationStyle, notificationTitle } from "@/lib/layout/notification-style";
import { useLiveFeed } from "@/lib/store/live-feed-store";
import { taskPanelStore } from "@/lib/store/task-panel-store";
import { useCurrentUser } from "@/lib/auth/session";
import { useQuotes } from "@/lib/store/quotes-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useTasks } from "@/lib/store/tasks-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { getVirtualNotifications } from "@shared/notifications-feed";
import { unsaved } from "@/lib/unsaved/unsaved-store";

export function useNotificationRows() {
  const router = useRouter();
  const go = (href: string) => void unsaved.leave(() => router.push(href));
  const currentUser = useCurrentUser();
  const allNotifications = useNotifications();
  const myNotifications = allNotifications
    .filter((n) => n.userId === currentUser.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const quotes = useQuotes();
  const quoteNo = useQuoteNo();
  const customers = useCustomers();
  const tasks = useTasks();
  const users = useOrgUsers();
  const customerName = (id: string | null) => (id ? customers.find((c) => c.id === id)?.name ?? "" : "");
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? "Someone";
  const liveFeed = useLiveFeed();
  const computed = getVirtualNotifications(quotes.map((q) => ({ ...q, quoteNumber: quoteNo(q) })), customers, customerName, tasks, currentUser.id, userName);
  const computedIds = new Set(computed.map((n) => n.id));
  const virtualNotifications = [...computed, ...liveFeed.filter((n) => !computedIds.has(n.id) && virtualNotificationStyle[n.kind])];

  const readVirtualIds = useReadVirtualIds(currentUser.id);

  const notificationRows: NotificationRow[] = [
    ...myNotifications.map((n) => {
      const style = notificationStyle[n.type] ?? notificationStyle.completed;
      return {
        id: n.id,
        kind: n.type as string,
        title: notificationTitle[n.type] ?? "Notification",
        message: n.message,
        createdAt: n.createdAt,
        icon: style.icon,
        iconClass: style.iconClass,
        bgClass: style.bgClass,
        actionNeeded: style.actionNeeded,
        unread: !n.read,
        onMarkRead: () => notificationsStore.markRead(n.id),
        onClick: () => {
          notificationsStore.markRead(n.id);
          if (n.type === "leave-requested") go("/admin/leaves");
          else if (n.type === "leave-approved" || n.type === "leave-rejected") go("/leaves");
          else if (n.type === "attendance-correction") go(n.relatedTaskId || "/attendance/calendar");
          else if (n.type === "vendor-enquiry") go(n.relatedTaskId || "/crm?tab=vendors");
          else if (n.type === "service-assigned") go(n.relatedTaskId || "/crm?tab=services");
          else if (n.type === "app-error") go(n.relatedTaskId || "/admin/logs?tab=errors");
          else taskPanelStore.open(n.relatedTaskId);
        },
      };
    }),
    ...virtualNotifications.map((n) => {
      const style = virtualNotificationStyle[n.kind];
      return {
        id: n.id,
        kind: n.kind as string,
        title: notificationTitle[n.kind] ?? "Notification",
        message: n.message,
        createdAt: n.createdAt,
        icon: style.icon,
        iconClass: style.iconClass,
        bgClass: style.bgClass,
        actionNeeded: style.actionNeeded,
        unread: !readVirtualIds.has(n.id),
        onMarkRead: () => virtualReadStore.markRead(currentUser.id, n.id),
        onClick: () => {
          virtualReadStore.markRead(currentUser.id, n.id);
          if (n.taskId) taskPanelStore.open(n.taskId);
          else if (n.href) go(n.href);
          else if (n.customerId) customerPanelStore.open(n.customerId);
        },
      };
    }),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const markAllRead = () => {
    notificationsStore.markAllRead(currentUser.id);
    virtualReadStore.markAllRead(currentUser.id, virtualNotifications.map((n) => n.id));
  };

  return { rows: notificationRows, markAllRead };
}
