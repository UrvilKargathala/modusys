"use client";

import { useState, useSyncExternalStore } from "react";
import { notificationPanelStore, useNotificationPanelOpen } from "@/lib/store/notification-panel-store";
import { Bell, Check, CheckCheck, BellOff, ArrowRight, type LucideIcon } from "lucide-react";
import { ComputerAlertsRow } from "@/components/layout/computer-alerts-row";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type NotificationRow = {
  id: string;
  kind?: string;
  title?: string;
  message: string;
  createdAt: string;
  icon: LucideIcon;
  iconClass: string;
  bgClass: string;
  actionNeeded: boolean;
  unread: boolean;
  onClick: () => void;
  onMarkRead: () => void;
};

export function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "short" });
const TIME = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

function stamp(iso: string) {
  const d = new Date(iso);
  const days = (Date.now() - d.getTime()) / 86400000;
  const time = TIME.format(d).toUpperCase();
  if (days < 7) return `${WEEKDAY.format(d)} ${time}`;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function NotificationRowItem({ n, onOpen }: { n: NotificationRow; onOpen: () => void }) {
  const showActions = n.actionNeeded && n.unread && n.kind !== "app-error";
  return (
    <div className="group relative flex gap-3 px-4 py-3.5 transition-colors hover:bg-light-600/70">
      <button type="button" onClick={onOpen} aria-label={`Open: ${n.title || "Notification"}`} className="absolute inset-0" />
      <span className={cn("relative z-0 mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-black/5", n.bgClass, n.iconClass, !n.unread && "opacity-60")}>
        <n.icon className="h-[18px] w-[18px]" />
        {n.actionNeeded && n.unread && (
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-error ring-2 ring-popover" />
        )}
      </span>
      <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <span className={cn("text-[13.5px] font-body leading-snug", n.unread ? "font-semibold text-grey-900" : "font-medium text-grey-600")}>
            {n.title || "Notification"}
          </span>
          {n.unread ? (
            <span className="pointer-events-auto relative z-10 flex h-5 w-5 shrink-0 items-center justify-center">
              <span className="h-2 w-2 rounded-full bg-success group-hover:hidden" aria-label="Unread" />
              <button
                type="button"
                onClick={n.onMarkRead}
                aria-label="Mark as read"
                title="Mark as read"
                className="hidden h-5 w-5 items-center justify-center rounded-full text-grey-500 hover:bg-white hover:text-primary group-hover:flex"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </span>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] font-body text-grey-400">
          <span>{stamp(n.createdAt)}</span>
          <span className="font-number">{timeAgo(n.createdAt)}</span>
        </div>
        <p className={cn(
          "mt-1 line-clamp-3 rounded-xl border border-grey-100 bg-light-600 px-3 py-2 text-xs font-body leading-relaxed [overflow-wrap:anywhere]",
          n.unread ? "text-grey-700" : "text-grey-500"
        )} title={n.message}>
          {n.message}
        </p>
        {showActions && (
          <div className="pointer-events-auto relative z-10 mt-1.5 flex gap-2">
            <button type="button" onClick={n.onMarkRead} className="rounded-lg border border-grey-200 bg-white px-3 py-1.5 text-xs font-body font-medium text-grey-700 transition-colors hover:bg-light-600">
              Mark as read
            </button>
            <button type="button" onClick={onOpen} className="inline-flex items-center gap-1 rounded-lg bg-grey-900 px-3 py-1.5 text-xs font-body font-medium text-white transition-colors hover:bg-grey-800 dark:bg-white dark:text-grey-900">
              Open
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export const TABS = [
  { key: "all", label: "View all", kinds: null },
  { key: "tasks", label: "Tasks", kinds: ["assigned", "completed", "mentioned", "service-assigned", "task-assigned", "task-completed", "task-due"] },
  { key: "sales", label: "Sales", kinds: ["new-lead", "stale-quote", "quote-status", "vendor-enquiry"] },
  { key: "team", label: "Team", kinds: ["leave-requested", "leave-approved", "leave-rejected", "attendance-correction"] },
  { key: "alerts", label: "Alerts", kinds: ["app-error"] },
] as const;
export type TabKey = (typeof TABS)[number]["key"];

export function inTab(row: NotificationRow, key: TabKey) {
  const tab = TABS.find((t) => t.key === key);
  if (!tab || !tab.kinds) return true;
  return (tab.kinds as readonly string[]).includes(row.kind ?? "");
}


const DESKTOP = "(min-width: 1024px)";
function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false
  );
}

export function NotificationPanel({
  rows,
  onMarkAllRead,
  inSidebar = false,
}: {
  rows: NotificationRow[];
  onMarkAllRead: () => void;
  inSidebar?: boolean;
}) {
  const isDesktop = useIsDesktop();
  const onScreen = inSidebar === isDesktop;
  const open = useNotificationPanelOpen() && onScreen;
  const setOpen = (next: boolean) => {
    if (onScreen) notificationPanelStore.set(next);
  };
  const [tab, setTab] = useState<TabKey>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const unreadCount = rows.filter((r) => r.unread).length;
  const tabs = TABS.map((t) => ({ ...t, unread: rows.filter((r) => r.unread && inTab(r, t.key)).length, total: rows.filter((r) => inTab(r, t.key)).length })).filter((t) => t.key === "all" || t.total > 0);
  const shown = rows.filter((r) => inTab(r, tab) && (!unreadOnly || r.unread));

  const handleOpen = (n: NotificationRow) => {
    n.onClick();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        className={cn(
          inSidebar ? "relative flex h-10 w-10 items-center justify-center rounded-xl text-grey-600 transition-colors hover:bg-light-600 hover:text-grey-900" : "relative flex h-9 w-9 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-100",
          unreadCount > 0 && !open && "bell-glow text-primary"
        )}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-number font-medium text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent side={inSidebar ? "right" : undefined} align={inSidebar ? "start" : "end"} className="w-[min(26rem,calc(100vw-1.5rem))] gap-0 overflow-hidden rounded-2xl p-0">
        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
          <span className="font-heading text-[17px] font-semibold text-grey-900">Notifications</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setUnreadOnly((v) => !v)}
              aria-pressed={unreadOnly}
              className={cn("rounded-lg px-2 py-1 text-[11px] font-body font-medium transition-colors", unreadOnly ? "bg-primary-transparent text-primary" : "text-grey-500 hover:bg-light-600 hover:text-grey-800")}
            >
              Unread only
            </button>
            <button
              type="button"
              onClick={onMarkAllRead}
              disabled={unreadCount === 0}
              aria-label="Mark all as read"
              title="Mark all as read"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-grey-500 transition-colors hover:bg-light-600 hover:text-primary disabled:cursor-default disabled:text-grey-200 disabled:hover:bg-transparent"
            >
              <CheckCheck className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="px-4 pb-3">
          <div className="flex gap-1 overflow-x-auto rounded-xl border border-grey-100 bg-light-600 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-body font-medium transition-colors",
                  tab === t.key ? "bg-white text-grey-900 shadow-sm ring-1 ring-black/5" : "text-grey-500 hover:text-grey-800"
                )}
              >
                {t.label}
                {t.unread > 0 && (
                  <span className={cn("rounded-md px-1.5 py-px text-[10px] font-number", tab === t.key ? "bg-light-600 text-grey-700" : "bg-white/80 text-grey-500")}>
                    {t.unread > 99 ? "99+" : t.unread}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <ComputerAlertsRow />

        <div className="max-h-[28rem] overflow-y-auto overflow-x-hidden border-t border-dashed border-grey-200">
          {shown.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-light-600 text-grey-300">
                <BellOff className="h-5 w-5" />
              </span>
              <span className="text-sm font-body font-medium text-grey-700">
                {unreadOnly ? "You're all caught up" : "No notifications yet"}
              </span>
              <span className="text-xs font-body text-grey-400">
                {unreadOnly ? "No unread notifications here." : "New activity will show up here."}
              </span>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-dashed divide-grey-200">
              {shown.map((n) => (
                <NotificationRowItem key={n.id} n={n} onOpen={() => handleOpen(n)} />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-grey-100 px-4 py-2.5 text-xs font-body">
          <span className="text-grey-400">{unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}</span>
          <button type="button" onClick={onMarkAllRead} disabled={unreadCount === 0} className="font-medium text-grey-700 hover:text-primary disabled:cursor-default disabled:text-grey-300">
            Mark all as read
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
