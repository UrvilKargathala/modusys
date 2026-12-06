"use client";

import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import type { TrendGranularity } from "@shared/types";

const options: { label: string; value: TrendGranularity }[] = [
  { label: "Day", value: "day" },
  { label: "Month", value: "month" },
  { label: "Year", value: "year" },
];

// Liquid Glass pilot: the selection slides as a glass lens.
export function GranularityToggle({
  value,
  onChange,
}: {
  value: TrendGranularity;
  onChange: (value: TrendGranularity) => void;
}) {
  return (
    <GlassTabs
      aria-label="Trend period"
      size="sm"
      value={value}
      onValueChange={onChange}
      options={options}
      className="font-body"
      highlightClassName="bg-white text-primary"
    />
  );
}
