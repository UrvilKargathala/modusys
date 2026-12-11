"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { useCurrentUser } from "@/lib/auth/session";
import { notificationPanelStore } from "@/lib/store/notification-panel-store";
import { useNotificationRows } from "@/components/layout/use-notification-rows";
import { timeAgo, type NotificationRow } from "@/components/layout/notification-panel";
import { cn } from "@/lib/utils";

const SETTLE_MS = 4000;
const LOGIN_SHOW = 3;
const LOGIN_MS = 9000;
const LIVE_MS = 7000;
const MAX_STACK = 6;
const GAP = 10;
const PEEK = 14;
const PEEK_COUNT = 3;
const BATCH_EVERY_MS = 8 * 60 * 60 * 1000;
export const SIGNED_IN_AT_KEY = "modusys.signedInAt";

type Popup = { key: string; row?: NotificationRow; summary?: number; ms: number };
type Memory = { batchAt: number; seen: string[] };

const memKey = (uid: string) => `modusys.notificationPopups.${uid}`;

function loadMemory(uid: string): Memory {
  try {
    const m = JSON.parse(localStorage.getItem(memKey(uid)) ?? "null") as Memory | null;
    if (m && Array.isArray(m.seen)) return m;
  } catch {}
  return { batchAt: 0, seen: [] };
}

function saveMemory(uid: string, m: Memory) {
  try {
    localStorage.setItem(memKey(uid), JSON.stringify({ batchAt: m.batchAt, seen: m.seen.slice(-500) }));
  } catch {}
}

function chime() {
  try {
    const Ctx = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 784;
    gain.gain.value = 0.04;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    setTimeout(() => (osc.frequency.value = 1046), 110);
    setTimeout(() => {
      osc.stop();
      void ctx.close();
    }, 240);
  } catch {}
}

export function NotificationPopups() {
  const user = useCurrentUser();
  const { rows } = useNotificationRows();
  const [popups, setPopups] = useState<Popup[]>([]);
  const [settled, setSettled] = useState(false);
  const handled = useRef<{ uid: string; batchDone: boolean; seen: Set<string> } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const uid = user?.id;
    if (!uid || !settled) return;
    if (!handled.current || handled.current.uid !== uid) {
      const mem = loadMemory(uid);
      let signedInAt = 0;
      try {
        signedInAt = Number(localStorage.getItem(SIGNED_IN_AT_KEY) ?? 0);
      } catch {}
      const dueBatch = signedInAt > mem.batchAt || Date.now() - mem.batchAt > BATCH_EVERY_MS;
      const seen = new Set(mem.seen);
      const unread = rows.filter((r) => r.unread);
      if (dueBatch && unread.length > 0) {
        const first = unread.slice(0, LOGIN_SHOW).map((r, i) => ({ key: `login-${r.id}`, row: r, ms: LOGIN_MS + i * 1500 }));
        const rest = unread.length - first.length;
        setPopups(rest > 0 ? [...first, { key: "login-summary", summary: unread.length, ms: LOGIN_MS + 4500 }] : first);
        chime();
      }
      rows.forEach((r) => seen.add(r.id));
      handled.current = { uid, batchDone: true, seen };
      saveMemory(uid, { batchAt: dueBatch ? Date.now() : mem.batchAt, seen: [...seen] });
      return;
    }
    const h = handled.current;
    const fresh = rows.filter((r) => r.unread && !h.seen.has(r.id));
    rows.forEach((r) => h.seen.add(r.id));
    if (fresh.length === 0) return;
    saveMemory(uid, { batchAt: loadMemory(uid).batchAt, seen: [...h.seen] });
    setPopups((p) => [...fresh.map((r) => ({ key: `live-${r.id}`, row: r, ms: LIVE_MS })), ...p].slice(0, MAX_STACK));
    chime();
  }, [rows, user?.id, settled]);

  const [expanded, setExpanded] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const close = useCallback((key: string) => setPopups((p) => p.filter((x) => x.key !== key)), []);
  const onHeight = useCallback((key: string, h: number) => setHeights((m) => (m[key] === h ? m : { ...m, [key]: h })), []);
  const open = expanded && popups.length > 1;

  if (popups.length === 0) return null;

  const front = heights[popups[0].key] ?? 96;
  const offsets: number[] = [];
  let acc = 0;
  for (const p of popups) {
    offsets.push(acc);
    acc += (heights[p.key] ?? 96) + GAP;
  }
  const visible = Math.min(popups.length, PEEK_COUNT);
  const stackHeight = open ? acc - GAP : front + (visible - 1) * PEEK;

  return (
    <div
      className="fixed bottom-20 right-4 z-[90] w-[min(23rem,calc(100vw-2rem))] transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:bottom-5"
      style={{ height: stackHeight }}
      role="region"
      aria-label="New notifications"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      {popups.map((p, i) => {
        const hidden = !open && i >= PEEK_COUNT;
        const transform = open ? `translateY(-${offsets[i]}px)` : `translateY(-${i * PEEK}px) scale(${1 - i * 0.05})`;
        return (
          <div
            key={p.key}
            className="absolute bottom-0 right-0 w-full origin-top overflow-hidden rounded-2xl transition-[transform,opacity,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform,
              opacity: hidden ? 0 : 1,
              zIndex: popups.length - i,
              height: open || i === 0 ? heights[p.key] : front,
              pointerEvents: hidden ? "none" : "auto",
            }}
            aria-hidden={!open && i > 0}
          >
            <PopupCard popup={p} paused={expanded} dimmed={!open && i > 0} onClose={close} onHeight={onHeight} />
          </div>
        );
      })}
      {popups.length > 1 && !open && (
        <span className="pointer-events-none absolute -top-6 right-1 rounded-full bg-grey-900/80 px-2 py-0.5 font-number text-[10px] text-white">
          {popups.length} new
        </span>
      )}
    </div>
  );
}

