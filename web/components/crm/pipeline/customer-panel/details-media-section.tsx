"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { DetailsSection } from "@/components/crm/pipeline/customer-panel/details-section";
import { DriveFolderLinks } from "@/components/crm/pipeline/customer-panel/drive-folder-links";
import { MediaGallery } from "@/components/crm/pipeline/customer-panel/media-gallery";
import { useCustomerMedia } from "@/lib/store/customer-media-store";
import type { CustomerPanelTab } from "@/lib/store/customer-panel-store";
import type { Customer } from "@shared/models/customer";
import { cn } from "@/lib/utils";

export function DetailsMediaSection({
  customer,
  expanded,
  onExpandedChange,
  initialTab = "details",
  fill = false,
}: {
  customer: Customer;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  initialTab?: CustomerPanelTab;
  fill?: boolean;
}) {
  const [tab, setTab] = useState<CustomerPanelTab>(initialTab);
  const fileCount = useCustomerMedia(customer.id).length;

  return (
    <div
      className={cn(
        "shrink-0 border-b border-grey-100",
        expanded && "overflow-y-auto overscroll-contain",
        fill ? "flex-1" : "max-h-[45vh]"
      )}
    >
      <div className={cn("sticky top-0 z-10 flex items-center justify-between bg-card px-5 pt-3", expanded && "border-b border-grey-100")}>
        <div className="flex gap-4">
          {(["details", "media"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-expanded={expanded && tab === t}
              onClick={() => {
                setTab(t);
                onExpandedChange(true);
              }}
              className={cn(
                "border-b-2 pb-2 text-sm font-body font-medium capitalize transition-colors",
                expanded && tab === t ? "border-primary text-primary" : "border-transparent text-grey-400 hover:text-grey-700"
              )}
            >
              {t}
              {t === "media" && fileCount > 0 && <span className="font-number"> ({fileCount})</span>}
            </button>
          ))}
        </div>
        {!fill && (
          <button
            type="button"
            onClick={() => onExpandedChange(!expanded)}
            aria-label={expanded ? "Collapse details" : "Expand details"}
            className="mb-2 rounded p-1 text-grey-400 hover:bg-light-600"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
          </button>
        )}
      </div>

      {expanded && <DriveFolderLinks customer={customer} />}
      {expanded && (tab === "details" ? <DetailsSection customer={customer} /> : <MediaGallery customerId={customer.id} customerName={customer.name} />)}
    </div>
  );
}
