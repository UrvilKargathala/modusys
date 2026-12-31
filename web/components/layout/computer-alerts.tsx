"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { computerAlerts } from "@/lib/alerts/computer-alerts";
import { useCurrentUser } from "@/lib/auth/session";
import { taskPanelStore } from "@/lib/store/task-panel-store";
import { TEAM_CHAT_PAGE, teamChatPopup } from "@/lib/store/team-chat-popup-store";
import { unsaved } from "@/lib/unsaved/unsaved-store";
import { linkWithoutTask, taskInLink } from "@shared/notification-link";

export function ComputerAlerts() {
  const router = useRouter();
  const userId = useCurrentUser().id;

  useEffect(() => {
    if (userId) void computerAlerts.start(userId);
  }, [userId]);

  useEffect(() => {
    const here = window.location.pathname + window.location.search;
    const task = window.location.pathname === "/crm" ? taskInLink(here) : null;
    if (!task) return;
    window.history.replaceState(null, "", linkWithoutTask(here));
    taskPanelStore.open(task);
  }, []);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== "open-alert" || typeof e.data.url !== "string") return;
      e.ports[0]?.postMessage("ok");
      const url: string = e.data.url;
      const task = taskInLink(url);
      if (task) taskPanelStore.open(task);
      else if (url === TEAM_CHAT_PAGE && teamChatPopup.canOpen()) teamChatPopup.open(null);
      else void unsaved.leave(() => router.push(url));
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, [router]);

  return null;
}
