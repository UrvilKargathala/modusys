// A flow from one source node on the left to several targets on the right: curved bands, thicker for a
// bigger share, with a moving dotted line on each. Built for a dark card (white text).
export type FlowTarget = { label: string; value: number; sub?: string; color: string };

export function FlowChart({ source, sourceSub, targets }: { source: string; sourceSub?: string; targets: FlowTarget[] }) {
  const total = Math.max(1, targets.reduce((s, t) => s + t.value, 0));
  const rowH = 46;
  const h = Math.max(150, targets.length * rowH);
  const srcY = h / 2;
  const x0 = 128; // right edge of the source node
  const x1 = 250; // left edge of the targets
  return (
    <div className="relative w-full" style={{ height: h }}>
      <svg viewBox={`0 0 ${x1 + 2} ${h}`} preserveAspectRatio="none" className="absolute inset-y-0 left-0 h-full" style={{ width: `${((x1 + 2) / 420) * 100}%` }} aria-hidden>
        {targets.map((t, i) => {
          const y = i * rowH + rowH / 2;
          const w = 2 + (t.value / total) * 22;
          const d = `M ${x0} ${srcY} C ${(x0 + x1) / 2} ${srcY}, ${(x0 + x1) / 2} ${y}, ${x1} ${y}`;
          return (
            <g key={t.label}>
              <path d={d} fill="none" stroke={t.color} strokeOpacity={0.35} strokeWidth={w} strokeLinecap="round" />
              <path d={d} fill="none" stroke="white" strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray="2 6" className="flow-dash" />
            </g>
          );
        })}
      </svg>
      <div className="absolute left-0 flex w-[30%] -translate-y-1/2 flex-col rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/15" style={{ top: srcY }}>
        <span className="text-sm font-heading font-semibold text-white">{source}</span>
        {sourceSub && <span className="font-number text-[11px] text-white/60">{sourceSub}</span>}
      </div>
      <div className="absolute inset-y-0 right-0 flex w-[40%] flex-col">
        {targets.map((t, i) => (
          <div key={t.label} className="rise-in flex items-center" style={{ height: rowH, animationDelay: `${i * 70}ms` }}>
            <div className="flex w-full items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/10">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.color }} />
              <span className="min-w-0 flex-1 truncate text-xs font-body font-medium text-white">{t.label}</span>
              <span className="shrink-0 font-number text-[11px] text-white/60">{t.sub ?? Math.round((t.value / total) * 100) + "%"}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
