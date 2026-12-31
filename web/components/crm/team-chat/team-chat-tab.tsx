"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Conversation } from "@/components/crm/team-chat/conversation";
import { CustomerList } from "@/components/crm/team-chat/customer-list";
import { useCurrentUser } from "@/lib/auth/session";
import { useLocalStorage } from "@/lib/hooks/use-local-storage";
import { useVisibleArea } from "@/lib/hooks/use-visible-area";
import { teamChatPopup, teamDrafts } from "@/lib/store/team-chat-popup-store";
import { cn } from "@/lib/utils";

const ALL_TEAM = "all";
const DETAILS_FIT_FROM = 1080;

export function TeamChatTab() {
  const drafts = teamDrafts(useCurrentUser().id);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const cameFromList = useRef(false);
  const frame = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);
  const [detailsOpen, setDetailsOpen] = useLocalStorage("team-chat-details", true);
  const chat = searchParams.get("chat");
  const customerId = chat && chat !== ALL_TEAM ? chat : "";
  const startPending = searchParams.get("view") === "pending";
  const area = useVisibleArea(!!chat);

  useEffect(() => teamChatPopup.chatPageShown(), []);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => setFits(entry.contentRect.width >= DETAILS_FIT_FROM));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!startPending) return;
    const params = new URLSearchParams(window.location.search);
    params.delete("view");
    window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
  }, [startPending]);

  const address = (next: string | null) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set("chat", next);
    else params.delete("chat");
    return `${pathname}?${params}`;
  };

  const open = (id: string) => {
    const next = id || ALL_TEAM;
    if (next === chat) return;
    if (chat) return window.history.replaceState(null, "", address(next));
    cameFromList.current = true;
    window.history.pushState(null, "", address(next));
  };

  const back = () => {
    if (cameFromList.current) window.history.back();
    else window.history.replaceState(null, "", address(null));
    cameFromList.current = false;
  };

  return (
    <div
      ref={frame}
      style={area}
      className={cn(
        "flex h-[calc(100dvh-23.5rem)] min-h-[24rem] overflow-hidden rounded-xl border border-grey-100 bg-card shadow-sm md:h-[calc(100dvh-20.5rem)] lg:h-[calc(100dvh-12.5rem)]",
        chat && "max-md:fixed max-md:inset-x-0 max-md:top-(--area-top,0px) max-md:z-40 max-md:h-(--area-height,100dvh) max-md:min-h-0 max-md:rounded-none max-md:border-0"
      )}
    >
      <aside className={cn("w-full shrink-0 border-grey-100 md:block md:w-60 md:border-r xl:w-72 2xl:w-80", chat && "hidden")}>
        <CustomerList selected={customerId} onSelect={open} />
      </aside>
      <div className={cn("min-w-0 flex-1 md:block", !chat && "hidden")}>
        <Conversation key={customerId} customerId={customerId} startPending={startPending} drafts={drafts} opened={!!chat} onBack={back} onOpenCustomer={open} details={{ fits, open: detailsOpen, onToggle: () => setDetailsOpen(!detailsOpen) }} />
      </div>
    </div>
  );
}
