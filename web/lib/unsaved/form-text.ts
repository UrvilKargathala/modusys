const blank = (v: unknown) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));

function plain(value: unknown): unknown {
  if (blank(value)) return undefined;
  if (typeof value === "number") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (typeof File !== "undefined" && value instanceof File) return `${value.name}:${value.size}:${value.lastModified}`;
  if (value instanceof Set) return [...value].map(plain);
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value === "object") {
    const from = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(from).sort().map((k) => [k, plain(from[k])]));
  }
  return value;
}

export const formText = (values: unknown) => JSON.stringify(plain(values)) ?? "";

export function leavesPage(href: string, current: string): boolean {
  const to = new URL(href, current);
  const from = new URL(current);
  if (to.origin !== from.origin || !to.protocol.startsWith("http")) return false;
  return to.pathname !== from.pathname || to.search !== from.search;
}
