"use client";

import { useRouter } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import { useTeamUnread } from "@/lib/chat/team-chat";
import { TEAM_CHAT_PAGE, teamChatPopup, useTeamChatPopupOpen } from "@/lib/store/team-chat-popup-store";
import { unsaved } from "@/lib/unsaved/unsaved-store";
import { cn } from "@/lib/utils";

export function TeamChatButton({ inSidebar = false }: { inSidebar?: boolean }) {
  const router = useRouter();
  const unread = useTeamUnread();
  const open = useTeamChatPopupOpen();

  return (
    <button
      type="button"
      title="Team Chat"
      aria-label={unread > 0 ? `Team Chat, ${unread} new` : "Team Chat"}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={(e) => {
        if (open) teamChatPopup.close();
        else if (teamChatPopup.canOpen()) teamChatPopup.open(e.currentTarget);
        else void unsaved.leave(() => router.push(TEAM_CHAT_PAGE));
      }}
      className={cn(
        "relative flex items-center justify-center transition-colors",
        inSidebar ? "h-10 w-10 rounded-xl hover:bg-light-600 hover:text-grey-900" : "h-9 w-9 rounded-full text-primary hover:bg-primary-100",
        inSidebar && (unread > 0 || open ? "text-primary" : "text-grey-600")
      )}
    >
      <MessagesSquare className="h-4 w-4" />
      {unread > 0 && (
        <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-number font-medium text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}
