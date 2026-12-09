import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = execSync("git rev-parse --show-toplevel").toString().trim();
const ts = createRequire(path.join(ROOT, "package.json"))("typescript");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const LIST = args.includes("--list");
const outIdx = args.indexOf("--out");
const OUT = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : path.join(os.tmpdir(), "delete-comment");
const scopes = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");

const EXCLUDE = [/^mobile\/android\//, /^mobile\/ios\//, /^docs\//, /^backend\/prisma\/migrations\//, /(^|\/)node_modules\//];
const KEEP = /^(\/\/|\/\*)\s*(eslint-|@ts-|prettier-ignore|#__PURE__|webpack)|^\/\/\/\s*<reference|^\/\*!/;
const LICENCE = /copyright|licen[cs]e|permission is hereby granted|spdx/i;

const inScope = (f) => !EXCLUDE.some((r) => r.test(f)) && (scopes.length === 0 || scopes.some((s) => f === s || f.startsWith(s.replace(/\/?$/, "/"))));
const tracked = (globs) => execSync(`git ls-files ${globs}`, { cwd: ROOT }).toString().split("\n").filter(Boolean).filter(inScope);

const kindOf = (f) => (/\.(tsx|jsx)$/.test(f) ? ts.ScriptKind.TSX : /\.(ts|mts|cts)$/.test(f) ? ts.ScriptKind.TS : ts.ScriptKind.JS);
const isJsDoc = (n) => n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode;
const keepText = (t) => KEEP.test(t.trim()) || LICENCE.test(t);

function leaves(sf, dropEmptyJsx) {
  const out = [];
  const visit = (n) => {
    if (isJsDoc(n)) return;
    if (dropEmptyJsx && n.kind === ts.SyntaxKind.JsxExpression && !n.expression && !keepText(n.getText(sf).slice(1, -1))) return;
    if (n.kind === ts.SyntaxKind.JsxText) {
      const t = n.text.replace(/\s+/g, " ").trim();
      if (t) out.push("JSXTEXT:" + t);
      return;
    }
    const kids = n.getChildren(sf);
    if (kids.length === 0) {
      if (n.kind !== ts.SyntaxKind.EndOfFileToken) out.push(n.kind + ":" + n.getText(sf));
      return;
    }
    kids.forEach(visit);
  };
  visit(sf);
  return out;
}

function collect(sf, text) {
  const ranges = new Map();
  const jsx = [];
  const add = (r) => {
    const t = text.slice(r.pos, r.end);
    if (!t.startsWith("//") && !t.startsWith("/*")) throw new Error("not a comment: " + t.slice(0, 40));
    ranges.set(r.pos, r);
  };
  const jsxText = [];
  const visit = (n) => {
    if (n.kind === ts.SyntaxKind.JsxText) {
      jsxText.push([n.pos, n.end]);
      return;
    }
    if (isJsDoc(n)) return;
    if (n.kind === ts.SyntaxKind.JsxExpression && !n.expression) {
      const inner = text.slice(n.getStart(sf) + 1, n.end - 1).trim();
      if (inner.startsWith("/*") || inner.startsWith("//")) {
        jsx.push({ pos: n.getStart(sf), end: n.end, t: inner });
        return;
      }
    }
    const inJsxChildren = n.parent && (n.parent.kind === ts.SyntaxKind.JsxElement || n.parent.kind === ts.SyntaxKind.JsxFragment);
    if (!inJsxChildren || n.kind === ts.SyntaxKind.JsxExpression) (ts.getLeadingCommentRanges(text, n.pos) || []).forEach(add);
    (ts.getTrailingCommentRanges(text, n.end) || []).forEach(add);
    n.getChildren(sf).forEach(visit);
  };
  visit(sf);
  const insideJsx = (p) => jsx.some((j) => p >= j.pos && p < j.end) || jsxText.some(([a, b]) => p >= a && p < b);
  const plain = [...ranges.values()].filter((r) => !insideJsx(r.pos)).map((r) => ({ pos: r.pos, end: r.end, t: text.slice(r.pos, r.end) }));
  return [...plain, ...jsx].sort((a, b) => a.pos - b.pos);
}

function removeSpans(text, spans) {
  spans = [...spans].sort((a, b) => a.pos - b.pos);
  let out = "";
  let cursor = 0;
  const marks = [];
  for (const sp of spans) {
    if (sp.pos < cursor) continue;
    let start = sp.pos;
    while (start > cursor && (text[start - 1] === " " || text[start - 1] === "\t")) start--;
    out += text.slice(cursor, start);
    marks.push(out.length);
    cursor = sp.end;
  }
  out += text.slice(cursor);
  const keep = [];
  let pos = 0;
  let mi = 0;
  for (const line of out.split("\n")) {
    const ls = pos;
    const le = pos + line.length;
    pos = le + 1;
    let touched = false;
    while (mi < marks.length && marks[mi] <= le) {
      if (marks[mi] >= ls) touched = true;
      mi++;
    }
    if (touched && line.trim() === "") continue;
    keep.push(line);
  }
  return keep.join("\n");
}

function lineOf(text, pos) {
  return text.slice(0, pos).split("\n").length;
}

function nextCode(text, end) {
  return (text.slice(end).split("\n").find((l) => l.trim() && !/^\s*(\/\/|\/\*|\*)/.test(l)) || "").trim().slice(0, 160);
}

function scriptFile(f) {
  const text = fs.readFileSync(path.join(ROOT, f), "utf8");
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true, kindOf(f));
  const before = leaves(sf, true);
  const all = collect(sf, text);
  const drop = all.filter((c) => !keepText(c.t));
  const kept = all.filter((c) => keepText(c.t));
  const entry = { f, comments: drop.map((c) => ({ line: lineOf(text, c.pos), text: c.t, next: nextCode(text, c.end) })), kept: kept.map((c) => ({ line: lineOf(text, c.pos), text: c.t.slice(0, 120) })) };
  if (drop.length === 0) return { ...entry, ok: true, text, next: text };
  const base = removeSpans(text, drop);
  const attempt = (cand) => {
    const sf2 = ts.createSourceFile(f, cand, ts.ScriptTarget.Latest, true, kindOf(f));
    const after = leaves(sf2, false);
    return before.length === after.length && before.every((t, i) => t === after[i]) && sf2.parseDiagnostics.length === sf.parseDiagnostics.length;
  };
  let next = base.replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
  let ok = attempt(next);
  if (!ok) {
    next = base.replace(/^\n+/, "");
    ok = attempt(next);
  }
  return { ...entry, ok, text, next };
}

function cssFile(f) {
  const text = fs.readFileSync(path.join(ROOT, f), "utf8");
  const comments = [];
  let out = "";
  let i = 0;
  let q = null;
  while (i < text.length) {
    const c = text[i];
    if (q) {
      out += c;
      if (c === "\\") { out += text[i + 1] ?? ""; i += 2; continue; }
      if (c === q) q = null;
      i++;
      continue;
    }
    if (c === '"' || c === "'") { q = c; out += c; i++; continue; }
    if (c === "/" && text[i + 1] === "*") {
      const e = text.indexOf("*/", i + 2);
      const end = e < 0 ? text.length : e + 2;
      const t = text.slice(i, end);
      if (keepText(t)) { out += t; i = end; continue; }
      comments.push({ line: lineOf(text, i), text: t, next: nextCode(text, end) });
      out += "\u0000";
      i = end;
      continue;
    }
    out += c;
    i++;
  }
  const next = out.split("\n")
    .filter((l) => !(l.includes("\u0000") && l.replace(/\u0000/g, "").trim() === ""))
    .map((l) => l.replace(/[ \t]*\u0000/g, ""))
    .join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, "");
  return { f, comments, kept: [], ok: strip(text) === next.replace(/\s+/g, "") || comments.length === 0, text, next };
}

