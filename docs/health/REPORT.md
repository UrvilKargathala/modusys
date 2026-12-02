# modusys — Project Health Report

**Audit date:** 01/12/2026 · **Branch / commit:** `garage-migration` @ `5b90783` · **Mode:** read-only (no code, DB or server touched)

## 1. Overall health

| Area | Status | Summary |
|---|---|---|
| Build / types | 🟢 | `npm run check` passes |
| Lint | 🔴 | `npm run lint` fails: 91 errors, 124 warnings (not part of any gate) |
| Security | 🔴 | 3 unauthenticated routes on live; no login rate limit; recoverable passwords |
| Data integrity | 🔴 | Catalogue save can empty tables; PO/quote/customer numbers can collide |
| Dependencies | 🟠 | 46 advisories (3 critical, 25 high); Next.js 16.2.10 needs 16.2.11 |
| Tests | 🔴 | 13 `*.check.ts` scripts, run by hand only; no route/auth tests; no CI |
| Deploy verification | 🟠 | `/health` has no DB check or commit SHA |
| Code structure | 🟠 | 1,800-line PO components, unused API client layer, duplicated formatters |

**Deployment readiness: BLOCKED** for security reasons until S1–S3 are fixed (they are already live, so fixing them is the next deploy, not a reason to hold one).

## 2. Architecture overview (as found)

