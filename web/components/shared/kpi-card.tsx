import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { CountUp } from "@/components/shared/count-up";

type KpiCardProps = {
  label: string;
  value: string;
  icon?: LucideIcon;
  trend?: { value: string; positive: boolean };
  className?: string;
  notTracked?: boolean;
  // A short card: icon beside the label and number, no extra height.
  compact?: boolean;
  // Liquid Glass: the card is drawn as glass (default). `glass={false}` keeps the plain white card.
  glass?: boolean;
  // Colour of the full card (not compact): "gradient" = brand blue gradient, "dark" = navy, "alert" = soft red for something that
  // needs attention. Left out: the glass / white card.
  tone?: "gradient" | "dark" | "alert";
  accent?: "primary" | "success" | "error" | "warning" | "secondary" | "info" | "orange" | "teal";
};

// Icon in a soft tint of the accent (top right), the number large, and the change as a green / red chip.
const accentStyles: Record<string, string> = {
  primary: "bg-primary-transparent text-primary",
  success: "bg-success-transparent text-success",
  error: "bg-error-transparent text-error",
  warning: "bg-warning-100 text-warning-900",
  secondary: "bg-secondary-transparent text-secondary",
  info: "bg-info-transparent text-info",
  orange: "bg-orange-transparent text-orange",
  teal: "bg-teal-transparent text-teal",
};

export function KpiCard({ label, value, icon: Icon, trend, className, notTracked, compact, glass = true, tone, accent = "primary" }: KpiCardProps) {
  if (compact) {
    const compactBody = (
        <>
          {Icon && (
            <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", accentStyles[accent] ?? accentStyles.primary)}>
              <Icon className="h-4 w-4" />
            </span>
          )}
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-xs font-body font-medium text-grey-600">{label}</span>
            <span className="truncate text-base font-number font-semibold text-grey-900">{notTracked ? "—" : value}</span>
          </div>
        </>
      );
    return glass ? (
      <GlassCard className={cn("flex items-center gap-3 rounded-xl px-3 py-2", className)}>{compactBody}</GlassCard>
    ) : (
      <div className={cn("flex items-center gap-3 rounded-xl border border-grey-100 bg-white px-3 py-2 shadow-sm", className)}>{compactBody}</div>
    );
  }
  const onColour = tone === "gradient" || tone === "dark";
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={cn("text-sm font-body font-medium", onColour ? "text-white/75" : "text-grey-600")}>{label}</span>
        {Icon && (
          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", onColour ? "bg-white/15 text-white" : accentStyles[accent] ?? accentStyles.primary)}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
      {notTracked ? (
        <span className="text-sm font-body italic text-grey-300">Not tracked yet</span>
      ) : (
        <div className="flex flex-wrap items-baseline gap-2">
          <span className={cn("text-[26px] font-number font-bold leading-none tracking-tight", onColour ? "text-white" : tone === "alert" ? "text-error" : "text-grey-900")}><CountUp value={value} /></span>
          {trend && (
            <span
              className={cn(
                "rounded-md px-1.5 py-0.5 text-[11px] font-number font-semibold",
                onColour ? "bg-white/15 text-white" : trend.positive ? "bg-success-transparent text-success" : "bg-error-transparent text-error"
              )}
            >
              {trend.positive ? "▲" : "▼"} {trend.value}
            </span>
          )}
        </div>
      )}
    </>
  );
  if (tone) {
    const look =
      tone === "gradient"
        ? "bg-[linear-gradient(135deg,#1f7aa6_0%,#288AB8_40%,#4fb6e3_100%)] text-white shadow-[0_12px_30px_-12px_rgb(40_138_184/0.7)]"
        : tone === "dark"
          ? "bg-[#182634] text-white shadow-[0_12px_30px_-14px_rgb(5_16_33/0.8)]"
          : "border border-error-200 bg-error-transparent";
    return <div className={cn("rise-in flex flex-col gap-3 rounded-xl p-5 transition-transform duration-200 hover:-translate-y-0.5", look, className)}>{body}</div>;
  }
  return glass ? (
    <GlassCard className={cn("flex flex-col gap-3 rounded-xl p-5", className)}>{body}</GlassCard>
  ) : (
    <div className={cn("flex flex-col gap-3 rounded-xl border border-grey-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md", className)}>{body}</div>
  );
}