function prismaFile(f) {
  const text = fs.readFileSync(path.join(ROOT, f), "utf8");
  const comments = [];
  const lines = [];
  const code = (l) => {
    let q = false;
    for (let i = 0; i < l.length; i++) {
      if (l[i] === '"' && l[i - 1] !== "\\") q = !q;
      if (!q && l[i] === "/" && l[i + 1] === "/") return i;
    }
    return -1;
  };
  text.split("\n").forEach((l, idx) => {
    const cut = code(l);
    if (cut < 0) { lines.push(l); return; }
    comments.push({ line: idx + 1, text: l.slice(cut), next: "" });
    const rest = l.slice(0, cut).replace(/[ \t]+$/, "");
    if (rest.trim() !== "") lines.push(rest);
  });
  const next = lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
  const norm = (s) => s.split("\n").map((l) => { const c = code(l); return c < 0 ? l : l.slice(0, c); }).join("").replace(/\s+/g, "");
  return { f, comments, kept: [], ok: norm(text) === norm(next), text, next };
}

const results = [
  ...tracked("'*.ts' '*.tsx' '*.js' '*.jsx' '*.mjs' '*.cjs'").map((f) => { try { return scriptFile(f); } catch (e) { return { f, comments: [], kept: [], ok: false, error: String(e.message || e) }; } }),
  ...tracked("'*.css'").map(cssFile),
  ...tracked("'*.prisma'").map(prismaFile),
];

const withComments = results.filter((r) => r.comments.length);
const failed = results.filter((r) => !r.ok);
const linesShed = withComments.reduce((s, r) => s + (r.ok ? r.text.split("\n").length - r.next.split("\n").length : 0), 0);

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "comments.json"), JSON.stringify(withComments.map(({ f, comments }) => ({ f, comments })), null, 1));
fs.writeFileSync(path.join(OUT, "comments.md"), withComments.map((r) => `### ${r.f}\n` + r.comments.map((c) => `- L${c.line}: ${c.text.replace(/\s+/g, " ").slice(0, 400)}\n  next: ${c.next}`).join("\n")).join("\n\n"));

if (APPLY) {
  for (const r of withComments) if (r.ok) fs.writeFileSync(path.join(ROOT, r.f), r.next);
}

const summary = {
  mode: APPLY ? "apply" : LIST ? "list" : "dry-run",
  scope: scopes.length ? scopes : "whole repo",
  filesScanned: results.length,
  filesWithComments: withComments.length,
  comments: withComments.reduce((s, r) => s + r.comments.length, 0),
  linesShed,
  keptDirectivesOrLicences: results.reduce((s, r) => s + r.kept.length, 0),
  failedSafetyCheck: failed.map((r) => r.f + (r.error ? ` (${r.error})` : "")),
  listing: path.join(OUT, "comments.md"),
  applied: APPLY ? withComments.filter((r) => r.ok).length : 0,
};
console.log(JSON.stringify(summary, null, 1));
if (failed.length) process.exitCode = 1;
