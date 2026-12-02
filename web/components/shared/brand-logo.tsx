// The Modusys logo, drawn from the brand kit (docs/brand/kit; paths generated into brand-paths.ts).
// Everything takes the text colour (`currentColor`): text-primary on light, text-white on blue.
// The overlap and the handle are cut out, so the logo works on any background.
import {
  LOCKUP_H_VIEWBOX,
  LOCKUP_H_WORDMARK_PATH,
  LOCKUP_V_SYMBOL_X,
  LOCKUP_V_VIEWBOX,
  LOCKUP_V_WORDMARK_PATH,
  SYMBOL_PATH,
  SYMBOL_VIEWBOX,
} from "@/components/shared/brand-paths";
import { cn } from "@/lib/utils";

/** The two-module symbol on its own. Size it by height, e.g. className="h-8". */
export function BrandSymbol({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox={SYMBOL_VIEWBOX}
      className={cn("w-auto shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={SYMBOL_PATH} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/**
 * Symbol and "Modusys" together, laid out exactly as in the brand kit. Size it by height, e.g. className="h-8"
 * (horizontal) or "h-20" (stacked).
 */
export function BrandLogo({
  layout = "horizontal",
  className,
}: {
  layout?: "horizontal" | "stacked";
  className?: string;
}) {
  const stacked = layout === "stacked";
  return (
    <svg
      viewBox={stacked ? LOCKUP_V_VIEWBOX : LOCKUP_H_VIEWBOX}
      className={cn("w-auto shrink-0", className)}
      role="img"
      aria-label="Modusys"
    >
      <path
        d={SYMBOL_PATH}
        transform={stacked ? `translate(${LOCKUP_V_SYMBOL_X} 0)` : undefined}
        fill="currentColor"
        fillRule="evenodd"
      />
      <path d={stacked ? LOCKUP_V_WORDMARK_PATH : LOCKUP_H_WORDMARK_PATH} fill="currentColor" />
    </svg>
  );
}
