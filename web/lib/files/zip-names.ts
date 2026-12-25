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
