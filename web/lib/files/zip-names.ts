export const ZIP_MAX_BYTES = 1024 * 1024 * 1024;

const clean = (name: string) =>
  name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.]+|[\s.]+$/g, "");

export function zipFileName(owner: string): string {
  return `${clean(owner).slice(0, 80).trim() || "Modusys"} files.zip`;
}

export function uniqueFileNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((raw) => {
    const name = clean(raw) || "file";
    const dot = name.lastIndexOf(".");
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : "";
    let next = name;
    for (let n = 2; used.has(next.toLowerCase()); n++) next = `${stem} (${n})${ext}`;
    used.add(next.toLowerCase());
    return next;
  });
}

export const downloadUrl = (url: string) => `${url}${url.includes("?") ? "&" : "?"}download=1`;

export type DownloadPart = { received: number; total: number };

export function downloadPercent(parts: DownloadPart[], bySize: boolean): number {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const share = bySize
    ? sum(parts.map((p) => p.received)) / (sum(parts.map((p) => p.total)) || 1)
    : sum(parts.map((p) => (p.total > 0 ? Math.min(1, p.received / p.total) : 0))) / (parts.length || 1);
  return Math.min(99, share * 100);
}
