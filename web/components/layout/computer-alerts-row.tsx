"use client";

import { MonitorSmartphone } from "lucide-react";
import { alertsWhenClosed } from "@/lib/alerts/browser";
import { computerAlerts, useComputerAlerts, type ComputerAlertsState } from "@/lib/alerts/computer-alerts";
import { cn } from "@/lib/utils";

function hint(state: ComputerAlertsState) {
  if (state === "blocked") return "Blocked in this browser. Allow notifications for modusys in the browser's site settings, then refresh.";
  if (state === "failed") return "Could not turn on alerts. Check your internet and try again.";
  if (state === "working") return "Please wait...";
  if (state === "off") return "See new messages and tasks on your screen, even when modusys is closed.";
  return alertsWhenClosed(navigator.userAgent)
    ? "On. They come even when modusys is closed."
    : "On. They come while this browser is running, even if modusys is closed.";
}

export function ComputerAlertsRow() {
  const state = useComputerAlerts();
  if (state === "hidden") return null;
  const on = state === "on";

  return (
    <div className="flex items-center gap-3 border-t border-grey-100 px-4 py-3">
      <MonitorSmartphone className={cn("h-[18px] w-[18px] shrink-0", on ? "text-primary" : "text-grey-500")} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id="computer-alerts-label" className="text-[13px] font-body font-medium text-grey-900">
          Alerts on this computer
        </span>
        <span id="computer-alerts-hint" role="status" className={cn("text-xs font-body leading-snug", state === "failed" || state === "blocked" ? "text-error" : "text-grey-500")}>
          {hint(state)}
        </span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="computer-alerts-label"
        aria-describedby="computer-alerts-hint"
        disabled={state === "working" || state === "blocked"}
        onClick={() => void (on ? computerAlerts.turnOff() : computerAlerts.turnOn())}
        className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50", on ? "bg-primary" : "bg-grey-200")}
      >
        <span className={cn("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform", on && "translate-x-4")} />
      </button>
    </div>
  );
}
