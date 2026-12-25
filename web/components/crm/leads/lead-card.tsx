"use client";

import { useDraggable } from "@dnd-kit/core";
import { Clock, MapPin, PhoneOff, Repeat, Ticket } from "lucide-react";
import { BOARD_CARD_TOUCH } from "@/components/shared/use-board-sensors";
import { cn } from "@/lib/utils";
import { stageColorTokens, type PipelineStageColor } from "@shared/constants/pipelineStages";
import { leadSourceLabel, leadWantLabel } from "@shared/constants/leads";
import { customerWhatsAppLink } from "@shared/constants/websiteInquiries";
import { leadPanelStore, type Lead } from "@/lib/store/leads-store";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { dmy, isStale } from "@/components/crm/leads/lead-format";

export function LeadCard({
  lead,
  color,
  ownerName,
  overlay,
}: {
  lead: Lead;
  color: PipelineStageColor;
  ownerName?: string;
  overlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lead.id, disabled: overlay });
  const colors = stageColorTokens[color];
  const wa = lead.phone ? customerWhatsAppLink(lead.phone, lead.name) : null;
  const stale = isStale(lead);

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      {...(overlay ? {} : attributes)}
      {...(overlay ? {} : listeners)}
      onClick={() => !overlay && leadPanelStore.open(lead.id)}
      style={{
        backgroundColor: colors.light,
        transform: !overlay && transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
      }}
      className={cn(
        "group relative flex cursor-grab flex-col gap-1.5 rounded-lg border border-grey-100 bg-card py-2.5 pl-3 pr-2 text-left shadow-sm transition-shadow active:cursor-grabbing [&_.font-number]:font-normal",
        BOARD_CARD_TOUCH,
        isDragging && !overlay && "z-10 opacity-60 shadow-lg",
        overlay && "w-72 rotate-2 cursor-grabbing shadow-xl",
        stale && "ring-1 ring-error/40",
      )}
    >
      <span className="absolute inset-y-0 left-0 w-1 rounded-l-lg" style={{ backgroundColor: colors.solid }} />

      <div className="flex items-start gap-2">
        <span className="flex-1 text-sm font-body font-medium" style={{ color: colors.solid }}>
          {lead.name || <span className="font-number">{lead.phone || lead.email || "Unknown"}</span>}
        </span>
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`WhatsApp ${lead.name || lead.phone}`}
            title="WhatsApp"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-success hover:bg-success-transparent"
          >
            <WhatsAppIcon className="h-4 w-4" />
          </a>
        )}
      </div>

      <span className="text-xs font-body text-grey-500">
        {leadSourceLabel(lead.source)}
        {lead.wants.length > 0 && <> · {lead.wants.map(leadWantLabel).join(", ")}</>}
      </span>

      {lead.area && (
        <span className="flex items-center gap-1 text-xs font-body text-grey-400">
          <MapPin className="h-3 w-3 shrink-0" />
          {lead.area}
        </span>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {lead.repeatCount > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-orange-transparent px-2 py-0.5 text-[11px] font-body font-medium text-orange" title="Contacted us again">
            <Repeat className="h-3 w-3" /> Returned
          </span>
        )}
        {!lead.phone && (
          <span className="flex items-center gap-1 rounded-full bg-error-transparent px-2 py-0.5 text-[11px] font-body font-medium text-error">
            <PhoneOff className="h-3 w-3" /> Phone missing
          </span>
        )}
        {stale && (
          <span className="flex items-center gap-1 rounded-full bg-error-transparent px-2 py-0.5 text-[11px] font-body font-medium text-error">
            <Clock className="h-3 w-3" /> New 24h+
          </span>
        )}
        {lead.customerId && (
          <span className="flex items-center gap-1 rounded-full bg-success-transparent px-2 py-0.5 text-[11px] font-body font-medium text-success">
            <Ticket className="h-3 w-3" /> In Tickets
          </span>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] font-body text-grey-400">
        <span className="font-number">{dmy(lead.receivedAt)}</span>
        <span className="truncate pl-2">{ownerName ?? "No owner"}</span>
      </div>
    </div>
  );
}