- **web/** Next.js 16 App Router. 110 route files in `web/app/api/*` (CRM, quotes, pricing, purchase orders, procurement, vendors, catalog, architects, users/admin, accounts, attendance/leaves/payroll, notifications/tasks, UniFi, cron, mobile, logs). UI state + server state via ~34 custom stores in `web/lib/store/*` (fetch + `useSyncExternalStore`), seeded from `shared/mock/*`. `web/lib/api/client.ts` is an unused stub.
- **backend/** Prisma (`backend/prisma`), server helpers (`require-user`, `require-role`, S3/Garage, audit, report-error, rate-limit, unifi). Auth: HMAC-signed session cookie / Bearer token for mobile, bcrypt-12, re-checked against DB each request (good).
- **shared/** pricing waterfall (`quote-pricing.ts`), purchase orders, payroll, accounts, attendance config — single source used by web, mobile and server (good).
- **mobile/** React Native, talks only to `/api/mobile/*` via `mobile/src/api/client.ts`.
- **Infra:** Coolify on own server, Postgres + Garage S3 on same server, manual Deploy. No CI, no middleware, no external monitoring. Logging: `ErrorLog` (server via `instrumentation.ts`, browser via `/api/client-errors`), `logAudit` (50 routes), `SecurityAudit`.
- **Stack drift vs CLAUDE.md §2:** no NestJS/BullMQ/Puppeteer; PDFs are client-side `jspdf`/`html2canvas`; TanStack Query in 1 file only. CLAUDE.md should be updated to match reality (or the plan restated).

## 3. Findings

Format: **ID · Severity · Status** — Where — Impact — Fix — Verify. ✔ = verified by reading the code.

### Critical

**S1 · Critical · ✔** Attendance data public — `web/app/api/attendance/route.ts:7`, `web/app/api/attendance/export/route.ts:7` (no `requireUser`/role; no middleware exists). — Anyone can download staff names, emails, employee numbers, check-in/out for any date range. — Add `requireRole([...admin roles])` like `attendance/records`. — `curl -i https://modusys.co.in/api/attendance/export` → 401.

**S2 · Critical · ✔** UniFi sync public — `web/app/api/unifi/sync-users/route.ts:8`, `sync-logs/route.ts:8` (session read only for the audit label). — Anyone can write Employee/attendance rows and flood the controller; `days` unbounded. — `requireRole(["super-admin"])` first; cap `days`. — Unauthenticated POST → 401.

**S3 · Critical · ✔** Cron fails open — `web/app/api/cron/cleanup-old-photos/route.ts:15` (`if (secret && ...)`). — With `CRON_SECRET` unset, anyone triggers S3 deletions. Comment says "Vercel Cron", so it likely never runs on Coolify. — Refuse when secret unset, `timingSafeEqual`, POST, batch with `take`; schedule in Coolify. — Check prod env + Coolify scheduled tasks.

**D1 · Critical · ✔** Catalogue save empties table first, no transaction — `backend/server/bulk.ts:17-21`, used by pricing (furniture/hardware/purchase-furniture), material-items, unit-types, cabinet-types, panel-calc-specs/history. — A failed insert leaves price lists empty; concurrent admins silently overwrite each other; a stale tab can wipe a table. The comment justifies this by a Neon driver issue — production is now self-hosted Postgres. — `prisma.$transaction([deleteMany, createMany])`; reject empty arrays without explicit flag; later per-row diff + version check. — On staging post a payload with one invalid row; table must be unchanged.

**D2 · Critical** PO numbers generated in browser, not unique — `shared/purchase-order.ts:323`, `web/app/api/purchase-orders/route.ts:29`, `schema.prisma:846`. — Duplicate PO numbers sent to vendors. — Server-side numbering from a counter in a transaction + partial unique index (additive migration, needs DB plan). — `SELECT "poNumber",count(*) ... HAVING count(*)>1` on a dump.

### High

| ID | Finding | Where | Fix |
|---|---|---|---|
| S4 | No login rate limit / lockout | `web/app/api/auth/sign-in/route.ts:16-30` | `rateLimit()` per IP + email, temp lockout |
| S5 | Passwords stored decryptably, key falls back to `SESSION_SECRET`; super-admin "view password" | `backend/server/password-vault.ts:5-10`, `api/users/[id]/password/view` | Remove feature + column (DB plan) or separate key at minimum |
| S6 | TLS verification disabled process-wide | `web/next.config.ts:13` | Scope `rejectUnauthorized:false`/CA to UniFi client only |
| S7 | Customer media/message presign doesn't check customer exists/access | `api/customers/[id]/media/presign/route.ts:27` | Look up customer, apply same access rule as GET |
| S8 | Next.js 16.2.10: middleware bypass, SSRF, cache confusion advisories | `package.json` | Patch to 16.2.11 (patch release) |
| D3 | Quote numbers race, no unique index | `web/lib/store/quotes-store.ts:38-60`, `schema.prisma:392` | Server-side numbering + unique index |
| D4 | Quote save is blind overwrite by client-supplied id | `web/app/api/quotes/route.ts:52` | Optimistic lock on `updatedAt`, 409 on conflict |
| D5 | Customer `srNo` race | `api/customers/route.ts:41`, `backend/server/website-inquiry.ts:92` | Sequence / atomic counter + unique index |
| D6 | Quote hard delete by any role, POs still reference it | `api/quotes/[id]/route.ts:14-19` | Soft delete + role gate (**business rule — confirm**) |
| D7 | Money as `Float`; PO GST lines not rounded | `schema.prisma` (40, 325, 341, 403, 421, 853, 888-902…), `shared/purchase-order.ts:297-305` | Round tax lines now; `Decimal(14,2)` columns later |
| Q1 | No CI; `check` = build only; check scripts never run automatically | `package.json` | `test` script running all `*.check.ts`, chained into `check` + route-guard test |
| Q2 | Lint fails (91 errors) and is not gated | `npm run lint` | Fix errors (57 are React render rules), then add lint to gate |

### Medium

- **S9** Pricing PUT open to all roles by design comment — `api/pricing/hardware/route.ts:21`, `pricing/furniture`. **Confirm intended.**
- **S10** Webhook secret `!==` compare — `api/webhooks/unifi-access/route.ts:18` → `timingSafeEqual`, fail closed.
- **S11** Raw `String(error)` returned to clients — `unifi/sync-users:88`, `sync-logs:133`, probably `admin/reset-webhook`, `quotes/import-drawing`.
- **S12** No security headers (CSP, frame-ancestors, HSTS, nosniff) unless Coolify adds them — verify `curl -I https://modusys.co.in`.
- **S13** CSV/formula injection in attendance export — `attendance/export/route.ts:33-46`.
- **D8** Unbounded `findMany` (~98): quotes, customers, POs list; `mobile-search.ts:24` and `live-notifications.ts:15` load all quotes.
- **D9** Missing indexes: Quote(customerId, createdAt); PurchaseOrder(deletedAt, createdAt), status; Customer(deletedAt, createdAt), architectId; LeaveRequest(employeeId, status).
- **D10** Payroll finalize double-click → 500 instead of 409 (`attendance/payroll/finalize/route.ts:24-30`).
- **D11** Past non-additive migrations on `PanelCalcSpec` (Aug 2026) — history only, but rolling back to an image older than them would break. Run `prisma migrate diff` against a shadow DB to check drift.
- **Q3** 83/110 routes without try/catch; role checks inline 42× instead of a guard → `withRoute(handler,{role})` wrapper.
- **Q4** 25 components call `fetch` directly; 16 of 20 effect-fetches have no abort/cancel.
- **Q5** `ListPageShell` unused by real list pages; 63 raw hex + 21 inline `fontFamily`.
- **Q6** Duplicate `formatDate` ×5, `inr` ×4, inline `en-IN` ×49; mobile duplicates format too → `shared/format.ts`.
- **Q7** `/health` returns static ok — add commit SHA (`GIT_SHA` build arg) and `?db=1` `SELECT 1`.
- **Q8** Rate limiter in-memory per process (`backend/server/rate-limit.ts:7`) — OK for one container, document it.

### Low

- God components: `purchase-order-editor.tsx` 1,823 lines, `proforma-packing-page.tsx` 1,543, `purchase-order-sheet.tsx` 987, `message-bubble.tsx` 958, quote PDF page 883.
- Unused/leftover deps: `@neondatabase/serverless`, `tailwindcss-animate`, `react-query-devtools`, `@vercel/*`, `@prisma/adapter-neon`, `vercel.json`; `xlsx` (unfixable advisory) overlaps `exceljs`; `shadcn` CLI in dependencies.
- Heavy libs (`exceljs`, `jszip`, `jspdf`) should be dynamic-imported on export.
- `role-cell.tsx:15` TODO "gate to Super Admin once real auth exists" — auth exists now.
- 7-day session with no idle timeout; `x-forwarded-for` trusted for rate limiting.
- `db-adapter.ts` comments still describe Neon as production.

**Good:** session design, bcrypt, presigned upload scoping, no `$queryRawUnsafe` in app code, no committed secrets, 0 `@ts-ignore`, pricing logic shared once across web/mobile/server, formula evaluator safe.

## 4. Missing quality gates

1. Lint not in the gate. 2. Check scripts not in the gate. 3. No route auth test (would have caught S1–S2). 4. No CI. 5. No migration safety check (additive-only rule is manual). 6. No dependency audit step. 7. No post-deploy smoke test / commit verification.

## 5. Plan (each item = own branch → check → browser test → merge; Deploy stays manual)

| Step | Work | DB change? |
|---|---|---|
| 1 | **Security hotfix:** S1, S3, S11, S13, S12 headers, Next 16.2.11 (S8). UniFi is not in use (own GPS+selfie attendance), so S2/S10 = switch off `/api/unifi/*`, `/api/webhooks/unifi-access`, `/api/admin/reset-webhook` (410), not harden | No |
| 2 | **D1** wrap `replaceCollection` in transaction, refuse empty saves | No |
| 3 | **S4** login rate limit; **S6** scope TLS; **S7** presign checks; **D7** round GST lines; **D10** | No |
| 4 | **Gates:** `test` script for `*.check.ts`, route-guard test, lint fix + gate, `/health` with SHA+DB, then skills `/audit`, `/predeploy`, `/postdeploy` | No |
| 5 | **DB plan (agree first):** unique indexes + server numbering (D2, D3, D5), indexes (D9), optimistic lock (D4), quote soft delete (D6), drop password vault (S5) | Yes — additive, staging first, dump prod |
| 6 | Structure: pagination (D8), `withRoute` wrapper, shared formatters, split PO components, dep cleanup; remove UniFi UI/code (keep DB columns, change `checkInSource` default) | Default change only |

**Questions for you:** Should every role be able to edit pricing (S9)? Who may delete quotes (D6)? Should Sales see only their own customers/quotes (IDOR check still open)? Keep the "view password" feature (S5)?

## 6. Verification log

- `npm run check` → exit 0. `npm run lint` → exit 1 (91 errors / 124 warnings). `npm audit --omit=dev` → 46 (3 critical / 25 high / 17 moderate / 1 low).
- Read and confirmed: S1, S2, S3 (no middleware file exists; helpers don't check session), S6, D1.
- Remaining findings come from code reading by audit sub-reviews; marked unverified where they depend on prod config or data.
