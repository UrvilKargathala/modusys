import { cutListEntries } from "@/lib/purchase-orders/purchase-order-export";
import type { PoGroup, PoMaterial, PurchaseOrder } from "@shared/purchase-order";

const KEYED = ["packing", "production", "manufacturing", "edgeBandSides", "edgeBandCodes", "edgeBandGrain", "cutListEdits"] as const;

function pieceKeys(po: PurchaseOrder): Map<string, string> {
  const seen = new Map<string, number>();
  const out = new Map<string, string>();
  for (const { l, cells } of cutListEntries(po, true)) {
    const base = `${cells[0]}|${cells[4]}|${cells[5]}x${cells[6]}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.set(l.id, n ? `${base}#${n}` : base);
  }
  return out;
}

function noteKeys(po: PurchaseOrder, group: PoGroup): Map<string, string> {
  const count = new Map<number, number>();
  const out = new Map<string, string>();
  for (const l of po.lines) {
    if (l.group !== group) continue;
    const n = count.get(l.srNo) ?? 0;
    count.set(l.srNo, n + 1);
    out.set(l.id, `${group}|${l.srNo}|${n}`);
  }
  return out;
}

function renamed(before: Map<string, string>, after: Map<string, string>): Map<string, string> {
  return new Map([...before].map(([id, key]) => [key, after.get(id) ?? key]));
}

function rekey<T>(record: Record<string, T>, rename: (key: string) => string | undefined): Record<string, T> {
  const known: [string, T][] = [];
  const rest: [string, T][] = [];
  for (const [k, v] of Object.entries(record)) {
    const next = rename(k);
    if (next === undefined) rest.push([k, v]);
    else known.push([next, v]);
  }
  return Object.fromEntries([...rest, ...known]);
}

export function reorderLines(po: PurchaseOrder, group: PoGroup, ids: string[]): Pick<PurchaseOrder, "lines" | "material"> {
  const byId = new Map(po.lines.map((l) => [l.id, l]));
  const wanted = ids.filter((id) => byId.get(id)?.group === group);
  const moving = new Set(wanted);
  let next = 0;
  const lines = po.lines.map((l) => (moving.has(l.id) ? byId.get(wanted[next++])! : l)).map((l, i) => ({ ...l, position: i }));
  const moved = { ...po, lines };

  const material: PoMaterial = { ...po.material };
  if (group === "other-panel") delete material.otherPanelSort;

  const pieces = renamed(pieceKeys(po), pieceKeys(moved));
  for (const field of KEYED) {
    const record = material[field] as Record<string, unknown> | undefined;
    if (record) Object.assign(material, { [field]: rekey(record, (k) => pieces.get(k)) });
  }
  if (material.dimNotes) {
    const notes = renamed(noteKeys(po, group), noteKeys(moved, group));
    material.dimNotes = rekey(material.dimNotes, (k) => {
      const at = k.lastIndexOf("|");
      const row = notes.get(k.slice(0, at));
      return row === undefined ? undefined : `${row}${k.slice(at)}`;
    });
  }
  return { lines, material };
}
