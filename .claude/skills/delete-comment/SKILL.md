---
name: delete-comment
description: Find code comments in this repo (or one folder), sort each into Tautology / Stale / Excuse / Decision Record, act on each (delete, draft an issue, record the decision in docs), then strip them safely with a parser check. Use when asked to delete or clean up comments, or when comments have crept back in.
---

# /delete-comment

The repo rule (CLAUDE.md §5) is: no code comments. This skill removes any that appear, without losing the knowledge in them and without changing any code.

Arguments: optional folder or file paths to limit the scope (e.g. `/delete-comment web/components/quotes`). No argument = whole repo.

The tool is `node .claude/skills/delete-comment/strip-comments.mjs [paths...] [--apply] [--out <dir>]`, run from the repo root:
- without `--apply` it changes nothing; it writes `comments.md` / `comments.json` (every comment, its line and the next code line) to `--out` (default: the system temp folder) and prints a summary (comments, lines that would be shed, files failing the safety check);
- with `--apply` it removes the comments, but only in files that pass the safety check: the code tokens before and after must be identical (JSX text compared with whitespace collapsed) and the parse must not get worse;
- it never touches `mobile/android/`, `mobile/ios/`, `docs/`, `backend/prisma/migrations/` (Prisma checksums applied migrations) or `node_modules/`;
- it always keeps tool directives (`eslint-disable…`, `@ts-…`, `/// <reference`, `/*! … */`) and any comment that mentions a copyright or licence.

## Steps

1. **Branch.** Follow CLAUDE.md §6: work on a branch from `garage-migration`, never on `garage-migration` or `main`.

2. **List.** Run the tool without `--apply` for the scope. Report the summary: how many comments, in how many files, and how many lines will be shed. If it is 0, stop and say so.

3. **Categorise every comment** in `comments.md` as exactly one of:
   - **Tautology**: repeats what the code already says.
   - **Stale**: describes code, files, services or behaviour that no longer exist or no longer match (check the code; e.g. Vercel Blob, Neon, UniFi are gone).
   - **Excuse**: lets a hacky or incomplete implementation stand ("for now", "not yet", "worth reconsidering", "matches today's UI", a missing check explained away, copied code "until"...).
   - **Decision Record**: a non-obvious, still-true decision or rule a future reader needs (business rule, outside-system workaround, security choice, a choice that looks wrong but is intended).
   - **Licence**: a copyright or licence notice (the tool keeps these; handle them in step 4).
   Use subagents per folder when there are more than a few hundred comments. Produce a table: file, line, category, one-line reason.

4. **Act on each category.**
   - Tautology / Stale: nothing to keep; the comment goes in step 5.
   - Excuse: write an issue draft for each (title, file and symbol, what is hacky and why it matters, suggested fix). Group duplicates. **Show the list to the user and file issues only after they approve** (`gh issue create`, one per approved item). Never file automatically.
   - Decision Record:
     - a decision about architecture or approach that affects more than one file (driver choice, auth design, storage, data model, sync strategy) → an ADR in `docs/adr/NNNN-short-title.md` (create the folder and `docs/adr/README.md` index on first use; sections: Status, Context, Decision, Consequences);
     - a smaller rule or gotcha tied to one place → a note in `docs/CODE_NOTES.md` under the matching section, in its existing format: `- **Title** — rule and reason. (\`path\`, \`symbol\`)`.
     Check `docs/CODE_NOTES.md` first and update an existing note instead of adding a duplicate.
   - Licence: copy the notice verbatim into a `THIRD_PARTY_NOTICES.md` in the same folder as the code (add to it if it exists), then delete the comment by hand.

5. **Strip.** Run the tool with `--apply` for the same scope. `failedSafetyCheck` must be empty; if a file fails, leave it and report it. Then remove by hand any comment the tool kept that is not a real directive or licence.

6. **Verify.**
   - `npm run check` must pass.
   - `npm run lint`: the result must be no worse than before the change (compare counts per rule with the run from before).
   - When `mobile/` or `shared/` changed: `npm run check:mobile`.
   - Run the matching `*.check.ts` files (`npx tsx shared/<name>.check.ts`, `npx tsx --tsconfig web/tsconfig.json web/lib/<name>.check.ts`).
   - If `backend/prisma/schema.prisma` changed, run `npx prisma validate --config backend/prisma.config.ts`; comments are not stored in the database, so no migration is needed, but say so to the user.
   - Open the dev server and check the pages whose files changed.

7. **Commit.** One commit per top folder. Add each comment-only commit hash to `.git-blame-ignore-revs`. Commit the ADRs and notes in their own commit. Do not merge or deploy; follow CLAUDE.md §6.

8. **Report.** Comments removed per category, lines shed, issues drafted (and filed, if approved), ADRs and notes added, files skipped, and check results.

## Ratchet

If comments cannot all go in one pass, limit the scope by folder and repeat; the count from step 2 for the whole repo must only go down between runs. Record the remaining count in the report so the next run can compare.
