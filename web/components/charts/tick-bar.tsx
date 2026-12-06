import { cn } from "@/lib/utils";

// A row of thin ticks filled up to `pct` (over 100% fills all and turns orange), with an optional dark marker
// at `markPct` (e.g. where the month should be by today).
export function TickBar({ pct, markPct, ticks = 44 }: { pct: number; markPct?: number; ticks?: number }) {
  const filled = Math.round((Math.min(Math.max(pct, 0), 100) / 100) * ticks);
  const over = pct > 100;
  const mark = markPct === undefined ? -1 : Math.min(ticks - 1, Math.round((Math.min(Math.max(markPct, 0), 100) / 100) * ticks));
  return (
    <div className="flex h-9 items-end gap-[3px]" aria-hidden>
      {Array.from({ length: ticks }, (_, i) => (
        <span
          key={i}
          className={cn(
            "col-grow flex-1 rounded-full",
            i === mark ? "h-full bg-grey-900" : i < filled ? (over ? "h-7 bg-orange" : "h-7 bg-primary") : "h-7 bg-grey-100"
          )}
          style={{ animationDelay: `${i * 12}ms` }}
        />
      ))}
    </div>
  );
}