function PopupCard({
  popup,
  paused,
  dimmed,
  onClose: closeKey,
  onHeight,
}: {
  popup: Popup;
  paused: boolean;
  dimmed: boolean;
  onClose: (key: string) => void;
  onHeight: (key: string, h: number) => void;
}) {
  const onClose = useCallback(() => closeKey(popup.key), [closeKey, popup.key]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onHeight(popup.key, el.offsetHeight));
    ro.observe(el);
    onHeight(popup.key, el.offsetHeight);
    return () => ro.disconnect();
  }, [onHeight, popup.key]);
  const left = useRef(popup.ms);
  const startedAt = useRef(0);

  useEffect(() => {
    if (paused) return;
    startedAt.current = Date.now();
    const t = setTimeout(onClose, left.current);
    return () => {
      clearTimeout(t);
      left.current -= Date.now() - startedAt.current;
    };
  }, [paused, onClose]);

  const row = popup.row;
  const Icon = row?.icon ?? Bell;

  return (
    <div
      ref={box}
      role="status"
      className={cn(
        "toast-in relative overflow-hidden rounded-2xl border border-grey-100 bg-card/95 shadow-[0_12px_40px_-12px_rgba(5,16,33,0.35)] backdrop-blur-md transition-[filter] duration-300",
        dimmed && "border-grey-200 bg-grey-100"
      )}
    >
      <div className="flex items-start gap-3 px-3.5 py-3">
        <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", row ? row.bgClass : "bg-primary-transparent")}>
          <Icon className={cn("h-4 w-4", row ? row.iconClass : "text-primary")} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-heading text-sm font-semibold text-grey-900">{row ? row.title ?? "Notification" : "Unread notifications"}</p>
            {row && <span className="shrink-0 font-number text-[11px] text-grey-400">{timeAgo(row.createdAt)}</span>}
          </div>
          <p className="mt-0.5 line-clamp-2 [overflow-wrap:anywhere] font-body text-[13px] leading-snug text-grey-700">
            {row ? row.message : `You have ${popup.summary} unread notifications.`}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (row) row.onClick();
                else notificationPanelStore.set(true);
                onClose();
              }}
              className="rounded-lg bg-primary px-2.5 py-1 text-xs font-body font-medium text-white hover:bg-primary/90"
            >
              {row ? "View" : "Open notifications"}
            </button>
            {row && (
              <button
                type="button"
                onClick={() => {
                  row.onMarkRead();
                  onClose();
                }}
                className="text-xs font-body font-medium text-grey-500 hover:text-grey-900"
              >
                Mark as read
              </button>
            )}
          </div>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} className="-mr-1 -mt-1 rounded-md p-1 text-grey-300 hover:bg-light-600 hover:text-grey-700">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <span
        className={cn("toast-bar absolute bottom-0 left-0 h-0.5", row?.actionNeeded ? "bg-orange" : "bg-primary")}
        style={{ animationDuration: `${popup.ms}ms`, animationPlayState: paused ? "paused" : "running" }}
      />
    </div>
  );
}
