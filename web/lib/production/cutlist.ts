export type SideKey = "top" | "bottom" | "lh" | "rh";
export type PartSides = Record<SideKey, { on: boolean; code: string }>;
export type Part = { id: string; label: string; name?: string; info?: string; w: number; h: number; fw?: number; fh?: number; grain?: "h" | "v"; extra?: Record<string, string>; sides: PartSides };
export type Placed = { part: Part; x: number; y: number; w: number; h: number; rot: boolean };
export type Rect = { x: number; y: number; w: number; h: number };
export type Cut = { dir: "x" | "y"; at: number; len: number; w: number; h: number; label?: string };
export type Sheet = { placed: Placed[]; cuts: Cut[]; offcuts: Rect[] };

export function packSheets(parts: Part[], sheetL: number, sheetW: number, kerf: number, rotate: boolean) {
  const sheets: (Sheet & { free: Rect[] })[] = [];
  const unfit: Part[] = [];
  const order = [...parts].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  for (const part of order) {
    let done = false;
    for (const s of [...sheets, undefined]) {
      let sheet = s;
      let best: { i: number; rot: boolean; score: number } | null = null;
      const free = sheet ? sheet.free : [{ x: 0, y: 0, w: sheetL, h: sheetW }];
      for (let i = 0; i < free.length; i++) {
        for (const rot of part.grain ? [part.grain === "v"] : rotate ? [false, true] : [false]) {
          const pw = rot ? part.h : part.w;
          const ph = rot ? part.w : part.h;
          if (pw > free[i].w || ph > free[i].h) continue;
          const score = Math.min(free[i].w - pw, free[i].h - ph);
          if (!best || score < best.score) best = { i, rot, score };
        }
      }
      if (!best) continue;
      if (!sheet) { sheet = { placed: [], cuts: [], offcuts: [], free }; sheets.push(sheet); }
      const { i, rot } = best;
      const f = sheet.free[i];
      const pw = rot ? part.h : part.w;
      const ph = rot ? part.w : part.h;
      sheet.placed.push({ part, x: f.x, y: f.y, w: pw, h: ph, rot });
      const right: Rect = { x: f.x + pw + kerf, y: f.y, w: f.w - pw - kerf, h: f.h };
      const below: Rect = { x: f.x, y: f.y + ph + kerf, w: f.w, h: f.h - ph - kerf };
      const hasRight = f.w > pw;
      const hasBelow = f.h > ph;
      const label = [part.label, part.name].filter(Boolean).join(" ");
      if (f.w - pw < f.h - ph) {
        right.h = ph;
        if (hasBelow) sheet.cuts.push({ dir: "y", at: f.y + ph, len: f.w, w: f.w, h: f.h, ...(hasRight ? {} : { label }) });
        if (hasRight) sheet.cuts.push({ dir: "x", at: f.x + pw, len: ph, w: f.w, h: ph, label });
      } else {
        below.w = pw;
        if (hasRight) sheet.cuts.push({ dir: "x", at: f.x + pw, len: f.h, w: f.w, h: f.h, ...(hasBelow ? {} : { label }) });
        if (hasBelow) sheet.cuts.push({ dir: "y", at: f.y + ph, len: pw, w: pw, h: f.h, label });
      }
      sheet.free.splice(i, 1, ...[right, below].filter((r) => r.w > 0 && r.h > 0));
      done = true;
      break;
    }
    if (!done) unfit.push(part);
  }
  return { sheets: sheets.map(({ placed, cuts, free }) => ({ placed, cuts, offcuts: free })) as Sheet[], unfit };
}

export function placedEdges(p: Placed) {
  const s = p.part.sides;
  return p.rot ? { top: s.lh, right: s.top, bottom: s.rh, left: s.bottom } : { top: s.top, right: s.rh, bottom: s.bottom, left: s.lh };
}
