import type { ReactNode } from "react";

export function AccountCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-grey-100 bg-card p-4">
      <h2 className="font-heading text-base font-semibold text-grey-900">{title}</h2>
      {children}
    </section>
  );
}

export function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs font-body text-grey-500">{label}</dt>
      <dd className="break-words text-sm font-body font-medium text-grey-900">{value || "Not added"}</dd>
    </div>
  );
}

export function SettingRow({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="shrink-0 text-grey-500" aria-hidden>{icon}</span>
      <div className="flex min-w-40 flex-1 flex-col gap-0.5">
        <span className="text-sm font-body font-medium text-grey-900">{title}</span>
        <span className="text-xs font-body text-grey-500">{hint}</span>
      </div>
      {children}
    </div>
  );
}
