"use client";

import { Phone, Mail, Pencil, Trash2, X, ChevronDown } from "lucide-react";
import { SheetClose } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/shared/glass-dropdown";
import {
  stageColorTokens,
  type PipelineStage,
  type PipelineStageKey,
} from "@shared/constants/pipelineStages";
import { useEffectivePipelineStages } from "@/lib/store/custom-pipeline-stages-store";
import { customersStore } from "@/lib/store/customers-store";
import { customerMessagesStore } from "@/lib/store/customer-messages-store";
import { useChatPresence } from "@/lib/store/chat-presence-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { toastStore } from "@/lib/store/toast-store";
import type { Customer } from "@shared/mock/pipeline";
import { customerWhatsAppLink } from "@shared/constants/websiteInquiries";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";

export function PanelHeader({
  customer,
  displayName,
  stage,
  onNameClick,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  customer: Customer;
  displayName?: string;
  stage: PipelineStage;
  onNameClick: () => void;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = stageColorTokens[stage.color];
  const whatsapp = customer.mobile ? customerWhatsAppLink(customer.mobile, customer.name) : null;
  const phoneDigits = (customer.mobile ?? "").replace(/[^\d+]/g, "");
  const phoneHref = phoneDigits.replace(/\D/g, "").length >= 8 ? `tel:${phoneDigits}` : null;
  const effectiveStages = useEffectivePipelineStages();
  const presence = useChatPresence(customer.id);
  const orgUsers = useOrgUsers();
  const onlineNames = presence
    .filter((p) => p.online)
    .map((p) => orgUsers.find((u) => u.id === p.userId)?.name)
    .filter((n): n is string => !!n);

  const changeStage = async (next: PipelineStageKey) => {
    if (next === stage.key) return;
    try {
      await customersStore.updateStage(customer.id, next);
      const nextLabel = effectiveStages.find((s) => s.key === next)?.label ?? next;
      customerMessagesStore.addSystemEvent(customer.id, `Stage changed to ${nextLabel}`);
      toastStore.show(`Moved to ${nextLabel}`, "success");
    } catch {
      toastStore.show("Could not change stage", "error");
    }
  };

  return (
    <div className="flex flex-col gap-3 border-b border-grey-100 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onNameClick}
            className="text-left font-heading text-lg font-bold text-grey-900 hover:text-primary"
          >
            {displayName ?? customer.name}
          </button>
          {onlineNames.length > 0 && (
            <span className="flex items-center gap-1.5 text-[11px] font-body text-grey-400">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              {onlineNames.join(", ")} viewing now
            </span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Change stage"
              // The stage colours as variables with !important, so the glass engine (which clears a host's background) keeps them.
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-(--chip-bg)! px-2.5 py-1 text-xs font-body font-semibold text-(--chip-fg) hover:opacity-90"
              style={{ "--chip-bg": colors.light, "--chip-fg": colors.solid } as React.CSSProperties}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colors.solid }} />
              {stage.label}
              <ChevronDown className="h-3 w-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-52">
              {effectiveStages.map((s) => {
                const dot = stageColorTokens[s.color].solid;
                const active = s.key === stage.key;
                return (
                  <DropdownMenuItem
                    key={s.key}
                    onClick={() => changeStage(s.key)}
                    className="flex items-center gap-2 px-2.5 py-2 text-sm"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dot }} />
                    <span className={active ? "font-semibold text-grey-900" : "text-grey-700"}>
                      {s.label}
                    </span>
                    {active && <span className="ml-auto text-xs text-grey-400">Current</span>}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-1">
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp customer"
              title="WhatsApp customer"
              className="rounded-md p-1.5 text-success transition-colors hover:bg-success-transparent"
            >
              <WhatsAppIcon className="h-4 w-4" />
            </a>
          )}
          {phoneHref ? (
            <a href={phoneHref} aria-label="Call customer" title="Call customer" className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-primary">
              <Phone className="h-4 w-4" />
            </a>
          ) : (
            <button type="button" aria-label="Call customer" disabled className="rounded-md p-1.5 text-grey-200">
              <Phone className="h-4 w-4" />
            </button>
          )}
          {customer.email ? (
            <a href={`mailto:${customer.email}`} aria-label="Email customer" title="Email customer" className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-primary">
              <Mail className="h-4 w-4" />
            </a>
          ) : (
            <button type="button" aria-label="Email customer" disabled className="rounded-md p-1.5 text-grey-200">
              <Mail className="h-4 w-4" />
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              aria-label="Edit customer"
              onClick={onEdit}
              className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-primary"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              aria-label="Delete customer"
              onClick={onDelete}
              className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-error"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <SheetClose
            aria-label="Close panel"
            className="rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600 hover:text-grey-700"
          >
            <X className="h-4 w-4" />
          </SheetClose>
        </div>
      </div>

      {customer.finalOfferLakh !== null && (
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-body text-grey-400">Final Offer</span>
          <span className="font-number text-2xl font-bold text-grey-900">
            ₹{customer.finalOfferLakh.toFixed(1)}L
          </span>
        </div>
      )}
    </div>
  );
}
