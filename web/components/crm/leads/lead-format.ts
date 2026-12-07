// Small display helpers for the Leads tab (dates in IST, DD/MM/YYYY).
const IST = "Asia/Kolkata";

export function dmy(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: IST, day: "2-digit", month: "2-digit", year: "numeric" });
}
export function dmyTime(iso: string) {
  return `${dmy(iso)} ${new Date(iso).toLocaleTimeString("en-IN", { timeZone: IST, hour: "2-digit", minute: "2-digit" })}`;
}
/** yyyy-mm-ddThh:mm in IST, for <input type="datetime-local">. */
export function toIstInput(iso: string) {
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600_000);
  return d.toISOString().slice(0, 16);
}
/** Back from an IST datetime-local value to an ISO string. */
export function fromIstInput(v: string) {
  return new Date(`${v}:00+05:30`).toISOString();
}
/** At New for more than 24 hours. */
export function isStale(lead: { status: string; statusAt: string }) {
  return lead.status === "new" && Date.now() - new Date(lead.statusAt).getTime() > 24 * 3600_000;
}
