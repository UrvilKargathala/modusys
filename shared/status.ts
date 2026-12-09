export type StatusKey =
  | "draft"
  | "approved"
  | "in-procurement"
  | "in-production"
  | "manufacturing"
  | "dispatched"
  | "installation"
  | "completed"
  | "cancelled";

export const statusConfig: Record<
  StatusKey,
  { label: string; color: string; bg: string }
> = {
  draft: { label: "Draft", color: "text-grey-600", bg: "bg-grey-transparent" },
  approved: {
    label: "Confirmed",
    color: "text-success",
    bg: "bg-success-transparent",
  },
  "in-procurement": {
    label: "Requirement Order",
    color: "text-indigo",
    bg: "bg-indigo-transparent",
  },
  "in-production": {
    label: "In Purchase",
    color: "text-warning-900",
    bg: "bg-warning-transparent",
  },
  manufacturing: {
    label: "In Production",
    color: "text-orange",
    bg: "bg-orange-transparent",
  },
  dispatched: {
    label: "Dispatched",
    color: "text-cyan",
    bg: "bg-cyan-transparent",
  },
  installation: {
    label: "Installation",
    color: "text-cyan",
    bg: "bg-cyan-transparent",
  },
  completed: {
    label: "Completed",
    color: "text-teal-900",
    bg: "bg-teal-transparent",
  },
  cancelled: {
    label: "Cancelled",
    color: "text-error",
    bg: "bg-error-transparent",
  },
};

export const statusPickerClass: Record<StatusKey, string> = {
  draft: "bg-grey-200 text-black",
  approved: "bg-success-400 text-black",
  "in-procurement": "bg-indigo-300 text-black",
  "in-production": "bg-warning-400 text-black",
  manufacturing: "bg-orange-300 text-black",
  dispatched: "bg-cyan-300 text-black",
  installation: "bg-cyan-300 text-black",
  completed: "bg-teal-300 text-black",
  cancelled: "bg-error-300 text-black",
};

export const statusFlow = (ownFactory = true): StatusKey[] => ["draft", "approved", "in-procurement", "in-production", ...(ownFactory ? (["manufacturing"] as const) : []), "dispatched", "completed"];
export function nextStatuses(current: StatusKey, ownFactory = true): StatusKey[] {
  const flow = statusFlow(ownFactory);
  if (current === "cancelled") return flow;
  const i = flow.indexOf(current);
  if (i < 0) return [...flow, "cancelled"];
  return [...flow.slice(0, i + 2).filter((s) => s !== current), "cancelled"];
}
export function jobMoveFor(o: { ownFactory: boolean; isPi: boolean; created: boolean; dispatched: boolean; current: string }): StatusKey | null {
  const target: StatusKey | null =
    o.created && !o.isPi ? "in-production"
    : o.ownFactory && o.isPi && o.created ? "manufacturing"
    : o.dispatched && (o.ownFactory ? o.isPi : !o.isPi) ? "dispatched"
    : null;
  if (!target || o.current === "cancelled") return null;
  const flow = statusFlow(o.ownFactory);
  return flow.indexOf(o.current as StatusKey) >= flow.indexOf(target) ? null : target;
}
export const pickableStatuses = (current?: StatusKey, ownFactory = true): StatusKey[] => {
  const flow = statusFlow(ownFactory);
  return [...flow, ...(current && !flow.includes(current) && current !== "cancelled" ? [current] : []), "cancelled"];
};

export const statusChartColor: Record<StatusKey, string> = {
  draft: "var(--color-grey-300)",
  approved: "var(--color-success)",
  "in-procurement": "var(--color-indigo)",
  "in-production": "var(--color-warning)",
  manufacturing: "var(--color-orange)",
  dispatched: "var(--color-cyan)",
  installation: "var(--color-cyan-300)",
  cancelled: "var(--color-error)",
  completed: "var(--color-teal-900)",
};

export type StatusNote = { date: string; remark: string };
export const remarkWithStatusNote = (remark: string | undefined, status: StatusKey, note: StatusNote) => {
  const [y, m, d] = note.date.split("-");
  const line = `${statusConfig[status].label} on ${d}/${m}/${y}${note.remark ? `: ${note.remark}` : ""}`;
  return [line, remark ?? ""].filter(Boolean).join("\n");
};

const OLD_LABELS: Partial<Record<StatusKey, string[]>> = { approved: ["Approved"], "in-procurement": ["In Procurement"] };
export function statusRemarkOf(remark: string | undefined, status: StatusKey): string {
  const label = statusConfig[status]?.label;
  if (!label || !remark) return "";
  const labels = [label, ...(OLD_LABELS[status] ?? [])];
  const line = remark.split("\n").find((l) => labels.some((x) => l.startsWith(`${x} on `)));
  if (!line) return "";
  const m = /^.+? on (\d{2}\/\d{2}\/\d{4})(?:: (.*))?$/.exec(line);
  return m ? [m[1], m[2]].filter(Boolean).join(" · ") : "";
}
