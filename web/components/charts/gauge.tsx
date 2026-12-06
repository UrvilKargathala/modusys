// A half-circle gauge made of short ticks: filled ticks up to the value (brand blue), the rest soft grey.
// The filled part sweeps in when it first shows.
export function Gauge({ pct, label, sub }: { pct: number; label: string; sub?: string }) {
  const p = Math.min(Math.max(pct, 0), 100) / 100;
  const r = 80;
  const len = Math.PI * r; // length of the half circle
  const arc = `M ${100 - r} 100 A ${r} ${r} 0 0 1 ${100 + r} 100`;
  return (
    <div className="relative mx-auto w-full max-w-[240px]">
      <svg viewBox="0 0 200 112" className="w-full" aria-hidden>
        <defs>
          <mask id="gauge-fill">
            <path d={arc} fill="none" stroke="white" strokeWidth={30} strokeDasharray={`${len * p} ${len}`} className="gauge-sweep" style={{ ["--gauge-len" as string]: `${len * p}` }} />
          </mask>
          <linearGradient id="gauge-grad" x1="0" x2="1">
            <stop offset="0" stopColor="#ADDEF5" />
            <stop offset="1" stopColor="#288AB8" />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" stroke="var(--color-grey-100)" strokeWidth={22} strokeDasharray="3 4" />
        <path d={arc} fill="none" stroke="url(#gauge-grad)" strokeWidth={22} strokeDasharray="3 4" mask="url(#gauge-fill)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className="font-number text-3xl font-semibold leading-none text-grey-900">{label}</span>
        {sub && <span className="mt-1 text-xs font-body text-grey-500">{sub}</span>}
      </div>
    </div>
  );
}
