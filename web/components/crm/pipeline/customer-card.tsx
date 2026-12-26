"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useDraggable } from "@dnd-kit/core";
import { GripVertical, MapPin, Check } from "lucide-react";
import { BOARD_CARD_TOUCH } from "@/components/shared/use-board-sensors";
import { cn } from "@/lib/utils";
import { stageColorTokens, type PipelineStageColor } from "@shared/constants/pipelineStages";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { stageCompletionStore, useIsStageDone } from "@/lib/store/stage-completion-store";
import { toastStore } from "@/lib/store/toast-store";
import type { Customer } from "@shared/models/customer";

function withNumberFont(text: string) {
  return text.split(/(\d[\d,./\-:]*)/g).map((chunk, i) =>
    /\d/.test(chunk) ? <span key={i} className="font-number">{chunk}</span> : chunk
  );
}

export function CustomerCard({
  customer,
  stageColor,
  muted,
  overlay,
  fixed,
  action,
}: {
  customer: Customer;
  stageColor: PipelineStageColor;
  muted?: boolean;
  overlay?: boolean;
  fixed?: boolean;
  action?: ReactNode;
}) {
  const still = overlay || fixed;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: customer.id,
    disabled: still,
  });
  const colors = stageColorTokens[stageColor];
  const done = useIsStageDone(customer.id, customer.stage);

  return (
    <div
      ref={still ? undefined : setNodeRef}
      {...(still ? {} : attributes)}
      {...(still ? {} : listeners)}
      {...(fixed && {
        role: "button",
        tabIndex: 0,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === "Enter" && e.target === e.currentTarget) customerPanelStore.open(customer.id);
        },
      })}
      onClick={() => !overlay && customerPanelStore.open(customer.id)}
      style={{
        backgroundColor: muted ? undefined : colors.light,
        transform: !overlay && transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
      }}
      className={cn(
        "group relative flex flex-col gap-1.5 rounded-lg border border-grey-100 bg-card py-2.5 pl-3 pr-2 text-left shadow-sm transition-shadow [&_.font-number]:font-normal",
        fixed ? "cursor-pointer" : cn("cursor-grab active:cursor-grabbing", BOARD_CARD_TOUCH),
        isDragging && !overlay && "z-10 opacity-60 shadow-lg",
        overlay && "w-72 rotate-2 cursor-grabbing shadow-xl",
        muted && "opacity-60"
      )}
    >
      <span
        className="absolute inset-y-0 left-0 w-1 rounded-l-lg"
        style={{ backgroundColor: colors.solid }}
      />

      <div className="flex items-start gap-2">
        <span
          className={cn(
            "flex-1 text-sm font-body font-medium",
            muted && "text-grey-400"
          )}
          style={{ color: muted ? undefined : colors.solid }}
        >
          {withNumberFont(customer.name)}
        </span>
        {!fixed && <GripVertical
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 text-grey-300 opacity-0 transition-opacity group-hover:opacity-100"
        />}
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? "Mark stage pending" : "Mark stage complete"}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            stageCompletionStore.toggle(customer.id, customer.stage);
            toastStore.show(done ? "Marked pending" : "Marked complete", "success");
          }}
          className={cn(
            "mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border transition-colors",
            done ? "border-emerald-600 bg-emerald-600 text-white" : "border-grey-300 bg-card hover:border-primary"
          )}
        >
          {done && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
        </button>
      </div>

      <span className="flex items-center gap-1 text-xs font-body text-grey-400">
        <MapPin className="h-3 w-3 shrink-0" />
        <span>{withNumberFont(customer.address)}</span>
      </span>

      {customer.finalOfferLakh !== null && (
        <span className="text-xs font-body font-medium text-grey-700">
          Final Offer: <span className="font-number">₹{customer.finalOfferLakh.toFixed(1)}L</span>
        </span>
      )}
      {action}
    </div>
  );
}
