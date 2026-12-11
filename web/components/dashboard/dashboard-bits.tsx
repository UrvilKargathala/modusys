"use client";

import { cn } from "@/lib/utils";

export function inrShort(value: number) {
  if (value >= 1e7) return `₹${(value / 1e7).toFixed(2)} Cr`;
  if (value >= 1e5) return `₹${(value / 1e5).toFixed(1)} L`;
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

const TONES = ["bg-primary-100 text-primary", "bg-picked text-grey-900", "bg-success-transparent text-success", "bg-indigo-transparent text-indigo", "bg-cyan-transparent text-cyan", "bg-pink-transparent text-pink"];

export function Initials({ name, className }: { name: string; className?: string }) {
  const tone = TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TONES.length];
  return (
    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", tone, className)} title={name}>
      {initialsOf(name)}
    </span>
  );
}

export function MiniTabs<K extends string>({ tabs, value, onChange }: { tabs: { key: K; label: string; count?: number }[]; value: K; onChange: (key: K) => void }) {
  return (
    <div className="flex shrink-0 gap-1 overflow-x-auto rounded-lg bg-light-600 p-0.5 [scrollbar-width:none]">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={cn(
            "flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-body font-medium transition-colors",
            value === t.key ? "bg-white text-grey-900 shadow-sm ring-1 ring-black/5" : "text-grey-500 hover:text-grey-800"
          )}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && <span className="font-number text-[10px] text-grey-400">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function timeAgoShort(iso: string) {
  const now = Date.now();
  const t = new Date(iso).getTime();
  if (!iso || Number.isNaN(t)) return "—";
  const min = Math.max(0, Math.round((now - t) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export function daysFromToday(iso: string) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

export function daysSinceIso(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

export function isThisMonth(isoDate: string) {
  const t = new Date();
  return isoDate.slice(0, 7) === `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`;
}
