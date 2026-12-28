export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB");

const daysAgo = (n: number) => day(new Date(Date.now() - n * 86_400_000).toISOString());

const SAME_GROUP_MS = 5 * 60_000;

type Sent = { by: string | null; at: string };

export const followsOn = (now: Sent, before: Sent) =>
  now.by === before.by && day(now.at) === day(before.at) && Date.parse(now.at) - Date.parse(before.at) < SAME_GROUP_MS;

export function dayLabel(iso: string) {
  if (day(iso) === daysAgo(0)) return "Today";
  return day(iso) === daysAgo(1) ? "Yesterday" : day(iso);
}

export const lastSeenLabel = (iso: string) =>
  day(iso) === daysAgo(0) ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : dayLabel(iso);
