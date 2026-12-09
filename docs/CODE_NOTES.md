# Code notes

The reasons and rules that used to live in code comments. All comments were removed from the code on 09/12/2026 (branch `chore/remove-comments`). This file keeps the ones that explain *why*: business rules, warnings, workarounds for outside systems, security decisions, and choices that look wrong but are intended.

- 538 notes, picked from about 5,200 removed comment blocks.
- Each note names the file and, where known, the function or constant. Line numbers are not used because they move.
- Notes marked "(may be outdated)" disagreed with another comment or looked stale when collected. Check the code before relying on them.
- Every original comment is still in git history: `git show before-comment-removal:<path>`.
- Third-party licence notices for the liquid-glass code are in [web/components/liquid-glass/THIRD_PARTY_NOTICES.md](../web/components/liquid-glass/THIRD_PARTY_NOTICES.md).
- New knowledge of this kind goes here (or in the matching docs/ plan), not into code comments.

## Contents

1. [Backend (server code, database, scripts)](#1-backend-server-code-database-scripts) — 67 notes
2. [Shared rules and API routes](#2-shared-rules-and-api-routes) — 97 notes
3. [Website pages, web/lib, service worker, config](#3-website-pages-weblib-service-worker-config) — 96 notes
4. [Website components](#4-website-components) — 149 notes
5. [Liquid-glass visual effects](#5-liquid-glass-visual-effects) — 47 notes
6. [Phone app (mobile/)](#6-phone-app-mobile) — 82 notes

---

## 1. Backend (server code, database, scripts)

### Database & Prisma setup
- **Prisma config lives outside the schema** — Prisma 7 reads datasource and migrations config from `prisma.config.ts`, not only from `schema.prisma`. `DATABASE_URL` comes from the repo root `.env` and is never hardcoded. (`backend/prisma.config.ts`)
- **One place picks the database driver** — Neon needs Neon's serverless driver, and any other Postgres (the server's own, staging) uses plain `pg`. When production leaves Neon, delete the Neon branch and its packages. The file has no "server-only" import on purpose, because scripts use it too. (`backend/server/db-adapter.ts`, `makeDbAdapter`)
- **pg pool settings are tuned for tunnels** — `keepAlive` keeps idle connections alive through the SSH tunnel or NAT. `connectionTimeoutMillis: 15_000` makes a dead tunnel fail after 15 s instead of hanging. `idleTimeoutMillis: 10_000` closes idle connections before the tunnel drops them ("Connection terminated unexpectedly"). (`backend/server/db-adapter.ts`, `makeDbAdapter`)
- **Prisma client is server-only and built lazily** — The "server-only" guard stops `DATABASE_URL` from leaking into a client bundle. The client is built on the first real query, so importing the module during the Next.js build never touches `DATABASE_URL`. (`backend/server/prisma.ts`, `getClient`)
- **Scripts copy the bcrypt settings instead of importing them** — `password.ts` is marked `import "server-only"`, and that only resolves inside Next's bundler, so plain `tsx` scripts repeat the same algorithm and cost factor (`SALT_ROUNDS = 12`). Keep them in sync. (`backend/scripts/create-super-admin.ts`, `backend/scripts/seed-team-users.ts`, `SALT_ROUNDS`)
- **bcryptjs instead of native bcrypt** — It is pure JS with no native bindings, so it is safer on serverless runtimes. The output format is the same. (`backend/server/password.ts`)
- **Strings instead of enums** — `Customer.stage`/`assignee`, `User.role`, `Task.priority`/`status` and similar fields are plain Strings. They match the exact keys the UI already uses, so routes need no enum mapping layer. (`backend/prisma/schema.prisma`, `Customer`, `User`, `Task`)
- **Plain id strings instead of FK relations, on purpose** — `Task.createdById`/`assigneeId`, `PurchaseOrder.vendorId`/`quoteId`/`customerId`, `AccountEntry.partyId` and the Lead ids have no foreign keys. Deleting a user, customer or quote must never cascade into tasks or POs. The app resolves the row when it reads it and falls back to "Unknown". (`backend/prisma/schema.prisma`, `Task`, `PurchaseOrder`, `Lead`)
- **Catalog trees are stored as JSON blobs** — Unit-type components, cabinet-type components, quote units, template notes and `PanelCalcSpec` panels are Json columns. The app never queries inside them and pricing is computed on the client. The tradeoff: SQL cannot query them, and catalog stores save with last-write-wins bulk upsert. (`backend/prisma/schema.prisma`, `MaterialItem`, `PanelCalcSpec`)
- **Bulk replace guards** — `replaceCollection` deletes and inserts in one array-form transaction, so a failed insert keeps the old rows. An older "no transaction" workaround existed only for Neon's HTTP driver. `readBulkRows` rejects an empty array unless `?allowEmpty=1` is sent, so a tab that loaded nothing cannot wipe a table. (`backend/server/bulk.ts`, `replaceCollection`, `readBulkRows`)
- **Driver cannot read Postgres `name` type** — Cast with `::text` when you read `information_schema` through the driver adapter. (`backend/scripts/sync-neon-delta.ts`, `columns`)

### Auth, sessions & security
- **Session token** — HMAC-SHA256 over a JSON payload (user id + expiry, 7 days). The token is signed, not encrypted, and checked with a timing-safe compare. (`backend/server/session-token.ts`)
- **Every request re-checks the DB** — `getSessionUser` reloads the user each time, so a deactivated user's token stops working at once. The web sends the token in an httpOnly cookie and the mobile app sends it as `Authorization: Bearer`. Browsers never add a Bearer header on their own, so this adds no CSRF risk. (`backend/server/require-user.ts`, `getSessionUser`)
- **sessionVersion revokes old cookies** — Every password change bumps `sessionVersion`. The version is inside the signed token and checked on every request, so all older cookies for that user stop working. (`backend/prisma/schema.prisma`, `User.sessionVersion`)
- **Sign-out ends one device; "Sign out everywhere" ends all** — Normal sign-out only clears that browser's cookie, so a copied token stays valid until it expires (7 days). The Change Password page has "Sign out of all devices" (`POST /api/auth/sign-out-everywhere`): it bumps `sessionVersion`, which cancels every token for that user on every device, phones included, and is audited as `SIGN_OUT_ALL_DEVICES`. Per-device revocation would need a session table. (`web/app/api/auth/sign-out-everywhere/route.ts`, `web/components/auth/sign-out-everywhere.tsx`)
- **Page guards must sit with the data** — A layout's redirect does not stop its page from rendering, because they run in parallel. So each Accounts loader calls the guard itself. `requireRoleOrRedirect` must match the nav item's `roles`: the nav hides the link, and the guard blocks direct URL access. (`backend/server/accounts-data.ts`, `guard`; `backend/server/require-role.ts`, `requireRoleOrRedirect`)
- **Super-admin can view passwords** — An AES-256-GCM copy of the current password (`v1.<iv>.<tag>.<ciphertext>`) is kept. The key is `PASSWORD_VIEW_KEY`, or one derived from `SESSION_SECRET` when it is not set. It is null for passwords set before this feature existed. (`backend/server/password-vault.ts`, `encryptPassword`; `User.passwordEncrypted`)
- **Login throttling** — An account gets 5 wrong passwords per 15 minutes before it is locked for the rest of the window, and a correct password clears the count. An IP gets 20 attempts of any kind per 15 minutes. Counters live in memory, which suits the single Coolify container, and a redeploy resets them. (`backend/server/login-throttle.ts`)
- **Client IP source** — Use Coolify's `X-Real-Ip`. As a fallback use only the last `X-Forwarded-For` entry, because a client can write the first one. (`backend/server/login-throttle.ts`, `clientIp`)
- **Generic rate limiter is soft** — It is in memory and per instance. It is meant to catch double-taps and retry loops, not real abuse. Keys can come from outside (IPs, fingerprints), so keys unused for an hour are dropped. (`backend/server/rate-limit.ts`)
- **Lead API keys** — The key is shown once and only its sha256 is stored. (`backend/server/lead-api-keys.ts`)
- **Website webhook signature** — The signature is a hex HMAC-SHA256 of `${timestamp}.${rawBody}` with `THEFURN_WEBHOOK_SECRET`, sent in the `X-TheFurn-Timestamp` and `X-TheFurn-Signature` headers. The allowed clock skew is 5 minutes. (`backend/server/website-inquiry.ts`, `MAX_SKEW_MS`)
- **Audit logs keep names as written** — `SecurityAuditLog` and `AuditLog` save actor and target names when the row is written, so the log still reads correctly after a rename or delete. (`backend/prisma/schema.prisma`, `SecurityAuditLog`, `AuditLog`)
- **Never leak connection strings** — Scripts redact `postgres://…@` from errors. Never pass both a URL and `-d` to psql: psql then reads the URL as a user name and prints the whole URL, password included. (`backend/scripts/clone-neon-to-production.ts`)
- **Clone must keep a super-admin** — Users come across inside the dump. A clone with no active super-admin locks everyone out, so the script checks for one. Fix it by hand with `create-super-admin.ts`, because passwords must never pass through the clone script. (`backend/scripts/clone-neon-to-production.ts`)

### Error logging
- **ErrorLog privacy** — The log never stores request bodies, cookies or query strings, only the path. Rows older than 90 days are deleted. Cleanup runs during error writes (per process, every 6 h) because Coolify has no cron. (`backend/server/report-error.ts`; `ErrorLog`)
- **Flood guards** — Each fingerprint saves at most 20 rows an hour, and each kind of sender has its own hourly budget. Anonymous browser reports never notify admins. Admin notifications are capped at 10 an hour overall and 1 a minute per fingerprint, because parallel failures all look new. (`backend/server/report-error.ts`)
- **Fingerprint stays the same across deploys** — Ids (8+ character tokens that contain a digit) and numbers in the message are blanked out. Only the function name of the first stack frame is kept. Prisma "invocation" messages keep only their last line, because the arguments hold customer data. (`backend/server/error-fingerprint.ts`, `frameName`, `stripPrismaArgs`)

### Files & storage (Garage/S3)
- **Disable default SDK checksums** — Newer SDKs add a CRC32 checksum. On a presigned PUT this signs the checksum of an empty body, so Garage rejects every upload with InvalidDigest. Use `requestChecksumCalculation: "WHEN_REQUIRED"`. (`backend/server/s3.ts`, `makeClient`)
- **Two endpoints** — Server operations may use a loopback or LAN endpoint. Presigned PUTs must be signed for the public host, because browsers use them. (`backend/server/s3.ts`, `s3`, `signer`)
- **Never trust client keys or types** — The server creates keys (timestamp + random part + cleaned name). `signableHeaders` pins the Content-Type and Content-Length so a client cannot upload a different type than the one checked at presign time. Voice notes arrive as `audio/webm;codecs=opus`: check the base type and sign the exact string. (`backend/server/s3.ts`, `newKey`, `presignPut`; `backend/server/presign.ts`, `handlePresign`)
- **Short read links for the phone** — `presignGet` gives a 2-minute link for clients that cannot send the login header, such as the phone's audio player. The caller must check access first. (`backend/server/s3.ts`, `presignGet`)
- **Refcount delete for chat objects** — Forwarded messages share one stored object. Delete or update the row first, then call `deleteKeyIfUnreferenced`. (`backend/server/s3.ts`, `deleteKeyIfUnreferenced`)
- **Browser never sees storage URLs** — The bucket is private. Files are served through the login-gated `/api/files/[ref]`. Message image addresses carry a short hash of the key (`v`) because positions shift when an image is removed, and the hash keeps the 1 h browser cache correct. (`backend/server/serialize.ts`, `withAttendancePhotos`, `messageImageUrl`)
- **Legacy URL columns stay for now** — The `*Url` columns stay until the day-14 decommission. The new `*Key` columns are fill-only. Single-image messages also fill `imageUrls[0]` from `imageUrl` so old clients keep working. (`backend/prisma/schema.prisma`, `Message`, `AttendanceRecord`)
- **Why gallery and chat moved to the server** — Gallery files used to be `blob:` URLs, which disappear on reload. Chat used to live in localStorage, so other users never saw the messages. Both are now real storage and real tables. (`backend/prisma/schema.prisma`, `MediaAttachment`, `Message`)

### Migration scripts (Neon → own Postgres, Blob → Garage)
- **Script safety rules** — These scripts read config only from the process environment, never from `.env`. They refuse to run unless you name the expected DB host or bucket, they dry-run by default, and they are idempotent. (`backend/scripts/backfill-storage-keys.ts`, `sync-neon-delta.ts`, `clone-neon-to-production.ts`, `migrate-blob-to-garage.ts`)
- **Chunk size 20 and retry** — Prisma cancels any transaction that runs past 5 s. Over the internet to Neon each update takes about 30 ms, so 200 per chunk timed out on the production run. A single latency spike can still push a chunk past 5 s, so a failed chunk is retried; re-setting the same values is safe. (`backend/scripts/backfill-storage-keys.ts`, `CHUNK`; `backend/scripts/sync-neon-delta.ts`, `CHUNK`)
- **Storage backfill rules** — A Blob URL path is the object key; try the decoded path first, then the raw path. A key is written only if the object really exists in the bucket, and missing ones are reported, never guessed. Image keys depend on position, so a gallery that is only partly resolved is flagged as a whole. (`backend/scripts/backfill-storage-keys.ts`, `keyCandidates`)
- **Delta sync never deletes or overwrites** — The primary key decides what is missing. `*Key` columns are fill-only. Rows that exist only locally are reported, not deleted. A source row whose composite-unique key already exists under another PK is skipped as the same logical row. A P2002 on our own PK after a retry means the row was already applied. (`backend/scripts/sync-neon-delta.ts`)
- **Table name = model name capitalised** — The schema has no `@@map`, so tables are named after their models. An earlier special case made the schema-drift gate check tables that did not exist, so it passed silently. (`backend/scripts/sync-neon-delta.ts`, `tableName`)
- **flag() helper bug** — The helpers once added `--` a second time, so flags never matched. Pass the bare name to `flag()`. (`backend/scripts/sync-neon-delta.ts`, `backend/scripts/clone-neon-to-production.ts`, `flag`)
- **Blob copy buffers whole files** — Files are 100 MB or smaller. Buffering works over plain-http tunnels, where SDK streaming cannot sign. (`backend/scripts/migrate-blob-to-garage.ts`)

### Attendance & IST
- **All attendance times are IST wall clock** — Timestamps are stored in UTC and shown in Asia/Kolkata through Intl, whatever the server's time zone (Vercel = UTC). Report ranges use the IST calendar. `AttendanceRecord.timezone` is stored per row for future expansion. (`backend/server/attendance-utils.ts`, `formatTime`; `backend/server/attendance-report.ts`)
- **Company default rules** — Working time is wall clock (check-out minus check-in) with no break deducted. Less than 4h30m worked is a half day. Late means after 10:15 AM IST and is informational only, with no deduction. Early exit means before 6:30 PM IST. These rules apply until an employee has their own schedule. (`backend/prisma/schema.prisma`, `AttendanceRecord`; `backend/scripts/backfill-attendance-stats.ts`; `backend/server/payroll-data.ts`, `scheduledLateEarly`)
- **GPS + selfie is the source of truth** — UniFi face scans and door taps are no longer an attendance source. `DoorAccessLog` is only a security trail and is never joined with attendance. (`backend/prisma/schema.prisma`, `DoorAccessLog`) (may be outdated: `AttendanceRecord` comments still say a face scan overrides the GPS check-in)
- **PhotoAttendanceRecord is legacy and separate** — It has its own table so both systems can write the same IST day without clashing on the unique key. The photo columns on `AttendanceRecord` are unused and safe to drop. (`backend/prisma/schema.prisma`, `PhotoAttendanceRecord`; `backend/server/team-attendance.ts`)
- **Who attendance covers** — An active Employee linked to an active User, either by `User.employeeId` or by the same email. The old UniFi sync imported every door user as an Employee, and without this filter people with no login would appear. The explicit link wins over the email match. (`backend/server/managed-employees.ts`, `getManagedEmployeeIds`; `backend/server/current-employee.ts`, `getCurrentEmployee`)
- **Weekly average ignores empty days** — Today is compared with the 7 days before it, counting only days when someone checked in, so weekends and holidays do not pull the average down. (`backend/server/team-attendance.ts`)
- **Nominatim reverse geocode** — The usage policy requires a real User-Agent and at most 1 request per second. The lookup is best-effort and returns null on failure. Exact 0,0 coordinates mean "no fix" and are rejected. (`backend/server/reverse-geocode.ts`; `backend/server/rate-limit.ts`, `validCoords`)

### Payroll
- **No assumed pay settings** — Schedule and pay are set per employee. When they are blank, payroll warns and leaves salary empty. Without a schedule, Saturday and Sunday are off. (`backend/prisma/schema.prisma`, `Employee`; `backend/server/payroll-data.ts`, `toPayrollEmployee`)
- **Hourly rate formula** — Hourly rate = monthly salary ÷ (that month's working days × required hours). Holidays count over whole months. Overtime = approved hours × rate × multiplier (default 1), and overtime counts as approved unless an admin unticks it. (`backend/prisma/schema.prisma`, `Employee.monthlySalary`, `overtimeMultiplier`, `AttendanceRecord.overtimeApproved`; `backend/server/payroll-data.ts`, `loadPayroll`)
- **Finalized months are frozen** — `PayrollPeriod` keeps the totals and rate, so later edits never rewrite a finalized month. Un-finalizing deletes the row. No absences are counted before an employee's first day. Super-admin `editCheckIn`/`editCheckOut` values override the real times for salary. (`backend/prisma/schema.prisma`, `PayrollPeriod`; `backend/server/payroll-data.ts`)

### Purchase orders, quotes & pricing
- **PO GST mode comes from the vendor's state** — Vendor state vs the company's state (Gujarat): intra-state is 9% + 9%, inter-state is 18% IGST. PO totals are not stored; they are computed from the lines. (`backend/prisma/schema.prisma`, `Vendor`, `PurchaseOrder`)
- **PO lines are snapshots** — Hardware text and dimensions are frozen so a later catalog edit never changes an issued PO. The rate is typed by hand and never taken from the quote's selling price. `lineKey` survives saves and links a PO line to its Proforma Invoice line. The server re-cleans all lines from the client. (`backend/prisma/schema.prisma`, `PurchaseOrderLine`; `backend/server/purchase-order-input.ts`, `cleanLines`)
- **Purchase and selling price lists stay separate** — Purchase and selling rates must never mix. A `vendorId` of "" means any vendor. (`backend/prisma/schema.prisma`, `PurchaseFurniturePriceItem`)
- **Procurement edits its own copy** — It works on a copy of the sold quote, so the sold quote never changes. The Pending PO is built from this copy. (`backend/prisma/schema.prisma`, `ProcurementQuote`)
- **Panel formulas** — Panel cuts are offsets from the opening size (for example "W-10"), evaluated with `evaluateFormula()`. History rows snapshot the results so formula changes do not rewrite the log. Saved tickets are never renumbered, and only the latest 5 are kept. (`backend/prisma/schema.prisma`, `PanelCalcSpec`, `PanelCalcHistory`, `PanelCalcTicket`)
- **Phone uses the web's pricing code** — The phone gets numbers computed on the server with the shared code (`quote-pricing`, `dashboard-metrics`), using only non-deleted price rows. Stale quotes are Draft or Confirmed quotes untouched for 7+ days. (`backend/server/mobile-summary.ts`)

### Accounts
- **Balances are never stored** — Closing = opening + income − expense ± transfers. Heads and accounts that have entries can only be deactivated. Posted entries are cancelled, never deleted. Entries save the payment mode's name as text, so renaming a mode does not change old entries. (`backend/prisma/schema.prisma`, `AccountHead`, `AccountEntry`, `AccountPaymentMode`)
- **Opening balance can be negative** — An overdrawn bank account can open below zero. (`backend/server/accounts-input.ts`, `accountFields`)

### Leads & website intake
- **One intake path** — Every lead goes through `intakeLead`, so the duplicate rules live in one place. The transaction is Serializable so two submissions with the same number cannot both create a lead. A serialization conflict is retried and then merges. (`backend/server/leads.ts`, `intakeLead`, `intakeLeadWithRetry`)
- **Website retries are idempotent** — The `externalId` receipt row is claimed first, so a retry returns the first result. On failure the receipt is deleted so the website's retry can try again. (`backend/server/website-inquiry.ts`, `ingestTheFurnInquiry`)
- **Gmail intake is read-only** — It uses a service account with only the `gmail.readonly` scope. Nothing is read until `LEADS_EMAIL_SINCE` is set. Mails already handled are tracked as `LeadIntakeLog` rows (`gmail:<id>`), so no schema change was needed. (`backend/server/lead-email-intake.ts`)

### Push notifications & streaming
- **Push never blocks a request** — Without `FIREBASE_SERVICE_ACCOUNT` nothing is sent. Errors are logged, never thrown. Dead tokens are removed, and a token moves to whoever signs in next on that phone. (`backend/server/push.ts`, `pushToUsers`)
- **Cloudflare 524 workaround** — Cloudflare returns 524 after 100 s with no response, and a drawing read takes up to 5 minutes. So the server answers 200 at once, sends a space every 15 s, then sends the JSON. Errors therefore arrive as `{ error }` in a 200 body. "no-transform" stops gzip from holding back the spaces. (`backend/server/keep-alive-json.ts`, `keepAliveJson`)
- **Drawing import costs money** — Each PDF is one Claude call, about ₹25–60. Ask before running the test script. The import streams to avoid HTTP timeouts and checks the result again with Zod. (`backend/scripts/drawing-import-test.ts`; `backend/server/drawing-import.ts`, `readDrawing`)

### Repo layout
- **Import boundaries enforced by ESLint** — `shared/` imports nothing else, `backend/` imports only `shared/`, and `web/` imports `backend/` and `shared/`. `mobile/` has its own ESLint setup. The Liquid Glass files are third-party MIT code copied as is and are not linted. (`eslint.config.mjs`)

---

## 2. Shared rules and API routes

### Accounts (income & expense book)

- **Balance formula and exact sums** — Closing balance = opening + income − expense + transfers in − transfers out. All sums run in paise so values stay exact (0.1 + 0.2 = 0.3). (`shared/accounts.ts`, `totals`, `ledger`)
- **Transfers are not income or expense** — A Cash → Bank transfer moves both balances but never counts as income or expense. Transfers are also left out of group totals. (`shared/accounts.ts`, `totals`, `groupTotals`)
- **One "Account Head" pick** — An entry has either a head or a party (customer, vendor, dealer, employee or a typed name). Income needs a head or a party, plus a payment mode. A transfer needs a different target account. The amount must be above 0 with at most 2 decimals. (`shared/accounts.ts`, `entrySchema`)
- **Entries are never deleted** — To cancel an entry, send `{ cancel: "reason" }`. The entry stays on the list, struck through, and drops out of every total and balance. Entry numbers come from a database sequence, so a number is never reused. (`web/app/api/accounts/entries/[id]/route.ts`, `web/app/api/accounts/entries/route.ts`)
- **No delete for heads, accounts or payment modes** — A head, payment account or mode that has entries must keep existing for the reports, so you can only deactivate it. Renaming a payment mode does not change old entries, which keep the name they were saved with. (`web/app/api/accounts/heads/[id]/route.ts`, `payment-accounts/[id]/route.ts`, `payment-modes/[id]/route.ts`)
- **Receipts are super-admin only** — Accounts is a super-admin area, so the file broker only serves an entry's receipt to a super admin. (`web/app/api/files/[ref]/route.ts`)

### Attendance & IST

- **Store the IST day, not the server's day** — `AttendanceRecord.date` and leave dates use `istMidnight`: 00:00 UTC of the IST calendar date. This keeps `@db.Date` the same wherever the code runs. It replaced `setHours(0,0,0,0)`, which used the server's local midnight and saved two different dates for the same working day. (`shared/attendance-config.ts`, `istMidnight`)
- **Use Intl for IST** — IST parts and dates come from `Intl.DateTimeFormat`, not date-fns-tz. Timestamps are stored in UTC and read using the row's `timezone` column, which defaults to IST. (`shared/attendance-config.ts`, `istParts`, `istDateString`)
- **Old company-wide policy** — 10:00–18:30 IST. Late means after 10:15 (10:15 exactly is on time) and is for information only, with no salary deduction. No break is deducted. Under 4h30m worked is a half day. (may be outdated: `shared/payroll.ts` now uses each employee's schedule, grace and unpaid break) (`shared/attendance-config.ts`, `isLate`, `computeDayStatus`, `HALF_DAY_THRESHOLD_MINUTES`)
- **Hidden from reports** — Chirag Patel, Soham Patel, Henil Patel and Infinite Automation are left out of Attendance Reports (page, totals and CSV). They are still employees and can still check in. Because of this, `/api/attendance/me/history` repeats the counting itself instead of reusing the reports route. (`shared/attendance-config.ts`, `REPORT_HIDDEN_NAMES`; `web/app/api/attendance/me/history/route.ts`)
- **Inclusive end date** — The export moves `to` forward to the next IST midnight so records dated on `to` still match `lte`. (`web/app/api/attendance/export/route.ts`)
- **GPS is best-effort** — The selfie is enough to prove the person is real, so a denied or failed location does not block check-in or check-out. Coordinates are rejected only when they are sent but invalid. (`web/app/api/attendance/check-in/route.ts`, `check-out/route.ts`)
- **Selfie key checks** — Only keys under the caller's own `attendance/<employeeId>/` folder with a jpg or png extension are accepted. The object must exist in storage (headObject) before the check-in or check-out is saved. (`web/app/api/attendance/check-in/route.ts`, `check-out/route.ts`)
- **Selfie upload goes through the server** — Selfies are 500 KB or less, so they skip the presigned PUT. Keys are made on the server with a timestamp and a random part, so two uploads in the same millisecond cannot overwrite each other. Upload errors are logged by error name only, because storage errors can include object keys. (`web/app/api/attendance/upload-photo/route.ts`)
- **Deleting the check-in photo deletes the row** — The check-in photo is required by the schema, so deleting it removes the whole `PhotoAttendanceRecord`, including any check-out photo. The storage delete is best-effort and the database change always runs. (`web/app/api/attendance/my-photos/[recordId]/route.ts`)
- **Photo cleanup cron** — Runs weekly as a Coolify scheduled task and deletes photos older than 90 days. It handles one batch per run to stay inside maxDuration; `remaining` says whether to run it again. It deletes both photo keys so the check-out photo is not orphaned. Without `CRON_SECRET` set, nobody can run it. (`web/app/api/cron/cleanup-old-photos/route.ts`)
- **Old reports rows** — Reports use the stored `workingMinutes` when present and calculate it live for rows from before that column, so the report never crashes. (`web/app/api/attendance/reports/route.ts`)
- **Non-super-admins see only themselves** — In reports (web and mobile), anyone who is not a super admin is limited to their own Employee, and any `employeeId` or `department` filter is ignored. (`web/app/api/attendance/reports/route.ts`, `web/app/api/mobile/attendance/report/route.ts`)
- **UniFi is removed** — Attendance uses the app's own GPS + selfie check-in. The UniFi client, its sync and webhook routes, the webhook health check and the Attendance page's Sync buttons, health banner and sidebar dot were deleted on 09/12/2026. Old records with `checkInSource = "unifi"` still exist and are shown as "Face scan"; the `DoorAccessLog` and `UnifiSyncLog` tables are kept (dropping them needs a database plan).
- **Leave rules** — Weekdays are counted in UTC on `istMidnight` dates, and the caller applies the half-day ×0.5. A new leave is refused if it overlaps a PENDING or APPROVED leave. A new request notifies every super admin, because it has no single owner. (`shared/attendance-config.ts`, `weekdaysBetween`; `web/app/api/leaves/route.ts`)
- **Correction requests** — An employee asks super admins to fix a day's times. The notification opens that day on the attendance calendar. (`web/app/api/attendance/corrections/route.ts`)

### Payroll

- **One engine for all payroll screens** — Every payroll screen uses the same engine and only the saved schedule, rate and timestamps. Nothing is assumed. Span = check-out − check-in. The unpaid break comes off only when the span is longer than half the required day. Payable = min(actual, required). Late or early time is simply not paid, never deducted twice. Overtime = actual − required. Work on a weekly off or holiday is all overtime. (`shared/payroll.ts`)
- **Salary formula** — Expected hours come from the calendar (scheduled working days × required minutes; no fixed 8 h and no "4 Sundays"). Final = earned + approved overtime × rate × multiplier + additions − deductions. With no rate set, the engine gives a warning and no salary figures. (`shared/payroll.ts`)
- **Monthly salary sets the rate** — When a monthly salary is set, the hourly rate is salary ÷ (that month's working days × required hours), so a full month pays exactly the salary. No fixed hourly rate is stored alongside it. (`shared/payroll.ts`, `rateForMonth`; `shared/employee-schema.ts`, `employeeData`)
- **Blank numbers stay null** — Blank optional numbers on an employee stay null, so payroll shows a warning instead of guessing a value. (`shared/employee-schema.ts`)
- **Days that are never paid** — A check-out before the check-in, or a missing check-out, is never paid and is shown for correction. Days before `trackFrom` are neither scheduled nor absent. A half-day leave on a day with a check-in still counts the half. (`shared/payroll.ts`)
- **Per-day pay is not rounded** — Day amounts are kept unrounded so they add up exactly to the month's totals. (`shared/payroll.ts`)
- **Super-admin time edits** — Pay is counted on the edited times. The real check-in/out are never changed and are kept for comparison (`realEarned`). With no schedule set, Payroll assumes Saturday and Sunday off. (`shared/payroll.ts`, `PayrollRecord`; `web/app/api/attendance/payroll/edit-times/route.ts`; `web/app/api/mobile/attendance/employees/route.ts`)
- **Finalized months are frozen** — Finalizing stores the totals and the rate used. After that, edits, overtime approval and adjustments are locked until the month is reopened. Two finalize clicks at the same moment are stopped by the unique `(employeeId, period)` key (P2002). (`web/app/api/attendance/payroll/finalize/route.ts`, `overtime`, `adjustments`, `records`)
- **Only a whole month can be finalized** — The Payroll period is up to 13 months, but `month` is set only when the range is exactly one whole month. (`shared/payroll.ts`, `payrollRange`)
- **Holidays are saved per day** — A Start–End holiday is saved as one row per day. Days in a row with the same description show as one range. Employees who observe holidays are not scheduled on them. (`shared/employee-schema.ts`, `holidaySchema`; `shared/payroll.ts`, `holidayRanges`; `web/app/api/attendance/holidays/route.ts`)

### Leads

- **Phone normalisation and duplicates** — Strip spaces, dashes and brackets, drop a leading 0, and add +91 to a 10-digit number. The duplicate-check key is the last 10 digits. (`shared/constants/leads.ts`, `normalizeLeadPhone`, `leadPhoneKey`)
- **Email intake rules** — Job portals, Google notices and payment mail are never leads (the list can be extended with `LEADS_EMAIL_BLOCK`). Mail from our own domains is skipped. Hard-wrapped plain text (~76 characters per line) is joined back together. STD landlines such as 079… are not taken as mobile numbers. (`shared/leads-email.ts`, `DEFAULT_EMAIL_BLOCK`, `emailSkipReason`, `findMobile`)
- **Email cron** — Runs every 5 minutes (Coolify) and turns new info@ mails into leads. Without `CRON_SECRET` set, nobody can run it. (`web/app/api/cron/leads-email/route.ts`)
- **Every intake path shares one duplicate check** — Quick add, API-key posts (Zapier and others) and the website webhook all go through `intakeLead`, so the same number merges into the open lead. API-key replies use the spec's shape: 201 `{ ticket_id, result }`, 400, 401 or 429. (`web/app/api/leads/route.ts`)
- **API keys** — Super Admin only. The key itself leaves the server only once, at creation, with `no-store`. Revoking takes effect at once, and the row is kept for the log. (`web/app/api/leads/keys/route.ts`, `keys/[id]/route.ts`)
- **Website webhook** — The webhook is server-to-server only and HMAC-signed. The old "website-inquiry" Tickets stage remains only for cards created before Leads existed. (`web/app/api/webhooks/thefurn-inquiry/route.ts`; `shared/constants/websiteInquiries.ts`)
- **Reports start at go-live** — Reports are built from LeadEvent rows, so counts start on the go-live day, in IST. A lead counts once per month per step (dragging back and forth is not two visits). "New 24h+" means leads created that month that waited at New for over 24 h. CSV cells that look like formulas are neutralised. (`shared/leads-reports.ts`, `visitsPerMonth`, `funnelPerMonth`, `toCsv`)
- **Lead permissions** — Moving a lead to Tickets normally happens once it is paid; admins may do it earlier after a confirm. Soft delete is Super Admin only. Internal notes are never sent to the customer. (`web/app/api/leads/[id]/move-to-ticket/route.ts`, `[id]/route.ts`, `[id]/notes/route.ts`)

### Pipeline & customers

- **Stage colours and quote status are separate** — Each of the 14 pipeline stages has its own colour. This is a different system from the 5-bucket quote status mapping. (`shared/constants/pipelineStages.ts`)
- **Column grouping is an assumption** — Onsite Measurements + Onsite Marking are grouped, and Ready To Dispatch + Installation + Services are grouped, giving 10 columns instead of 13. Confirm with the user before this ships. (`shared/constants/pipelineGroups.ts`, `columnGroups`)
- **Any signed-in user can move a card** — The customer PATCH uses requireUser, not requireRole, because any signed-in user can drag a Kanban card. Ticking a stage "done" does not count as activity. (`web/app/api/customers/[id]/route.ts`)
- **Customer names and serial numbers** — The display `name` stays as first + last so existing code keeps working. `srNo` is assigned on the server (max + 1) so two adds at once cannot pick the same number. (`web/app/api/customers/route.ts`)
- **Custom stages** — Only super admins add them. A stage cannot be deleted while any customer is in it; move them out first or retire the stage. (`web/app/api/pipeline-stages/route.ts`, `[key]/route.ts`)
- **Customer form rules** — The web and phone use the same rules. Mobile: 10 digits starting 6–9, with +91 optional. Email uses zod's pattern. Empty is allowed because the fields are optional. (`shared/customer-rules.ts`)
- **Soft delete with Undo** — Customers, architects and vendors use soft delete with Undo. Only a super admin can set or clear `deletedAt`, through DELETE or through PATCH (Undo); anyone else gets 403. POs keep their `vendorId`, and vendor names are looked up on the server so a soft-deleted vendor still shows its name. (`web/app/api/customers/[id]/route.ts`, `architects/[id]/route.ts`, `vendors/[id]/route.ts`; `shared/purchase-order.ts`)
- **Old salesExecutiveId values** — Older quotes may hold a material-library id instead of a User.id. These are grouped under "Unassigned". (`shared/dashboard-metrics.ts`)
- **Unwired CRM metrics** — Show "Not tracked yet" for metrics with no backend, never a fake 0. (`shared/mock/crm.ts`)

### Chat, media & file storage (Garage)

- **Uploads go straight to Garage** — Uploads use a presigned PUT, so 100 MB videos never pass through Node. The database row is saved afterwards with the key. Keys must sit under the server-made prefix (`customers/<id>/`, `crm/<customerId>/`) and must exist (headObject). Type and size come from storage, not from the client. The caller must be signed in first, so a signed-out caller cannot probe which customer ids exist. (`web/app/api/customers/[id]/media/presign/route.ts`, `media/route.ts`, `messages/route.ts`, `messages/presign/route.ts`)
- **Forwarding shares files, so deletes count references** — Forwarding copies the file keys, not the bytes, so copies share objects. On delete, remove the row first, then delete a file only when no other message still uses it (`deleteKeyIfUnreferenced`). Gallery files are never shared, so they are deleted directly, best-effort after the row. (`web/app/api/customers/[id]/messages/[messageId]/route.ts`, `forward/route.ts`, `media/[mediaId]/route.ts`)
- **Delete for me vs. everyone** — Only the sender or a super admin can delete for everyone. Anyone else gets "me", which just hides the row and touches no files. (`web/app/api/customers/[id]/messages/[messageId]/route.ts`)
- **Removing one image from a message** — Validate the index and capture the key before calling splice, or the wrong image gets dropped. (`web/app/api/customers/[id]/messages/[messageId]/route.ts`)
- **@-mentions create tasks** — A mention in a chat message creates a follow-up task and a bell notification for that user, skipping self-mentions and system messages. If these fail, the message is not rolled back. (`web/app/api/customers/[id]/messages/route.ts`)
- **Presence** — A user counts as online if their row updated in the last 15 s. There is no sign-off, so recency is the only signal. (`web/app/api/customers/[id]/presence/route.ts`, `ONLINE_WINDOW_MS`)
- **File broker** — Gives permanent, login-gated links (`msg_`, `media_`, `att_`, `acc_`) and streams from the private bucket. It handles Range/206 itself, because Vercel Blob used to do this. Content-Disposition uses RFC 5987. It uses the stored content type, never a sniffed one. On abort it drops the Garage stream. Logs contain the ref and outcome only, never keys or URLs. (`web/app/api/files/[ref]/route.ts`)
- **Phone links** — The phone gets a 2-minute storage URL for voice notes and PDFs because its players cannot send the Bearer header (iOS drops it). (`web/app/api/mobile/voice/[id]/route.ts`, `web/app/api/mobile/file/route.ts`)

### Auth, users & roles

- **Three roles** — super-admin, admin and staff. These replace the 4-role set in CLAUDE.md. Permission summaries are a first pass; confirm before full RBAC. (`shared/constants/roles.ts`)
- **Sign-in errors** — Every failure gets one generic message, and unknown emails are throttled too. A new response is built each time because a response body can only be sent once. "inactive" users are refused; "invited" users become "active" on first sign-in. Emails are stored lowercase because sign-in lowercases the typed email. (`web/app/api/auth/sign-in/route.ts`; `web/app/api/users/route.ts`)
- **Mobile token** — The phone has no cookie jar, so it gets the token in the body and sends it as a Bearer header. Changing your password rotates the token and returns the new one to mobile. (`web/app/api/auth/sign-in/route.ts`, `change-password/route.ts`)
- **Session changes** — Deactivating a user bumps `sessionVersion`, which signs them out everywhere. A super admin's Set Password does not rotate the target's session; the forced-change flow handles it at their next sign-in. Only a Super Admin can create another Super Admin. Only a super admin may set `mustChangePassword` through PATCH; a user clears it by changing their password (`/api/auth/change-password`). (`web/app/api/users/[id]/route.ts`, `[id]/password/route.ts`, `users/route.ts`)
- **Password view** — Super admin only, and every view is audited. (`web/app/api/users/[id]/password/view/route.ts`)
- **Session endpoint** — Returns `{ user: null }`, not 401, because being signed out is a normal state. (`web/app/api/auth/session/route.ts`)
- **Client error endpoint** — Open without sign-in (errors can happen on the sign-in page), so it is rate-limited per IP and every field is capped. (`web/app/api/client-errors/route.ts`)
- **Tasks are enforced on the server** — Only a super admin sees all tasks, assigns to others or edits any task. Admin and staff see only their own tasks and can only toggle the status of tasks assigned to them. This is enforced in the query, not just by hiding buttons. (`web/app/api/tasks/route.ts`, `tasks/[id]/route.ts`)
- **requireUser on purpose** — Material Library, Panel Calc specs and the furniture and hardware price lists use requireUser because the quote builder's inline "+ Add" shortcuts must work for any signed-in user. Purchase prices are what The Furn pays vendors, so only admins may read or write them. (`web/app/api/material-items/route.ts`, `panel-calc-specs`, `pricing/furniture`, `pricing/hardware`, `pricing/purchase-furniture/route.ts`)
- **Quote delete is a recoverable bin** — Delete sets `Quote.deletedAt`/`deletedById`; nothing is erased and there is no permanent delete. Only admin and super admin may delete or restore (`QUOTE_BIN_ROLES`). A quote with a Requirement Order or a live purchase order can't be deleted (409): PO, packing and Requirement Order screens read details from their quote, so such a quote must be cancelled instead. Deleted quotes are left out of `GET /api/quotes` and every server reader (phone summary, phone search, live notifications); saving a deleted quote returns 409 until it is restored. The bin (`/quotes/deleted`) shows the last 30 days with "Show older". (`web/app/api/quotes/[id]/route.ts`, `web/app/api/quotes/[id]/restore/route.ts`, `backend/server/quote-bin.ts`)
- **Deleted quotes keep their numbers** — The quotes store also loads the numbers of deleted quotes (`/api/quotes/deleted?reservedOnly=1`) and counts them when it makes a new number or sub-quote letter, so restoring never clashes. If the oldest sibling is deleted, it is not renamed to (A). (`web/lib/store/quotes-store.ts`, `numbered`)
- **Notification read check** — The server checks ownership, so a guessed id cannot mark someone else's notification read. (`web/app/api/notifications/[id]/route.ts`)

### Pricing & quotes

- **Waterfall order** — Markup applies to raw cost first, then Special Discount applies to the marked-up figure. This order was confirmed with the business. Installation/freight marked "Included" adds 0; otherwise it is added as its own line before rounding. (`shared/quote-pricing.ts`, `quoteWaterfall`)
- **Auto Populate bakes in numbers** — Formulas ("W-36") become millimetres, and qty is multiplied by the Unit's Qty, so totals never multiply by Unit Qty again. A unit built by hand counts Qty times. (`shared/quote-pricing.ts`, `resolveLineItemDimensions`, `unitQtyFactor`)
- **Formula eval is whitelisted** — Formulas only use W/D/H, numbers and + − * / ( ), so a whitelist-filtered `Function` eval is safe. (`shared/quote-pricing.ts`, `formulaWorking`)
- **Carcass override** — The Carcass W/D/H/Qty override never resizes Shutter, Other Panel or Hardware, which stay on the Unit's dimensions. (`shared/quote-pricing.ts`, `carcassUnitFor`; `shared/mock/quote.ts`)
- **Manual rate override** — The override wins everywhere a rate is used, so row, group and quote totals never disagree. (`shared/quote-pricing.ts`, `effectiveFurnitureRate`)
- **Rates are never stored on templates** — Rates, and hardware brand, unit and article no., are looked up live from the price lists, so a price fix shows everywhere. (`shared/mock/unit-type.ts`, `shared/mock/cabinet-type.ts`)
- **Snapshots** — Cabinet Type components are copied into the Unit Type at attach time, not linked live. The same Cabinet Type can be attached more than once. (`shared/mock/unit-type.ts`, `UnitTypeCabinetTypeLink`)
- **Hardware key** — Article No. + Brand together are the unique key, because the same part from two brands is priced differently. Each item has one category. (`shared/mock/pricing-list.ts`, `HardwarePriceItem`)
- **Variant ID** — Letters, numbers and dashes only, stored uppercase, unique among live rows. The API tolerates a blank ID so legacy rows never block a save. (`shared/variant-id.ts`; `web/app/api/pricing/furniture/route.ts`)
- **Sub-quotes** — A repeat quote uses the oldest quote's number plus a letter, e.g. QT-020926-03(A). The old form without brackets is still read. Only the last sub-quote counts as the deal and carries revenue. (`shared/quote-number.ts`, `supersededSubQuoteIds`; `shared/dashboard-metrics.ts`)
- **Option price modes** — "live" follows the Final Offer Amount, "locked" is fixed, and no mode means a price typed by hand. (`shared/mock/quote.ts`, `priceMode`)
- **Import from drawing** — Claude reads the PDF and nothing is saved. One call takes 1–5 minutes (a 39-unit kitchen took 260 s), so the response is a keep-alive stream. Each read costs money, so there is a limit of 20 per person per hour. Cutlery tray = drawer width rounded down to 100, kept between 500 and 900. Widths are used exactly as drawn. (`web/app/api/quotes/import-drawing/route.ts`; `shared/drawing-import.ts`, `cutleryTray`)
- **Panel Calculator** — There is no seed data on purpose, because guessed dimensions would give wrong cuts. History saves the resolved dimensions so it stays correct if formulas change. Ticket numbers are never reused; the latest 5 are kept, and the unique index stops a number from being taken twice. (`shared/mock/panel-calc-spec.ts`; `shared/mock/panel-calc-history.ts`; `web/app/api/panel-calc-tickets/route.ts`)
- **Purchase Template** — Until it has been saved, it reads as a copy of the Quote Template. (`web/app/api/quote-template/route.ts`)

### Job status flow

- **Saved keys vs. labels** — The saved keys stay the same and only the labels changed: approved = Confirmed, in-procurement = Requirement Order, in-production = In Purchase. Installation is retired, but old quotes keep it. Notes saved under old names still count. (`shared/status.ts`)
- **Flow** — Moving forward by hand is one step at a time, and going back to any earlier step is allowed. Cancelled can be picked from any step (with a reason) and can be reopened. A company without its own factory (`ownFactory: false`) skips In Production. (`shared/status.ts`, `statusFlow`; `shared/mock/quote-template.ts`)
- **Orders move jobs forward only** — The first PO moves the job to In Purchase. With its own factory, the PI moves it to In Production and the PI dispatched moves it to Dispatched. With no factory, the PO dispatched moves it to Dispatched. Jobs that are cancelled, or already at or past that step, stay where they are. (`shared/status.ts`, `jobMoveFor`)

### Purchase orders

- **GST** — The company is in Gujarat. A vendor in the same state gets 9% SGST + 9% CGST; any other vendor gets 18% IGST. The company GSTIN is printed in the header because the Quote Template has no GST field. (`shared/purchase-order.ts`, `COMPANY_STATE`, `COMPANY_GST`)
- **PO numbers** — Format is `<running no>/<customer code>-<type code>-<id>`. The running number counts across every PO; the id counts within the same customer + type. Old-style numbers neither count nor clash. (`shared/purchase-order.ts`, `buildPoNumber`)
- **PO statuses** — Statuses are free text. Built-in keys keep working when renamed in settings. "delivered" shows as Dispatched. Old values are read through `LEGACY_STATUS` and nothing stored is rewritten. A deleted status still shows while an order uses it. "Delivery Done" triggers Invoice & Transport details. (`shared/purchase-order.ts`)
- **Delivery requirements** — A PO may start with no vendor and no PO number. Both are required before it can be marked Delivered (one comment says "Completed": may be outdated). Only one auto-created PO per quote. (`web/app/api/purchase-orders/route.ts`, `[id]/route.ts`)
- **Lines are replaced in a transaction** — Sending `lines` replaces all lines inside one transaction. (`web/app/api/purchase-orders/[id]/route.ts`)
- **Procurement merge** — Merging keeps typed stock and receipts. An item that is no longer required but has receipts stays at Req 0 so no bill is lost. A quote has only one procurement copy. (`shared/purchase-order.ts`, `mergeProcurement`; `web/app/api/procurement/route.ts`)
- **Pricing basis** — Panels are priced by area and hardware by piece. Only hardware takes a discount %. (`shared/purchase-order.ts`, `lineAmount`)

### Exports, notifications & misc

- **CSV safety** — Quote every cell and neutralise leading = + - @ tab and CR so Excel cannot run them as formulas. (`web/app/api/attendance/export/route.ts`, `csvCell`)
- **Live notifications** — Notifications are worked out from current data on each request, not stored. "Status changed" is guessed from a recent non-draft edit, because the audit API is super-admin only. The web and the phone share this feed. (`shared/notifications-feed.ts`)
- **Empty relatedTaskId** — `""` means "no linked task", so no consumer has to null-check. (`web/app/api/notifications/route.ts`)
- **No due date means never overdue** — A task without a due date is never overdue, because an empty date would otherwise sort before today. (`shared/dashboard-metrics.ts`)
- **Mock data with real meaning** — Architect site engineers are stored as JSON, not a table. Stage counts of 0 and a 10% simulated failure exist to exercise UI paths. Credits are placeholders until the real endpoint exists. (`shared/mock/architects.ts`, `shared/mock/pipeline.ts`, `shared/mock/credits.ts`)

---

## 3. Website pages, web/lib, service worker, config

### Auth, roles & security

- **No self sign-up** — Only the Super Admin creates accounts (Users > Invite). Passwords are set there or under Change Password. The old Sign Up form saved nothing, so people who used it to "reset" a password then couldn't sign in. Old links now land on Sign In. (`web/app/(auth)/sign-up/page.tsx`, `SignUpPage`)
- **Nav roles are only UX** — `roles` is an explicit whitelist; undefined means everyone sees it. Keep it in sync with the server-side redirect on each page. The nav filter is UX and the page guard is the security. (`web/lib/nav.ts`, `NavItem`)
- **Accounts is super-admin only** — The /accounts layout guards every page under it. (`web/app/(app)/accounts/layout.tsx`, `AccountsLayout`; `web/lib/nav.ts`)
- **Attendance reports scope** — Super admins see anyone that attendance or payroll covers. Everyone else sees only their own row: their Employee is resolved once, every filter is pinned to that id, and the dept/employee dropdowns don't render. (`web/app/(app)/attendance/reports/page.tsx`; `web/app/(app)/attendance/reports/[employeeId]/page.tsx`, `EmployeeAttendancePage`)
- **Task scoping is on the server** — The API already scopes tasks by role, so staff never receive tasks that aren't theirs. The client filter is only for the pill selector. `createdById` is filled server-side from the auth cookie, so the client payload type leaves it out. (`web/lib/store/tasks-store.ts`, `visibleTasks`, `createTask`)
- **Notifications scope** — The `userId` argument to `markAllRead` is ignored because the API scopes to the caller. It stays in the signature only for existing callers. (`web/lib/store/notifications-store.ts`, `markAllRead`)
- **Security audit 403 is expected** — Non-super-admins get 403. The store shows nothing instead of treating it as an error. (`web/lib/store/security-audit-store.ts`)
- **Material delete is gated only in the UI** — Permanent delete is Super Admin only, and the check sits in the UI layer. (`web/lib/store/material-spec-store.ts`, `deleteItem`)
- **Password actions wait for the server** — `inviteUser` waits because the server hashes the password and may refuse a duplicate email. `setPassword` waits for the real result, unlike the store's optimistic patches, because a failure must reach the caller. (`web/lib/store/users-store.ts`, `inviteUser`, `setPassword`)
- **Lead API keys** — The raw key is returned only once, from `createLeadApiKey`. (`web/lib/store/leads-store.ts`, `LeadApiKey`)
- **Security headers** — SAMEORIGIN blocks clickjacking. HSTS has no includeSubDomains, so other subdomains are unaffected. CSP is report-only for now; make it enforcing once the browser console is clean. (`web/next.config.ts`, `securityHeaders`)
- **Session hydration** — Before the first /api/auth/session reply, `getCurrentUser()` returns a `role:"no-role"` fallback, so role-gated UI stays hidden. `useSessionResolved` separates "still loading" from "confirmed logged out" so AuthGuard doesn't redirect on first render. `CURRENT_USER_ID` is a `let` on purpose: ES module bindings are live, so every importer reads the current value. (`web/lib/session.ts`, `getCurrentUser`, `useSessionResolved`, `CURRENT_USER_ID`)
- **Sign-in rate limit** — A 429 means too many attempts. The page shows the server's "try again in N minutes" message. (`web/app/(auth)/sign-in/page.tsx`)
- **Password manager hints** — The change-password form includes the account email so Chrome and Safari replace the saved password instead of filling in the old one. Sign-in uses `autoComplete="current-password"` for the same reason. (`web/app/(app)/account/change-password/page.tsx`; `web/app/(auth)/sign-in/page.tsx`)
- **API answers are never cached offline** — Every /api/* request is left out of the service-worker cache, so signed-in data (JSON and files) does not stay on the device. On sign-out the app tells the service worker (`clear-private`) to drop every cached page except the offline page files. Caching it would grow without limit (100 MB videos), keep private files on the device after sign-out, and keep serving deleted files. (`web/public/sw.js`)
- **Health probe** — /health is for Docker/Coolify. It has no auth, no DB access and no external calls. (`web/app/health/route.ts`)
- **Privacy page for Google Play** — The page is public, outside the (app) group. Play Console links to /privacy and /privacy#delete-account. Keep it in step with what the app collects (AndroidManifest.xml, Info.plist). (`web/app/privacy/page.tsx`)

### Accounts

- **Posted vs cancelled** — Report totals and groups use posted entries only. Cancelled entries appear only in the Daily list. Picking a payment account turns any report into that account's ledger. The ledger counts every posted entry of the account; the report filters only choose which lines are listed. (`web/app/(app)/accounts/reports/page.tsx`, `AccountReportsPage`)
- **Exact totals** — Sums are added in paise so totals stay exact. (`web/lib/accounts-export.ts`, `sum`)
- **Indian grouping in Excel** — A custom number format gives ₹1,23,45,678.00. (`web/lib/accounts-print.ts`, `INR_FORMAT`)
- **Accounts printing** — On screen the app shell is a fixed-height scroll box, which would clip the printout to one page. The print CSS prints only the page content, across as many sheets as needed. (`web/app/globals.css`, `accounts-print`)

### Attendance & payroll

- **One payroll engine** — The calendar, payroll dashboard, reports and CSV all take their numbers from the payroll engine, so they match. Employee records (schedule, weekly offs, hourly rate) feed all of them at once. (`web/app/(app)/attendance/calendar/page.tsx`; `web/app/(app)/attendance/payroll/page.tsx`; `web/app/(app)/attendance/employees/page.tsx`)
- **Present KPI ignores filters** — The Present count uses all rows, so it reflects everyone present whatever stat or source filter is active. (`web/app/(app)/attendance/page.tsx`)
- **Month-only controls** — Adjustments, the finalize control and the CSV appear only when the report covers exactly one calendar month. (`web/app/(app)/attendance/reports/[employeeId]/page.tsx`)
- **Shift comparison** — Check-in to check-out is compared with the shift's start to end, both as plain clock time. (`web/app/(app)/attendance/calendar/page.tsx`)
- **Calendar day colour thresholds** — A day is coloured for 5+ minutes over the fixed hours, 10+ minutes under, and 30+ minutes under. (`web/app/globals.css`, `--color-day-over`)

### Quotes & pricing

- **Quote numbers** — The format is QT-DDMMYY-NN, counted from the quotes that already carry that day's prefix. There is no persisted counter. Sub-quotes share a base number and count once. Two unsaved drafts can get the same number, so `uniqueQuoteNumber` bumps it to the next free suffix at save time. (`web/lib/store/quotes-store.ts`, `generateQuoteNumber`, `uniqueQuoteNumber`)
- **Sub-quotes** — A new or duplicated quote for a customer who already has quotes becomes a sub-quote (A, B, C...) of their oldest one. The oldest is renamed to (A) the first time. After Z, the plain number is kept. (`web/lib/store/quotes-store.ts`, `assignSubQuoteNumber`, `subQuoteNumbers`)
- **Requirement Order on status change** — An existing quote moving to In Purchase gets its Requirement Order (procurement's copy), once per quote. Duplicates, imports and undo are new ids, so they never trigger it. No PO is made automatically; lines go to POs through Send to PO. (May be outdated: the code checks `in-production`, and another line says In Procurement triggers the copy.) (`web/lib/store/quotes-store.ts`, `saveQuote`; `web/lib/purchase-order-auto.ts`, `createProcurementCopy`)
- **Editing a saved quote** — Saving asks for Remarks, which go to the quote's History with what changed. An edit that changed nothing saves nothing and asks nothing. (`web/app/(app)/quotes/new/page.tsx`)
- **What counts as a change** — UI-only state (`collapsed`, `autoPopulated`) is ignored. Row ids are ignored because Auto Populate makes new rows with new ids. Opening, folding or moving a unit is not a change. (`web/lib/quote-changes.ts`, `changedUnitId`; `web/app/(app)/procurement/[id]/page.tsx`)
- **Units undo** — Cmd/Ctrl+Z pops the previous units snapshot and re-saves, so the stored state matches the screen. Inside text and number inputs, the browser's own undo wins. (`web/app/(app)/quotes/new/page.tsx`, `unitsHistory`)
- **Finish Options are frozen** — An option is added only with Add Option, at that moment's price, and its price never changes afterwards. Changing the quote's Product Type never changes the Product Type of existing options. (`web/app/(app)/quotes/new/page.tsx`)
- **Shutter Finish is the source of truth** — The Material Specification's Shutter Finish sets the External Colour of every Shutter row in every unit and cabinet, and takes the price-list rate for the new combination. (`web/lib/quote-pricing.ts`, `ShutterFinishOverrides`; `web/lib/auto-populate.ts`, `autoPopulateCabinets`)
- **Aluminium Profile shutters are untouched** — They come as a complete pre-made unit, so a Shutter Finish change must never alter them. (`web/lib/quote-pricing.ts`, `isAluminiumProfileRawMaterial`)
- **Unit Qty counts once** — Auto-populated lines already hold the unit's Qty, so it counts once. Hand-built lines count Qty times. (`web/lib/purchase-order-from-quote.ts`, `unitQtyFactor`)
- **Auto Populate rules** — Older Unit Type templates stored only `hardwareItemId`, so missing fields are backfilled from the Hardware Price List. Accessory-only Unit Types with no cabinet links still produce one empty-carcass cabinet so pricing renders. External Finish, Other Panel and Hardware are unit-wide and attach to the first cabinet only. (`web/lib/auto-populate.ts`, `cloneHardware`, `autoPopulateCabinets`)
- **Import overwrites by id** — Quote import overwrites quotes with the same id. It is a restore/merge, not a diff-import. (`web/app/(app)/quotes/page.tsx`)
- **Duplicate pricing guard** — A Thickness + Type + Internal + External combination may be priced only once. Duplicate and import paths add a -2, -3 suffix to a Variant ID that is already used instead of failing. (`web/lib/store/pricing-list-store.ts`, `findDuplicateFurniture`; `web/lib/store/purchase-furniture-store.ts`)
- **Templates tab query keys** — Material Spec and Pricing List both use the "view" query key. Carrying one tab's value into another crashes it, so params start clean on each tab switch. (`web/app/(app)/templates/page.tsx`)
- **Own-factory setting** — Without a factory, the order stops at the Purchase Order (the vendor makes it). Production Planning and Manufacturing are hidden, and a job goes In Purchase → Dispatched. (`web/app/(app)/templates/page.tsx`; `web/lib/store/quote-template-store.ts`, `useOwnFactory`)

### Quote PDF & exports

- **SET header uses the unit's size** — The SET header row shows the unit's own W/D/H, not the first cabinet's carcass. A cabinet can be overridden (for example, two 915 mm halves inside an 1880 mm bed unit). (`web/app/quotes/[id]/pdf/page.tsx`, `headerRow`)
- **Row order and numbering** — Rows are numbered once per unit. All carcass rows come first, then external finishes, panels and hardware, combined across cabinets. This matches how the team reads a quote. A cabinet with no Cabinet Type gets no row. (`web/app/quotes/[id]/pdf/page.tsx`, `carcassRows`)
- **External Finish text** — External Finish prints the Description of the price row (Variant ID) that matches the four shutter finish materials. Without a match, it prints the External Colour's description. (`web/app/quotes/[id]/pdf/page.tsx`, `shutterVariantDescription`)
- **Puppeteer ready flag** — The server-side PDF route waits for `data-pdf-ready` so it never captures the page before the stores hydrate. (`web/app/quotes/[id]/pdf/page.tsx`)
- **Desktop print vs mobile jsPDF** — Desktop uses the browser's print engine, which honours `break-inside: avoid` and never splits rows. Mobile Safari and the PWA can't reliably Save as PDF from print, so mobile falls back to jsPDF. The file name comes from `document.title`, and a 2 s timeout restores the title in case `afterprint` doesn't fire. (`web/app/quotes/[id]/pdf/page.tsx`, `printWithFilename`)
- **Print CSS history** — A fixed 960px print width was tried to stop phones from using the mobile viewport. It backfired: text was cropped and an extra trailing page appeared. Don't reintroduce it. `@page` shrinks Chrome's ~1 inch default margin; the browser's own header/footer text can't be removed from CSS. (`web/app/globals.css`)
- **Export zip format** — The 3-file Export_<QuoteNo>.zip matches the business's existing external format. The same hardware line across cabinets collapses into one row with summed qty and an "xN" suffix. An unresolved formula (for example "H/450") counts as qty 1. (`web/lib/quote-export-zip.ts`, `hardwareRows`)

### Requirement Orders, POs, PIs & Work Orders

- **Job status follows orders, forward only** — The first PO for a job moves it to In Purchase. With an own factory, a PI made from one of the job's POs moves it to In Production. It becomes Dispatched once the Requirement Order is Full Complete and every PO line is on a Dispatched PI. Without a factory, it becomes Dispatched once the Requirement Order is Full and every PO is Dispatched. A PO status change no longer runs this; a PI status change still does. Cancelled or completed jobs, and jobs already at or past the step, are left alone. (`web/lib/job-flow.ts`, `advanceJobFromOrder`; `web/lib/store/purchase-orders-store.ts`)
- **Requirement Order progress** — A Send-to-PO PO lists its lines. An older PO with no list holds every line. Deleting a PO frees its lines. Proforma Invoices never count. No Requirement Order, or one with nothing sendable, counts as complete for job flow. (`web/lib/requirement-progress.ts`; `web/lib/job-flow.ts`)
- **Requirement Order number** — The format is RO-DDMMYY-NN, from the day the copy was made (India time) and its order that day. It is computed, not stored, which is safe because copies are never deleted. (`web/lib/store/procurement-store.ts`, `ProcurementQuote`)
- **Send to PI line keys** — A PI line keeps its PO line's `lineKey`. An older whole-PO PI (no matching keys) holds the whole PO. A PO is done only when every line is on a PI and every one of those PIs is Dispatched. (`web/lib/pi-progress.ts`, `piProgress`, `poDoneByPis`)
- **PI colours from the PO** — A PI fills only its empty colours from its source PO and never changes what it already has. Rows prefixed s- are Secondary and p- are Primary; older unprefixed rows with colours count as Primary. (`web/lib/pi-progress.ts`, `withPoColours`)
- **Work Orders** — An older PI that is In Production or further has one implicit Work Order (id "") holding every line, with its data on the PI. Giving it a status turns it into a real Work Order. The number format is PWO-DDMMYY-<code>-NN, counted per day and product type code. (`web/lib/pi-progress.ts`, `workOrdersOf`, `withWorkOrder`, `nextWorkOrderNo`)
- **PO from a quote** — Row qty is multiplied by unit qty so the PO agrees with the quote. Rate starts at 0 and is typed by hand. The Design column starts blank. Purchase finishes start blank and are picked from the Purchase Material Library, not copied from sales colours. (`web/lib/purchase-order-from-quote.ts`, `buildPoFromQuote`)
- **Cabinet Auto Populate on a PO** — It only resizes existing carcass rows (width, height, qty, sq.ft) and never adds or removes rows. Everything typed on a row is kept. Older POs didn't store cabinet type or unit qty, so these are read back from the quote by cabinet order. (`web/lib/purchase-order-from-quote.ts`, `recalcCarcass`, `quoteCabinetInfo`)
- **Purchase rates and vendors** — The rate comes from the Purchase Furniture Price List only when all match fields agree; hardware never matches. A hand-typed rate is kept unless the row's fields change. When the vendor changes, rows without their own vendor are re-rated, and a row with no price for that vendor goes to 0 (highlighted) instead of keeping the old rate. (`web/lib/purchase-order-rate.ts`, `applyPurchaseRates`)
- **POs are not optimistic** — A PO is a snapshot, so writes wait for the server. Status is always "pending" on create. job-flow is imported lazily to avoid an import cycle with the quotes store. (`web/lib/store/purchase-orders-store.ts`)
- **Excel import adds rows** — Import adds the file's rows after the existing ones. On Rate Pending, it fills the Rate of listed rows matched by Row ID. Export with an empty tab doubles as the import template. (`web/lib/po-lines-excel.ts`)
- **Hardware Product Ledger** — Order Qty = Qty − Stock Qty, and Balance Qty = Order Qty − Received Qty. Neither goes below 0. (`web/lib/purchase-order-export.ts`, `LedgerItem`)
- **Packing slip number** — It is the PI number with PS in front plus (A), (B)... per Transport row, for example PS-171026-KT-01(A). (`web/lib/purchase-order-export.ts`, `psLabel`)
- **Edge band side names** — Sides saved as Top/Bottom/LH/RH read as Width-1/Width-2/Height-1/Height-2. (`web/lib/purchase-order-export.ts`)
- **Cell colours need ExcelJS** — The plain writer can't colour cells. Highlighted and proforma cut-list files use ExcelJS instead. (`web/lib/purchase-order-export.ts`, `downloadCutListColoured`)
- **Proforma cut list sort** — Sorted by material, then thickness, then external colour, then internal colour. (`web/lib/purchase-order-export.ts`)
- **All components print** — The "Components visible" tick was removed, so every cabinet prints its components, even one that was unticked before. (`web/app/purchase-orders/[id]/pdf/page.tsx`)
- **Order Tracker rows** — Rows with "Highlight in Order Tracker" ticked are yellow. A PO past its Approx Delivery Date that is not Completed or Delivered has red text. (`web/lib/order-tracker-export.ts`, `downloadOrderTracker`)
- **Panel spec matching** — A spec with no size or no brand fits anything. The best fit has the most matching sizes first, then an exact brand match. Width is not part of a spec. (`web/lib/panel-spec-match.ts`, `findPanelSpec`)
- **Cut list optimiser** — It makes one greedy pass with guillotine cuts and kerf between pieces. Add more passes if waste matters. Sheet grain runs along its length, so a "v" grain piece is always rotated and an "h" piece never is. (`web/lib/cutlist.ts`)

### Stores, sync & data safety

- **Never overwrite with sample data** — Bulk-PUT stores drop saves until the first successful GET (`markLoaded`). Otherwise a tab showing mock rows, or one whose load failed, would replace the real table. An empty list is sent with `?allowEmpty=1` only after loading. 4xx errors are not retried. When retries run out, a "NOT saved" toast appears. (`web/lib/store/api-sync.ts`, `makeDebouncedPut`; `material-spec-store.ts`, `panel-calc-spec-store.ts`, `pricing-list-store.ts`)
- **Customers refresh** — A fetch that overlaps a write is dropped so it can't revert an optimistic edit. There is no 6 s poll any more, because it fetched forever per tab. The list refreshes on tab or window focus, at most once per 10 s. (`web/lib/store/customers-store.ts`, `pendingWrites`, `MIN_GAP_MS`)
- **Chat polling** — Messages poll every 4 s instead of using a websocket. The typing ping is debounced with an automatic stop after 3 s. The presence heartbeat is 10 s so it doesn't race the typing reset. (`web/lib/store/customer-messages-store.ts`, `POLL_MS`; `web/lib/store/chat-presence-store.ts`)
- **Panel Calculator tickets** — Each save and delete is its own request, so two people saving at once don't overwrite each other. The server keeps the latest 5. (`web/lib/store/panel-calc-ticket-store.ts`)
- **Stage ticks** — Ticks are saved on the customer (`completedStages`) so web and phone agree. Old browser-only ticks were not carried over. A tick belongs to one stage. (`web/lib/store/stage-completion-store.ts`)
- **Virtual notification read state** — Read state for live-computed notifications is kept per device in localStorage. Move it to a DB table if it must follow the user across devices. (`web/lib/store/virtual-read-store.ts`)
- **Notification toasts** — Toasts appear only after `seenIds` is primed, so the whole backlog doesn't pop up on page load. (`web/lib/store/notifications-store.ts`)
- **Deleted defaults stay deleted** — `seedDefaults` matches by name, deleted entries included. (`web/lib/store/material-spec-store.ts`, `seedDefaults`)
- **Duplicating a Unit Type** — Link ids are regenerated and components' `sourceLinkId` is remapped, or copies would point at the original's links. Cabinet type components also get fresh ids. (`web/lib/store/unit-type-store.ts`; `web/lib/store/cabinet-type-store.ts`, `duplicateCabinetType`)
- **Quote template loaded state** — GET returns null until settings are first saved, so "loaded" means the request succeeded. (`web/lib/store/quote-template-store.ts`)
- **Architect field** — Older customers may still have `architectId` only in the client-side profile overrides, which is read as a fallback. The real PATCH is still a TODO. (May be outdated.) (`web/lib/store/customers-store.ts`; `web/lib/store/customer-profile-overrides-store.ts`)
- **Warm the architects store** — CRM loads the architects store early so the Architect name doesn't lag several seconds when a customer panel opens. (`web/app/(app)/crm/page.tsx`)
- **Client error reporting** — Network drops, aborts, cross-origin and extension noise are ignored. A repeating error is sent once per 10 s unless a user-visible code is passed. Server-render errors from client components aren't notified twice, because the browser reports them itself. (`web/lib/report-client-error.ts`, `reportClientError`; `web/instrumentation.ts`)

### Uploads & storage

- **Presigned PUT to Garage** — Upload goes straight from the browser to Garage, bypassing the serverless body cap so 20 MB files work. A link lives about 2 minutes, so a fresh one is minted per upload and re-minted once on rejection. Garage answers an expired link with 400 "Date is too old" (S3 uses 403). The Content-Type must match the signed one. XHR is used because fetch can't report upload progress. (`web/lib/upload-to-storage.ts`, `uploadToStorage`; `web/lib/store/customer-messages-store.ts`, `uploadFile`)
- **Customer media** — Files used to be blob: URLs that died on reload, so galleries downloaded only some items. Upload is now real, client-direct and permanent. The comment names Vercel Blob. (May be outdated: storage is now Garage.) (`web/lib/store/customer-media-store.ts`, `addFile`)

### Offline, PWA & service worker

- **Hand-rolled service worker** — next-pwa is Webpack-only and can't run under Next 16 Turbopack. Page loads are network first. Only a real network failure falls back to the stale cached page. Gateway errors (502/503/504, Cloudflare 52x/530) or no answer within 15 s go to /offline. A plain 500 is the app's own error page. /api/ requests are left to the browser. (`web/public/sw.js`, `DOWN_STATUSES`, `NAV_TIMEOUT_MS`)
- **Offline page has no Next.js dependency** — It is precached, so it is plain HTML plus public/offline-game.js, passed to React as raw HTML so hydration never redraws it. The script polls a unique URL every 15 s to detect the server coming back. (`web/app/offline/page.tsx`; `web/public/offline-game.js`)
- **PWA install prompt** — Only real Safari can install on iOS; Chrome, Firefox and Edge on iOS report "Safari" but can't. `getSnapshot` must return a stable object or React throws or loops. The menu item bypasses the 30-day dismiss cooldown. (`web/lib/store/pwa-install-store.ts`)
- **Maskable icon padding** — The maskable icon pads the glyph so Android's circular crop doesn't clip it. (`web/scripts/generate-pwa-icons.mjs`)

### Fonts, theme & CSS

- **Fonts are local files** — No font is fetched from Google, so a slow or blocked fonts.gstatic.com can't break a deploy. global-error.tsx replaces the root layout, so it must set the fonts itself. (`web/app/app-fonts.ts`)
- **Manrope for every digit** — A unicode-range face covering only digits and ₹ sits in front of every font. `adjustFontFallback: false` is required, or the fallback would cover every character. The fonts have no bold file, so PDF title bars are thickened with an outline. (`web/app/app-fonts.ts`, `manropeDigits`; `web/app/globals.css`)
- **Runtime palette** — Colour tokens are plain theme variables so the Colour Palette can override them at runtime. The palette is saved only in this browser and applies only in light mode. PDF pages take only the PDF colours. (`web/app/globals.css`; `web/lib/palette.ts`, `applyPdfColours`; `web/lib/theme.ts`)
- **Primary colour mismatch** — Primary is now a tonal scale of #288AB8 (cyan), which differs from CLAUDE.md's #7539FF. (May be outdated.) (`web/app/globals.css`; `web/lib/order-tracker-export.ts`, `BRAND`)
- **Secondary is not shadcn's secondary** — `--color-secondary` is deliberately not aliased to shadcn's `--secondary`. Brand secondary is an accent; muted buttons use `--shadcn-muted-btn`. (`web/app/globals.css`)
- **iOS input zoom fix** — iOS Safari zooms into inputs under 16px, so touch breakpoints enforce a 16px floor. (`web/app/globals.css`)
- **Onsite Marking colour** — Onsite Marking is brown, the one hue no other stage uses. (`web/app/globals.css`, `--color-brown`)

### Build & routing

- **Env loading at the repo root** — Next.js loads env files from web/ (there are none), so `.env.local` is force-reloaded from the repo root. Real environment variables (Coolify) always win. Turbopack's root is the repo root because backend/ and shared/ sit next to web/. (`web/next.config.ts`)
- **Suspense for useSearchParams** — `useSearchParams` needs a Suspense boundary for the production prerender. (`web/app/(app)/admin/logs/page.tsx`)

---

## 4. Website components

### Accounts

- **Closing balance formula**: For each payment account, closing = opening + income − expense + transfers in − transfers out. (`web/components/accounts/balances-table.tsx`, `BalancesTable`)
- **Cancelled entries stay visible**: A cancelled entry stays on the list, struck through, but is not counted in the totals. (`web/components/accounts/entries-table.tsx`, `EntriesTable`)
- **Account Head pick encoding**: The merged "Account Head" dropdown stores one value: `h:<headId>`, `p:<partyType>:<partyId>`, or `n:<typed name>`. (`web/components/accounts/entry-form-dialog.tsx`, `headPick`)
- **Editing never drops old data**: An entry's head or payment mode stays pickable after it is deactivated or renamed, so an edit does not force a change. An old entry that has both a head and a party keeps both. A head of the other type is cleared when the type changes, but a party fits both income and expense. (`web/components/accounts/entry-form-dialog.tsx`, `headOptions`, `choose`)
- **Transfers have no head or party**: The head and party fields are blanked when an entry is a transfer. (`web/components/accounts/entry-form-dialog.tsx`)
- **Deactivate, never delete**: Heads, payment modes and payment accounts can be deactivated but not deleted, so reports on old entries keep their names. (`web/components/accounts/heads-manager.tsx`, `HeadsManager`; `payment-accounts-manager.tsx`)
- **Ledger balances ignore filters**: `shown` only limits which ledger lines are listed. Opening, running and closing balances always count every entry. (`web/components/accounts/ledger-table.tsx`, `LedgerTable`)
- **Export letterhead source**: The Accounts Excel/PDF export uses the company letterhead from Templates > Quote Template > Branding. (`web/components/accounts/export-buttons.tsx`, `ExportButtons`)

### Error logging & resilience

- **Error detail race guard**: The error detail is keyed by the fingerprint it was loaded for, and a reply from an older search is dropped, so a slow answer never shows under another row. (`web/components/admin/error-logs.tsx`, `ErrorLogs`)
- **Global error capture at module load**: Errors outside React rendering (handlers, timers, unhandled promises, hydration mismatches) go to the error log. The listener is added when the module loads, not in an effect, so errors during the first hydration are caught too. (`web/components/providers.tsx`)
- **Where errors are saved**: Server errors arrive with a digest and are already saved by `instrumentation.ts`. Browser errors are reported from the error screen. Either way the user sees a code to pass on. (`web/components/shared/error-screen.tsx`, `ErrorScreen`)
- **Unknown notification types must not crash**: A notification type this build doesn't know (for example after a release rollback) falls back to a default style. (`web/components/layout/use-notification-rows.ts`, `useNotificationRows`)
- **One source for notifications**: The bell panel and the dashboard card use the same hook so both show the same items and read state. Saved and live-computed notifications are merged into one timeline. (`web/components/layout/use-notification-rows.ts`, `useNotificationRows`)
- **Service worker is production-only and silent**: `public/sw.js` is registered only in production, because there is nothing useful to cache from a dev server. A failed registration is not shown, since offline support is a nice-to-have. (`web/components/pwa/service-worker-register.tsx`, `ServiceWorkerRegister`)

### Auth, roles & security

- **No self sign-up**: Only the Super Admin creates accounts (Users > Invite). (`web/components/auth/auth-shell.tsx`)
- **Password reset goes through the Super Admin**: The business confirmed this as the permanent design. There is no reset-email system, so the dialog points the user to their admin. (`web/components/auth/forgot-password-dialog.tsx`, `ForgotPasswordDialog`)
- **AuthGuard is not the security boundary**: The API routes enforce access by checking the session cookie on the server. AuthGuard only redirects signed-out visitors to /sign-in, and sends a user whose `mustChangePassword` is set to /account/change-password (as the phone app does). The print pages outside the app shell (quote PDF, PO PDF, box stickers) wrap themselves in AuthGuard. (`web/components/layout/auth-guard.tsx`, `AuthGuard`)
- **Customer delete gate**: The delete icon shows for everyone. The real check is inside `openDelete()`, and anyone who is not a Super Admin gets a toast saying they can't delete. (`web/components/crm/pipeline/customer-panel/customer-panel.tsx`)
- **Task assignment rule**: Only a Super Admin can assign a task to someone else. Everyone else's assignee is locked to themselves. The API enforces the same rule; the UI repeats it so the error path never fires. (`web/components/crm/tasks/task-form-dialog.tsx`, `canAssignOthers`)
- **Task visibility**: Only a Super Admin sees everyone's tasks. Admin and staff see only their own. The API enforces this; the flag only mirrors it in the UI. (`web/components/crm/tasks/tasks-tab.tsx`, `canSeeAll`)
- **Role changes are Super Admin only**: The server refuses role changes from anyone else, so other users see a plain badge. An older TODO in the same file says the gate is still missing (may be outdated). (`web/components/users/role-cell.tsx`, `RoleCell`)
- **Separate dialogs for audit trails**: Rename/re-email, role changes and password changes each have their own dialog, so each audit entry records exactly what changed. (`web/components/users/edit-user-dialog.tsx`, `EditUserDialog`)
- **Password reveal is audited**: Only a Super Admin can reveal a password. It is fetched on demand, each reveal is audited on the server, and a second click hides it. (`web/components/users/password-cell.tsx`, `PasswordCell`)
- **No browser autofill for others' passwords**: Password fields set `autoComplete="off"` so the admin's browser does not save or suggest another person's password. (`web/components/users/password-fields.tsx`, `PasswordFields`)
- **Password actions get the loudest styling**: Password changes can hand over control of an account, so they are highlighted in a last-20 security feed. Other entries are routine membership admin. (`web/components/users/security-audit-list.tsx`, `SecurityAuditList`)
- **Attendance photos come through a broker**: Photos load through `/api/files/att_<recordId>`, which streams them from private storage to the owner or a Super Admin only. (`web/components/attendance/admin-photo-thumb.tsx`, `AdminPhotoThumb`)
- **Lead API keys are shown once**: The Super Admin creates and revokes the keys used on POST /api/leads. A new key is shown once, and Modusys keeps only its hash (docs/LEADS_PLAN.md L6). (`web/components/crm/leads/lead-api-keys.tsx`, `LeadApiKeys`)

### Attendance & IST

- **GPS never blocks check-in**: Location starts in parallel with the camera and is best-effort. The selfie alone is enough to check in, and reverse-geocoding falls back to raw coordinates (edge cases 3 and 4). (`web/components/attendance/my-attendance-widget.tsx`, `startLocation`)
- **Selfie is the consent**: Taking and submitting the selfie counts as photo consent. There is no separate checkbox. (`web/components/attendance/my-attendance-widget.tsx`)
- **Camera stream binding order**: The MediaStream is attached to `<video>` in an effect, after the element mounts. Attaching it inside `start()` caused a black preview because the video element did not exist yet. (`web/components/attendance/photo-capture.tsx`)
- **Lead dates in IST; stale rule**: Lead dates show in Asia/Kolkata as DD/MM/YYYY. A lead is stale when it has been at New for more than 24 hours. (`web/components/crm/leads/lead-format.ts`, `isStale`)
- **Day grouping uses local time**: Manufacturing history groups ticks by the local day, so an evening tick in India counts for that day, not the next UTC day. (`web/components/purchase-orders/mfg-history-dialog.tsx`, `dayOf`)
- **Time corrections**: A Super Admin can set or fix one day's check-in/out in IST. An employee can request a fix instead. The notification stores the calendar day in `relatedTaskId` and opens that day. (`web/components/payroll/attendance-time-dialogs.tsx`, `EditTimesDialog`, `RequestFixButton`; `web/components/layout/use-notification-rows.ts`)

### Payroll

- **Day colour thresholds**: A day box is olive when the employee worked 5+ minutes over the fixed hours, orange at 10+ minutes under, and red at 30+ minutes under. (`web/components/payroll/calendar-day-cell.tsx`)
- **No defaults for new employees**: Nothing is pre-filled; a Super Admin enters every schedule and pay value. (`web/components/payroll/employee-form-dialog.tsx`, `EmployeeFormDialog`)
- **Monthly salary to hourly rate**: With a monthly salary, the hourly rate follows each month's working days, leaving out Sundays, weekly offs and holidays, so full attendance pays the full salary. (`web/components/payroll/employee-form-dialog.tsx`)
- **Required hours auto-calc**: Required daily hours follow end − start − break whenever one of those changes, but the field stays editable. (`web/components/payroll/employee-form-dialog.tsx`, `recalcRequired`)
- **Time stored as 24-hour text**: The time field reads and writes "HH:MM" in 24-hour form, so it shows the same whatever the browser locale. (`web/components/payroll/employee-form-dialog.tsx`, `TimeField`)
- **Paisa rounding**: Each day is rounded to the paisa, and the leftover paisa goes on the biggest day, so the column adds up exactly to the Payroll row total. Real and edited earnings are rounded the same way. (`web/components/payroll/employee-history-dialog.tsx`, `roundedColumn`)
- **Which times pay is counted on**: In/Out are the pay times (the edited time if edited). Only approved overtime is paid. Typing the real time back, or clearing the edit, removes the edit. (`web/components/payroll/employee-history-dialog.tsx`, `printSalaryReport`, `TimeCell`)
- **Final Payable**: Month additions and deductions are not tied to a day, so they join at the footer, and the result is the Payroll row's Final Payable. Adjustments are locked while the month is finalized. (`web/components/payroll/employee-history-dialog.tsx`; `payroll-actions.tsx`, `AdjustmentsPanel`)

### CRM: leads, pipeline, customers, architects

- **Lead reports**: Reports are built from the lead history, in IST, and counts start on the Leads go-live day (docs/LEADS_PLAN.md L7). (`web/components/crm/leads/lead-reports.tsx`)
- **Lead status rules**: Moving a lead to Lost requires a reason. Advance Paid is the point where the lead moves to Tickets. (`web/components/crm/leads/leads-tab.tsx`)
- **All pipeline stages are always shown**: The "Show closed stages" toggle was removed because the team wants the full board, so no lead disappears. A stage filter overrides clustering and shows only that stage. (`web/components/crm/pipeline/kanban-board.tsx`)
- **Custom stage typing**: Custom stage keys are runtime strings, cast to the hardcoded `PipelineStage` union until v2 widens it. (`web/components/crm/pipeline/kanban-board.tsx`)
- **Board scroll lives on the row**: Horizontal scroll is on the board row, not `<main>`. On `<main>` it stretched the page wrapper and pushed the KPI cards and header off-screen. (`web/components/crm/pipeline/kanban-board.tsx`)
- **touch-pan-y on draggable cards**: Pipeline and task cards only move between columns and are never reordered vertically, so native vertical panning stays on. `touch-none` blocked scrolling the column list on touch screens. (`web/components/crm/pipeline/customer-card.tsx`; `web/components/crm/tasks/task-card.tsx`)
- **Deep-link stage filter is read once**: `/crm?stage=...` pre-filters on load only; after that the toolbar filter takes over. (`web/components/crm/pipeline/pipeline-tab.tsx`)
- **Duplicate names flagged, no merge tool**: Architects (and users) with identical names are flagged so an admin can clean them up by hand. By business decision, no merge tool was built. (`web/components/architects/architects-table.tsx`; `web/components/users/users-table.tsx`)
- **Architect CSV name parsing**: Partners and site engineers in the CSV are free-text names separated by "; ". The last word is split off as the last name, the same rule used for the earlier backfill. Mobile always comes back blank from the CSV. (`web/components/architects/architects-csv-panel.tsx`, `parsePersonName`)
- **One mobile schema for all architect contacts**: The architect, partners and site engineers share one mobile schema so their validation cannot drift. (`web/components/architects/architect-form-dialog.tsx`, `optionalMobile`)
- **Customer mobile rules are shared with the phone app**: The web form uses `shared/customer-rules.ts`. (`web/components/customers/customer-form-dialog.tsx`)
- **Edit form must prefill from the raw record**: `getCustomerProfile` invents mock values for blank fields. Prefilling from it would save made-up data back to the database, so the form reads the raw customer. (`web/components/customers/customer-form-dialog.tsx`, `prefillValues`)
- **Reset effect keyed on primitives**: The prefill effect depends on `open` and the customer id. Object dependencies change on every 6-second customers poll and used to wipe what the user was typing. (`web/components/customers/customer-form-dialog.tsx`)
- **SR No is a preview**: In Add mode the SR No is only a preview; the server assigns the real number on save. (`web/components/customers/customer-form-dialog.tsx`, `srNo`)
- **Architect select is controlled**: The architects list may still be loading when the form opens, and an uncontrolled select would lose the saved architect. (`web/components/customers/customer-form-dialog.tsx`)
- **Edit metadata is client-only**: Who/when edit metadata stays in the browser because there is no DB column for it. (`web/components/customers/customers-table.tsx`; `customer-panel.tsx`)
- **Legacy profile field names**: `FIELD_MAP` maps the editor's keys to real Customer columns; "area" and "phone" are legacy overlay names. (`web/components/crm/pipeline/customer-panel/details-section.tsx`, `FIELD_MAP`)
- **Simulated customer fetch**: The panel uses a brief simulated fetch over synchronous mock data, as the place where a real API call would go (Phase B2) (may be outdated). (`web/components/crm/pipeline/customer-panel/customer-panel.tsx`)
- **Customer brings its architect into a quote**: Picking a customer sets the quote's architect from the customer. A customer without one leaves the quote's architect unchanged. (`web/components/quotes/create/client-details-section.tsx`)
- **User picker reads live users**: The picker uses users-store (`/api/users`), so a newly invited user can be picked without a refresh. (`web/components/crm/tasks/user-picker.tsx`, `UserPicker`)
- **Assignment popup once per session**: The new-assignment popup shows once per browser session. Its chime is a low-volume WebAudio beep, and audio errors must not break the popup. (`web/components/crm/tasks/assignment-greeter.tsx`, `playChime`)

### Customer chat & media

- **Escape key layering**: The lightbox and message handlers listen in the capture phase and call `stopImmediatePropagation`. Otherwise the customer panel Sheet's own Escape handler closes everything at once. (`web/components/crm/pipeline/customer-panel/media-lightbox.tsx`; `message-bubble.tsx`)
- **Blob URL revoke timing**: Staged image URLs are revoked only in `removePending()` and on Send. A `useEffect` cleanup revoked the first image's URL when a second was added, which broke its preview. The store makes its own URLs for the optimistic message, so revoking ours on Send is safe. (`web/components/crm/pipeline/customer-panel/message-input.tsx`)
- **Lightbox indexes uploaded items only**: Index into the done-items array, not the mixed filtered list, or clicking next to an upload in progress opens the wrong media. (`web/components/crm/pipeline/customer-panel/media-gallery.tsx`, `viewableItems`)
- **Reply lookup uses the full thread**: `messagesById` uses the full thread, not the starred filter, so a reply still finds its original message. (`web/components/crm/pipeline/customer-panel/activity-feed.tsx`)
- **Seen status is aggregate**: A message counts as seen once any other user's `lastReadAt` is at or after it, using `useReadSummary` instead of a fetch per message. Hooks must run before the "system" early return. (`web/components/crm/pipeline/customer-panel/message-bubble.tsx`)
- **Mentions are plain text**: Messages are stored as plain strings, and "@Name" is matched against the user list when rendering. In the sender's own (inverted) bubble, mentions must not use text-primary or they disappear on the purple background. (`web/components/crm/pipeline/customer-panel/message-text.tsx`, `MessageText`)

### Dashboard

- **Stale quote rule**: Only Draft and Approved quotes are flagged as stale. They turn amber at 30+ days untouched and red at 40+ days. (`web/components/dashboard/stale-quotes-panel.tsx`, `STALE_STATUSES`)
- **Birthday month format**: Customers and Architects store `birthdayMonth` as a full month name, which is mapped back to 0–11 for date math. (`web/components/dashboard/upcoming-birthdays-panel.tsx`)
- **Client-only widgets render after mount**: LiveClock and the PWA install prompt render nothing until mounted to avoid hydration mismatches. The "Install App" menu item can reopen the prompt and skip the 30-day dismiss cooldown. (`web/components/dashboard/live-clock.tsx`; `web/components/pwa/pwa-install-prompt.tsx`)

### App-wide UI behaviour

- **Arrow keys do nothing in number fields**: Up/Down would change values by 1 by accident (W 333 becomes 334), so they are disabled in every number field. (`web/components/layout/no-number-arrows.tsx`, `NoNumberArrows`)
- **Two bells, one switch**: The sidebar bell (desktop) and top-bar bell (phone/tablet) share one open state. Only the bell on screen may toggle it, or the hidden one treats the click as "outside" and closes the panel. (`web/components/layout/notification-panel.tsx`)
- **Ctrl/Cmd+K on one search only**: Only the sidebar search listens for the shortcut; the mobile top bar also mounts one, which would open a second dialog. (`web/components/layout/global-search.tsx`)
- **Resizable table safeguards**: Columns are never narrower than 48 px, because a 0 px column wraps text one letter per line. Saved widths are cleared when React reuses a `<table>` for different headings. Tables with `data-no-resize`, their own resize handles, or `useColumnOrder` headings are left alone. (`web/components/layout/resizable-tables.tsx`)
- **Palette is light-mode only**: A saved Colour Palette applies only in light mode, and it is saved in this browser only. (`web/components/layout/palette-applier.tsx`; `web/components/templates/colour-palette-section.tsx`)
- **Page animation keyed on path**: The page-enter animation replays on a new path but not when only the `?query` changes (tabs, filters). (`web/components/layout/page-enter.tsx`, `PageEnter`)
- **Credits warning**: The sidebar credits bar turns red when under 20% of the total is left. (`web/components/layout/sidebar.tsx`)
- **Dropdown keyboard rule**: Tab closes an open list without picking; only Enter or a click picks. (`web/components/shared/option-keys.ts`, `optionKeys`)
- **Glass engine clears backgrounds**: Stage chip colours use CSS variables with `!important` because the Liquid Glass engine clears the host's background. (`web/components/crm/pipeline/customer-panel/panel-header.tsx`)
- **Why some pickers avoid native select**: A native `<option>` can't reliably show a background colour across browsers. Clicks on a native list can also be swallowed by a modal Dialog's focus trap, so popover lists are used instead. (`web/components/quotes/create/status-picker.tsx`, `StatusPicker`; `web/components/templates/unit-type-components-section.tsx`)
- **No nested buttons**: The clear control inside a PopoverTrigger is a `role="button"` span, because nested `<button>` elements are invalid HTML. (`web/components/quotes/create/architect-picker.tsx`)
- **Format only on blur**: Price boxes keep the raw text while focused and format to en-IN with 2 decimals on blur. Reformatting on every keystroke fights the caret. (`web/components/quotes/create/finish-options-table.tsx`, `PriceInput`)
- **Date picker validation**: Impossible dates (31/02, month 13, year before 1900) are rejected, and the box goes back to the last good value when left. (`web/components/shared/date-picker.tsx`, `toValue`)
- **Glass filter keeps the empty value**: The "All …" option's empty value is submitted through a hidden input. (`web/components/shared/glass-filter-select.tsx`)

### Quotes & pricing

- **One Final Offer Amount**: The info strip and the save-remarks dialog use the same calculation as the Pricing Summary, so they never disagree. (`web/components/quotes/create/quote-info-strip.tsx`, `useFinalOffer`; `quote-save-remarks-dialog.tsx`, `finalOf`)
- **Option prices are frozen**: A new finish option starts from the current selection and Final Offer Amount, and its price is locked. A live option is locked when a new one is added. After that an option's price never changes by itself. (`web/components/quotes/create/finish-options-table.tsx`; `remark-and-finishes-section.tsx`)
- **Variant ID is derived, not stored**: The quote does not store a Variant ID. It is whichever price row matches the four shutter finish materials, so it stays correct if any of them is edited. Shutter Finish follows the Variant ID. (`web/components/quotes/create/material-specification-section.tsx`, `applyVariant`)
- **Confirmations only in Edit mode**: Overwrite confirmations appear only when editing a saved quote; a new quote applies changes immediately. (`web/components/quotes/create/client-details-section.tsx`; `material-specification-section.tsx`)
- **Unit Qty change**: A Qty change is asked first. An auto-populated unit reruns Auto Populate with the new Qty; Cancel restores the old Qty. (`web/components/quotes/create/quote-unit-card.tsx`)
- **Qty scaling applies once**: Category totals scale by the unit's Qty, but auto-populated lines already include it. (`web/components/quotes/create/category-summary.tsx`, `computeTotals`)
- **Remark autosave**: Saves 800 ms after typing stops, and only when the text differs from the last saved value, so React Strict Mode's double effect never re-saves or toasts. On a Requirement Order it waits for Save Changes. (`web/components/quotes/create/remark-section.tsx`, `RemarkSection`)
- **Quote status rules**: The picker offers only Draft, Confirmed and Cancelled; the flow's back/next rules still apply. A Confirmed quote becomes a Requirement Order through its own button, and the later steps (In Purchase … Dispatched) follow the orders automatically. Every change, forward or back, asks for a date (default today) and a required remark. (`web/components/quotes/create/status-picker.tsx`, `StatusPicker`)
- **Rate override rule**: A typed rate wins over the price-list rate, the same rule as `effectiveFurnitureRate` and `effectiveHardwareRate` in `quote-pricing.ts`, so row amounts match the totals. (`web/components/templates/furniture-line-item-row.tsx`; `unit-type-hardware-row.tsx`)
- **New Quote follows the price list**: On the New Quote page only, a row's rate tracks the price list for its current combination until the user types a rate, and the saved rate is kept in sync. (`web/components/templates/furniture-line-item-row.tsx`, `FollowPriceListContext`)
- **Material change reprices with confirmation**: Thickness, Raw Material and the colours drive the price lookup. Changing one asks first, then sets a kept rate to the new combination's list rate. Editing a row that came from a Cabinet Type marks it "Customized". (`web/components/templates/furniture-line-item-row.tsx`, `requestMaterialChange`, `reprice`, `handleFieldChange`)
- **Formula collapse on blur**: Width/height formulas ("w-10", "875-30") collapse to a number on blur using the unit's W/D/H. Invalid or non-positive results keep what was typed, and the formula is kept as a hover note. (`web/components/templates/furniture-line-item-row.tsx`, `resolveOnBlur`; `web/components/purchase-orders/po-lines-table.tsx`, `DimCell`)
- **Hardware qty and SKU resolution**: `qtyFormula` is a raw formula ("H/450") in the Unit Type builder and a number only after Auto Populate, so Amount is computed only for a number. When category/brand/description narrow to one Hardware Price List item it is pinned as `hardwareItemId`; when no longer unique, the pin is cleared. (`web/components/templates/unit-type-hardware-row.tsx`, `resolveFromCombo`)
- **Merge Hardware editing**: Identical hardware lines are added up into one. Editing the merged total adds or removes the difference on the first lines behind it, so the total comes out as typed. (`web/components/quotes/create/units-section.tsx`, `editMerged`)
- **Rate Pending snapshot**: Rate Pending lists the lines with no rate as of when the tab opened, so a row stays put while its rate is typed. The same applies to the PO editor. (`web/components/quotes/create/units-section.tsx`; `web/components/purchase-orders/purchase-order-editor.tsx`)
- **Duplicated units get fresh ids**: Cloning a unit regenerates every id in the tree so React and dnd-kit treat the copy as its own row. (`web/components/quotes/create/units-section.tsx`, `cloneUnit`)
- **Lines sent to a PO are locked**: In the Requirement Order editor, a line already on a Purchase Order disables all its fields and shows which PO it is on. To change it, take it off that PO first. (`web/components/shared/sent-lines-context.ts`, `SentLinesContext`; `furniture-line-item-row.tsx`, `useSentPo`)
- **Import from drawing**: The layout + elevation PDF is read by Claude via `/api/quotes/import-drawing` (docs/PDF_TO_QUOTE_PLAN.md). Staff review the result, and "Fill quote" Auto Populates each unit; nothing is saved until Save Quote. Only the cutlery tray that fits the drawer under the hob is kept, and the LED strip is priced per mm from the drawing length. (`web/components/quotes/import-drawing-dialog.tsx`)
- **PO copies the saved quote**: Creating a PO from a quote uses the quote as last saved; unsaved on-screen edits are not included. (`web/components/purchase-orders/quote-po-actions.tsx`, `QuotePoActions`)
- **History gaps are expected**: Edits saved before History existed show without remarks or changes. In Customer History, dates from before a feature recorded them show "—". (`web/components/quotes/quote-history-dialog.tsx`; `web/components/quotes/customer-history.tsx`)
- **Price usage match**: A line item uses a furniture price when thickness, raw material and both finishes match. (`web/components/templates/furniture-price-table.tsx`, `deleteUsedIn`)
- **Finish colours map**: Price rows pick colours from Finish Material but store the Internal/External Colour entry of the same name, adding it if missing. Quote lines, Unit Types and Cabinet Types find prices through those entries. (`web/components/templates/finish-colours.ts`, `useFinishColours`)

### Templates & catalog

- **Bulk actions need a confirm step**: Hardware Price List bulk actions were too easy to trigger by accident on a multi-row selection when they applied instantly. (`web/components/templates/bulk-action-confirm-dialog.tsx`, `BulkActionConfirmDialog`)
- **CSV import compatibility**: Hardware "Rate After Discount" is a computed column and is ignored on import. In the furniture file, Variant ID and Description are last so older 5- and 6-column files still import. The simple panel reads columns by position, so a relabelled header still works. Unknown Category/Brand/Unit names are created on the fly so an import never fails. (`web/components/templates/simple-csv-panel.tsx`, `resolveOrCreateMaterialId`)
- **Variant ID on import**: A filled Variant ID must be valid, and a blank one is generated from the row. A row keeps its current ID unless the file gives a different free one. (`web/components/templates/simple-csv-panel.tsx`)
- **Library import by heading**: The Material Library import matches columns by heading, ignores a Sr No column, and keeps existing descriptions when the file has no Description column. (`web/components/templates/csv-import-export-panel.tsx`, `CsvImportExportPanel`)
- **Brand + Colour Code storage**: Brand goes in `description` and Colour Code in `name`. Uniqueness is the Brand + Colour Code pair, because the same code can exist under another brand. (`web/components/templates/material-item-form-dialog.tsx`; `material-category-list.tsx`)
- **Inline "Add new" never blocks**: Material pickers offer "+ Add new" so building a price row never depends on Material Library being set up first. (`web/components/templates/material-reference-select.tsx`, `MaterialReferenceSelect`)
- **Built-in PO statuses**: The four built-in Purchase Order statuses are added to the list the first time it is opened. (`web/components/templates/material-category-list.tsx`)
- **Panel spec formulas**: Panel formulas use L for Length, but `evaluateFormula` only allows W/D/H, so L is swapped for D just before evaluation and never stored translated. Width is not stored on a spec because it is supplied at calculation time. (`web/components/templates/panel-spec-form-dialog.tsx`; `panel-calculator-form.tsx`, `toEvalFormula`)
- **Panel products**: Renaming a product renames it on every spec. A product still used by a spec can't be deleted. (`web/components/templates/panel-spec-form-dialog.tsx`, `renameProduct`, `deleteProduct`)
- **Panel Calculator storage**: Nothing computes until Calculate is clicked. The Other Panel table is kept in localStorage (`PANEL_CALCULATOR_ROWS_KEY`), which a PO's Import from Calculator reads. Save stores a server-numbered ticket, and the latest 5 are kept. (`web/components/templates/panel-calculator-form.tsx`; `web/components/shared/panel-calculator-context.ts`)
- **Unit Type and Cabinet Type**: Cabinet Type is optional on a Unit Type (business decision). The same Cabinet Type can be attached more than once; each attachment snapshots its components with fresh ids, so edits never touch the source template. (`web/components/templates/unit-type-form-dialog.tsx`; `unit-type-components-section.tsx`)
- **Purchase Variant ID suggestion**: The suggestion uses colour codes only, because brand names make it long, and adds -2, -3 on a clash. (`web/components/templates/purchase-furniture-price-form-dialog.tsx`)
- **Template settings autosave**: Every Layout/Branding/Banking/Signature field saves on blur. The Purchase Template shares the tabs but has no Banking tab. (`web/components/templates/quote-template/pdf-field.tsx`; `quote-template-section.tsx`)

### Purchase orders, proforma invoices & production

- **Document numbering**: A PO is `<running no>/<customer code>-<product type code>-NN` (e.g. 0016/MAPA-KT-01). A Proforma Invoice is `PI-DDMMYY-<code>-NN`. A Production Work Order is `PWO-DDMMYY-<code>-NN`. All can be typed over. A PO opened without a number, or with its box left empty, gets the automatic one. (`web/components/purchase-orders/new-po-dialog.tsx`; `purchase-order-editor.tsx`, `autoPoNumber`, `newWorkOrder`)
- **Only own-factory companies make PIs**: Only a company with its own factory goes from a PO to a Proforma Invoice. (`web/components/purchase-orders/po-row-actions.tsx`, `useOwnFactory`)
- **PI links**: A PI made from a PO keeps no quote link, only `fromPoId`, so the quote's auto PO never finds the PI. A copied invoice drops `fromPoId` because it is not the one that follows the PO. (`web/components/purchase-orders/new-po-dialog.tsx`; `po-row-actions.tsx`)
- **Sent-line tracking**: Send to PO / Send to PI copy only the ticked lines and keep their line keys; the target remembers them (`material.fromRequirement`). That is what marks them sent and locks them at the source. Creating a PO from a Requirement Order takes only unsent lines. A copied row gets a new key so it isn't treated as already sent. (`web/components/purchase-orders/send-to-po-dialog.tsx`; `send-to-pi-dialog.tsx`; `create-po-dialog.tsx`; `po-lines-table.tsx`, `copyRow`)
- **One price per panel combination**: A panel rate typed on one row applies to every panel row with the same internal + external finish, thickness, material and vendor. Rate Pending groups rows the same way. (`web/components/purchase-orders/po-lines-table.tsx`, `comboKey`; `purchase-order-editor.tsx`, `comboTable`)
- **Vendor re-rating**: Panel rows take their rate from the Purchase Furniture Price List when thickness, raw material and both finishes match. Changing the PO's vendor re-rates every panel row and resets cabinets and rows to follow it. A cabinet's own vendor re-rates only that cabinet's rows; no price means 0, highlighted. A blank vendor follows the cabinet's, else the PO's. (`web/components/purchase-orders/purchase-order-editor.tsx`, `set`, `setCabinet`; `po-lines-table.tsx`)
- **PO save requirements**: A blank vendor or PO number is fine while Pending. Saving otherwise needs vendor, customer, product type, PO number and date; Raw Material and colours are optional. Moving to Delivered needs a vendor and PO number. (`web/components/purchase-orders/purchase-order-editor.tsx`, `missingFields`, `setStatus`)
- **Unsaved copy cleanup**: A copy made from the list (`?copy=1`) is deleted again if cancelled before its first save. (`web/components/purchase-orders/purchase-order-editor.tsx`, `isFreshCopy`)
- **Older POs fall back to the quote**: Older POs lack the cabinet type and unit qty that Auto Populate needs, so they are read back from the quote. (`web/components/purchase-orders/purchase-order-editor.tsx`, `cabinetFor`)
- **PO Auto Populate**: Auto Populate only resizes a cabinet's existing carcass rows; it never adds or removes rows and keeps rate, remarks and finishes. A cabinet with no carcass rows, or only a blank starter row, is filled from its cabinet type. (`web/components/purchase-orders/po-cabinet-card.tsx`, `autoPopulate`)
- **Prices on PDFs**: The PO and Direct PO PDFs carry no prices, though the Excel export does. A Proforma Invoice shows prices. The Production Work Order and Packing Slips show none. (`web/components/purchase-orders/purchase-order-sheet.tsx`)
- **GST split**: The Proforma Invoice With Components summary uses CGST + SGST within the state and IGST outside it. (`web/components/purchase-orders/purchase-order-sheet.tsx`)
- **Hardware quantities**: The same item means the same brand, description, article no, category and unit across cabinets. Order Qty = Qty − Stock Qty (never below 0). Received Qty = the sum of deliveries. Balance = Order − Received. (`web/components/purchase-orders/po-hardware-tab.tsx`, `hardwareKey`, `PoHardwareTab`)
- **PO status list rules**: The fixed statuses (Pending, Confirmed, In Production, Dispatched, Packing) keep their keys; renaming changes only the label and deleting only hides them. Library statuses are renamed on every order. A status in use can't be deleted, and Pending never can, because new orders start there. Typing a hidden fixed status's name brings it back. (`web/components/purchase-orders/purchase-orders-table.tsx`)
- **Proforma status changes**: Every PI status change asks for a date and notes, saved in the status log; amounts and advance are asked for PIs only. Moving to In Production or Packing opens that tab. (`web/components/purchase-orders/proforma-status-change.tsx`)
- **Manufacturing step order**: A piece's step can be ticked only after the previous step, and un-ticked only while the next isn't. Ticks only pick pieces; Confirm applies them, and only Packing asks Yes/No first. A step that is no longer finished for every piece loses its End date. Each step starts when the previous one ended, and Pressing starts on the day the Work Order went to Manufacturing. (`web/components/purchase-orders/proforma-packing-page.tsx`, `stepAt`, `finishedIn`, `stepStart`; `proforma-packing-list.tsx`)
- **Packing box numbers**: Box numbers count within each transport and restart at 1 for each new Transport row. Finish numbers the remaining ticked pieces, sets the transport's box count, and adds a new Transport row. (`web/components/purchase-orders/proforma-packing-page.tsx`, `numberGroup`)
- **Sending back from Packing keeps data**: Deleting from Packing returns the Work Order to Manufacturing by removing its Packing ticks. Packed ticks and transport stay, and the change goes in the history. (`web/components/purchase-orders/proforma-packing-list.tsx`, `sendBack`)
- **Deleting a Work Order**: Its lines go back to Pending on the PI. An older PI's single Work Order (id "") leaves the PI with none. (`web/components/purchase-orders/proforma-packing-list.tsx`, `deleteWorkOrder`)
- **Edge band rules**: Edge band thickness is subtracted from banded widths/heights. A result of 0 or less is not applied and is flagged. Old side names Top/Bottom/LH/RH read as Width-1/Width-2/Height-1/Height-2. (`web/components/purchase-orders/proforma-packing-page.tsx`, `LEGACY_SIDE`)
- **Cut List defaults**: Sheets are 2440 × 1220 mm with a 3 mm blade. Edge band wastage defaults to 20%. (`web/components/purchase-orders/proforma-cutlist.tsx`, `CUT_SHEET`; `proforma-packing-page.tsx`)
- **Print-to-PDF workarounds**: Input values are copied as attributes, because a cloned input keeps its value only as a property. The print waits 700 ms for copied stylesheets to load. (`web/components/purchase-orders/proforma-cutlist.tsx`, `printWithLetterhead`)
- **Finish entry rules**: A second Primary row for the same place does not replace the first row's colours on the lines; its external colour becomes an extra pick. Secondary external colours go to Additional External on the PDFs. One brand & colour has one highlight colour everywhere. On a Direct PO, changing existing rows asks first. (`web/components/purchase-orders/purchase-order-editor.tsx`, `editFinishEntry`, `finishPalette`)
- **Legacy material names stay visible**: A saved raw material not in the library (e.g. "BWP Ply+HDHMR") stays visible and editable until cleared. (`web/components/purchase-orders/po-raw-material-select.tsx`, `PoRawMaterialSelect`)
- **Cabinet reorder renumbers**: Dragging renumbers cabinets 1, 2, 3…, and their rows, details and Packing/Production ticks follow. An 8 px drag distance keeps clicks and typing from starting a drag. (`web/components/purchase-orders/purchase-order-editor.tsx`, `reorderCabinets`; `po-sortable-cabinet.tsx`)
- **Cabinet list min width**: The Unit Name grid needs 1684 + 46 + 8 + 2 px; with less, the header band and rows spill out of their box. (`web/components/purchase-orders/po-cabinet-card.tsx`, `cabinetListMinWidth`)
- **Proforma is a temporary copy**: Proforma Invoices are for now a copy of Direct Purchase Orders (same table, editor and PDFs) in their own list. (`web/components/purchase-orders/proforma-invoices-view.tsx`)

---

## 5. Liquid-glass visual effects

### Vendored code and licensing
- **Copy the glass files exactly** — Most liquid-glass files say "COPY VERBATIM" and come from the MIT kit at github.com/bilalgursen/liquid-glass. Do not rewrite or "simplify" them. The engine's look depends on its exact shader constants. (`web/components/liquid-glass/engine.ts`, `dom-snapshot.ts`, `glass-gather.ts`, `glass-sweep.ts`, `glass-layer.tsx`, `glass-popup.tsx`, and every `glass-*.tsx` component)
- **Distortion Waves is third-party code** — The wave timeline and its renderer come whole from Jakub Antalik's Distortion Waves 0.1.0 (MIT). The MIT notice must stay in both files. Only the formatting was changed, plus one option of ours in the renderer, `release` (`uRelease` in the shader). (`glass-wave-model.ts`, `glass-wave-renderer.ts`)
- **Borrowed motion numbers: do not tune casually** — Several value sets were copied from outside sources:
  - LIGHT, PULL and the MENU "grow" motion come from Glass HQ liquid-glass 0.0.2.
  - COHESION comes from Liquid Glass Studio.
  - The bezel bend comes from Glisse.
  - The input shake and error pill come from Lué Studio's contact form.
  - The accordion motion comes from Chánh Đại's Apple Accordion and Skiper UI.
  - The gather and sweep effects come from glimm.

  The comments say "do not tune them casually". (`engine.ts` LIGHT/PULL/COHESION/BUD/MENU/MORPH, `glass-input.tsx` INPUT_SHAKE/INPUT_ERROR, `glass-accordion.tsx`, `glass-gather.ts`, `glass-sweep.ts`)
- **UI SDK dependency** — The controls get their behaviour (keyboard, ARIA, forms, focus, positioning) from `@ui-sdk/core` and `@ui-sdk/react`. The glass engine only draws the material. (`controls/Checkbox.tsx`, `controls/RangeSlider.tsx`, `controls/Switch.tsx`, `index.ts`)

### Rendering engine and GPU
- **One shared WebGL2 context** — A single WebGL2 context draws every glass surface and copies the result into each control's own 2D `<canvas>`. This keeps a page full of glass under the browser's WebGL context limit. (`engine.ts`, `controls/glass/runtime.ts`)
- **Do not tidy the shader source** — The runtime FRAGMENT shader is a statement-for-statement copy of what three.js generated. The GPU compiler rounds according to the shape of an expression. Moving the maths into helper functions, or sending values as plain uniforms instead of a block, made a few pixels in every thousand come out one colour level off. Shader strings are template literals, so no backtick may appear in them, not even in a comment. (`controls/glass/runtime.ts` FRAGMENT, `glass-gather.ts`, `glass-sweep.ts`)
- **The shared GL canvas only grows** — Resizing the shared canvas to fit each view gave it a new drawing buffer for every control on every frame. That was the most expensive call on a page with several controls. (`runtime.ts`, `engine.ts`)
- **Texture storage is reused** — Storage is created once per size and then written in place. Asking for a new image on each upload made the GPU allocate new storage every time. A partial upload is first copied into a canvas of its own size, because browsers disagree about which part of a flipped canvas a sub-rectangle upload takes. (`engine.ts` `upload`)
- **Ask for shader status only when linking fails** — Each status query waits on the GPU. (`engine.ts`, `runtime.ts`)
- **Lost context and missing WebGL2** — While the context is lost, nothing is drawn and canvases keep their last picture. When the context returns, the program and textures are made again. If WebGL2 is missing or the context is lost, every surface falls back to its plain CSS look. A host keeps its CSS look until the first glass frame sets `data-glass-ready`. The page-lean effect gets no second try after a lost context. The sweep rebuilds its context on the next sweep. (`engine.ts`, `runtime.ts`, `glass-layer.tsx`, `glass-gather.ts`, `glass-sweep.ts`, `glass-slide-to-confirm.tsx`)
- **Keep the GL context on unmount** — Dispose frees textures and programs but keeps the context. React strict mode remounts the same canvas immediately, and a lost context would not come back. (`glass-wave-renderer.ts` dispose)
- **Warm the shaders ahead of time** — Drivers delay the last shader work until the first draw. Without warming, that work lands in the first frame of the first wave or slide, and the thumb stutters. (`glass-wave-renderer.ts`, `glass-sweep.ts` `warmSweep`)
- **The loop stops at rest** — The animation loop runs only while a spring moves, a view needs redrawing, or the cursor light changes. Anything that changes a control must wake it. (`runtime.ts`, `engine.ts`)
- **Spec is read every frame** — `useGlassCanvas` reads the spec fresh each frame. Keep animation state in refs and return a new spec, not React state. (`controls/glass/useGlassCanvas.ts`)
- **Unlit strength is never 0** — An unlit glass uses a strength of 1e-4, never 0, because the shadow is divided by it. (`engine.ts` reflection)
- **Reduced motion and unsupported browsers** — Under `prefers-reduced-motion` every spring is frozen at its target. Gather and sweep do nothing under reduced motion, without WebGL2, on a hidden page, or without view transitions. In those cases `sweepPage` returns false and does not call `change`, so the caller must turn the page itself. (`engine.ts`, `glass-gather.ts`, `glass-sweep.ts` `sweepPage`)

### Browser and platform workarounds
- **CORS taints the canvas** — An image from another origin without CORS, or an SVG in some browsers, taints the whole canvas, and WebGL can then no longer read it. Each source is tested once on a 1×1 canvas. Sources that fail are left out, and icons are skipped where SVG is unreadable. The snapshot is not a full renderer: no shadows, conic gradients, masks, rotation or ::before/::after. (`dom-snapshot.ts`)
- **Gradient transparency** — CSS fades gradients in premultiplied colour and canvas does not. A "transparent" stop therefore takes the hue of its neighbour at zero alpha. (`dom-snapshot.ts` `clearOf`)
- **Locale-aware uppercasing** — Text transforms follow the page's `lang` (Turkish i → İ). Browsers capitalise without it. (`dom-snapshot.ts`, `glass-lens.tsx`)
- **iOS input zoom** — Input text stays 16 px on phones, or iOS zooms the page in on focus. (`glass-input.tsx`)
- **iOS page width** — iOS counts anything past the right edge of the viewport into the page's width, even pinned elements, so the whole page can be dragged sideways. For this reason:
  - Canvases that grow sideways keep spare columns only where safe.
  - Toasts use `fixedWidth`.
  - The toast header frost is cut at the screen edge.
  - The toast region uses `contain: layout`.

  (`glass-layer.tsx` GROW_WIDE, `glass-toast.tsx`)
- **WebKit small blurs** — WebKit draws blurs under about 1.5–2 device px badly. On a clipped list it draws a magenta line. Blurs are clamped to a minimum and never start from zero. (`glass-popup.tsx` SOFT_MIN, `glass-toast.tsx` HAZE/LEAVE)
- **`interpolate-size` breaks toast measuring** — UI SDK measures a toast by setting its height to `auto` for a moment. On a page with `interpolate-size: allow-keywords`, the measurement read the wrong height. The toast region forces `numeric-only`. (`glass-toast.tsx`)
- **Popover default centering** — The browser's own popover rule (`inset: 0; margin: auto`) centres the element. The toast region's position is written inline to override it. (`glass-toast.tsx`)
- **Position popups with transforms, not margins** — UI SDK places the box as if it had no transform. A margin is taken for its own error and undone when the control moves, for example on hover swell. (`glass-popover.tsx`, `glass-popup.tsx`)
- **Safari and disabled buttons** — Safari does not focus a button it is pressed with, so focus is moved back to the pill by hand. Do not use `disabled` alone on step buttons: a disabled button drops focus to the page. (`glass-accordion.tsx`)
- **Canvas text smoothing** — A canvas outside the document draws every letter heavier than the page. The wave's pictures are kept, unseen, inside the page. (`glass-sweep.ts`)
- **Fixed box and scrollbars** — `100%` of a fixed box leaves out a classic scrollbar. The band canvas is sized to the full window. (`glass-sweep.ts`)
- **Use rounded corners on the success disc, not clip-path** — clip-path leaves a dark seam on its edge. (`glass-slide-to-confirm.tsx`)
- **Do not wait for `pointerup`** — Reaching the end confirms at once, because a touch that ends in a system gesture or outside the window may never send `pointerup`. The slide also stays alive when the finger leaves the track, since a scripted pointer cannot be captured. (`glass-slide-to-confirm.tsx`)
- **Touch taken as scroll** — If the browser takes a touch for a scroll or system gesture, the slider restores its earlier value and the switch toggles nothing. Only one pointer is followed at a time. (`controls/RangeSlider.tsx`, `controls/Switch.tsx`)
- **Popup opens on release, not press** — UI SDK opens a menu on the mouse press. GlassPopup holds that press and hands it on when the press is let go on the control, so the button can be pulled first. Touches and presses on an open control go straight through. (`glass-popup.tsx`)
- **Keyboard opens without motion** — Opened or closed by keyboard, a popup appears or disappears at once, because keys are pressed often. (`glass-popup.tsx` `byKey`)
- **Avoid forced layout** — Styles are written only when a value changes, and there is one measurement per frame. A style write between two measurements makes the browser lay the page out again on every frame. (`glass-popup.tsx`)
- **Scroll does not retake the page picture** — Retaking the picture every 120 ms during a scroll caused a hitch on phones. One picture is taken after the scroll ends. (`glass-layer.tsx`)
- **Skip hidden subtrees when reading styles** — During a sweep, asking for the style of elements inside a hidden subtree made the browser compute every element's style inside the frozen frame. (`glass-sweep.ts` `unname`)
- **Theme detection** — The nearest `data-theme` wins. Otherwise `class="dark"` counts, but only on `<html>`, because a subtree class watch would fire on every re-render. (`runtime.ts`, `controls/shared.ts`)

### Using the components
- **Colour props for controls** — Checkbox, Switch and RangeSlider colour props take a hex, rgb() or named colour, not a CSS variable. (`controls/Checkbox.tsx`, `controls/Switch.tsx`, `controls/RangeSlider.tsx`)
- **Glass layer placement** — GlassLayer must be the host's first child, and the host must carry `data-glass-host`. Do not put a GlassButton inside a GlassButtonGroup, because its items have no glass of their own. (`glass-layer.tsx`, `glass-button-group.tsx`, and every component's host)
- **Corner classes** — Any `rounded-*` class replaces the default, which is removed in code. Otherwise the stylesheet's order, not the class order, decides which one wins. (`glass-button.tsx`, `glass-card.tsx`, `glass-toast.tsx`)
- **Keep Tailwind class literals** — Some class names are kept as one literal because Tailwind reads class names from the source as written. Do not build them dynamically. (`glass-accordion.tsx`, `glass-dialog.tsx`, `glass-toast.tsx`)
- **Glass CSS is injected once** — GLASS_CSS goes through `<style href precedence>`, which React 19 hoists and dedupes. (`glass-layer.tsx` `GlassStyles`)
- **Sweep is used once per app** — It is for the single action that turns the whole page, not every button. `change` runs inside a view transition, which waits at most 200 ms for it, so the new page must be there when it returns. (`glass-action-button.tsx`, `glass-sweep.ts`)
- **`resetKey` does not cancel the action** — A new `resetKey` returns the button to idle. A running action is not cancelled, but its result is dropped. (`glass-action-button.tsx`)
- **One toast place at a time** — When a new toast arrives in one toaster, toasters standing in other places are cleared. The page lean starts LEAD ms after a toast is shown, so the page does not lean in for toasts that are dismissed at once. (`glass-toast.tsx`)
- **Screen readers keep the error** — The Field's own error stays in place, hidden, for screen readers. The visible pill can disappear before the error does. (`glass-input.tsx` GlassInputError)
- **Lab tuning routes** — Some values are read live "so /toast-lab can tune them", and /sweep-lab is mentioned too. These routes may not exist in this app. (may be outdated) (`glass-gather.ts` GATHER, `glass-toast.tsx`, `glass-sweep.ts`)

---

## 6. Phone app (mobile/)

### Networking, API client & sessions
- **One network entry point** — Every network call goes through the API client. It adds the Bearer token, turns error JSON into `ApiError`, and reports a 401 so the app signs out. (`mobile/src/api/client.ts`, `api`)
- **Request timeouts** — Android's network layer has no time limit of its own, so a weak signal can leave a request hanging forever. Every call gives up after 30 s, or 2 min for uploads (photos, PDFs, voice notes). If the response starts but stalls part-way, the missing body is treated as a timeout (408), not as a good answer. (`mobile/src/api/client.ts`, `api`)
- **Retry policy** — TanStack Query retries network blips but not 4xx answers such as "signed out" or "no access". A 408 timeout is also not retried, because two more 30 s waits would leave a spinner up for 90 s. (`mobile/App.tsx`, `retry`; `mobile/src/api/client.ts`)
- **Only a rejected token signs the phone out** — A 401 triggers sign-out only when the request actually carried a token. A call sent with no token (for example while the saved one is still being restored, or after a dev reload reset the module) must not sign the phone out or wipe the saved token. Sign-in calls pass `skipAuthRedirect` because there a 401 means "wrong details". (`mobile/src/api/client.ts`, `skipAuthRedirect`)
- **Launch session check** — If the server rejects the token at launch, it is cleared. On no network (status 0) or a timeout (408), the token is kept so the next launch can try again, and Sign In shows the message. (`mobile/src/auth/AuthProvider.tsx`)
- **Refetch on app focus** — Returning to the app counts as "focus", so data older than staleTime (tasks, customers, stages, the bell) reloads without a pull-to-refresh. (`mobile/App.tsx`, `focusManager.setEventListener`)
- **Login-gated images** — Images behind login (for example `/api/files/...` selfies) send the token in a header and never in the URL. (`mobile/src/api/client.ts`, `imageSource`)
- **Short-lived file links** — The phone's own PDF/video viewer and the audio player cannot send the login header. The app therefore asks the server for a 2-minute link and hands that to the system. (`mobile/src/lib/files.ts`; `mobile/src/api/messages.ts`, `voiceLink`; `mobile/src/api/media.ts`, `fileLink`)
- **Backend URL** — Debug builds use the local web app on port 3001 and release builds use the live site. To test on a real phone, put the Mac's Wi-Fi address in the git-ignored `src/config.local.ts` as `API_URL_OVERRIDE`. (`mobile/src/config.ts`)

### Security & privacy
- **Token storage** — The session token lives only in the iOS Keychain or Android Keystore. It never goes in AsyncStorage and is never logged. Only the last-used email (not secret) and the read state of live notifications go in AsyncStorage. (`mobile/src/auth/session.ts`, `mobile/src/auth/lastEmail.ts`, `mobile/src/lib/liveRead.ts`)
- **Biometric sign-in** — When the user opts in, the email and password are stored in the Keychain/Keystore behind the phone's biometrics. Reading them needs a fresh face or finger, and enrolling a new face or finger wipes them (`BIOMETRY_CURRENT_SET`). They are deliberately kept after sign-out, since that is when they are needed. (`mobile/src/auth/biometric.ts`)
- **Clear saved credentials when they go stale** — The saved biometric login and remembered email are cleared after a password change (here, on the website or on another phone) and after an email change in Settings, because they hold the old values. Changing the password returns a new token, because it ends every old one. (`mobile/src/auth/AuthProvider.tsx`, `mobile/src/screens/SignInScreen.tsx`, `mobile/src/screens/SettingsScreen.tsx`, `mobile/src/api/auth.ts`, `changePassword`)
- **Hiding is UX only** — Role-based hiding of screens on the phone is only for the user. The server checks every call. (`mobile/src/navigation/access.ts`)
- **Selfie consent** — Taking and sending the selfie is the consent, exactly as on the web. The check-in body always sends `photoConsent: true` and `timezone: 'Asia/Kolkata'`. (`mobile/src/api/attendance.ts`; `mobile/src/screens/attendance/CheckFlowScreen.tsx`)
- **Location only at check-in** — GPS is read only at the moment of check-in or check-out, never in the background. (`mobile/src/lib/device.ts`)
- **Push token on sign-out** — On sign-out the app tells the server to stop pushes when the session is still valid. It then always deletes the token on the phone, so the phone cannot get the old user's pushes even if the server call failed. The server drops dead tokens on its next send. (`mobile/src/lib/push.ts`, `stopPush`)

### Roles & permissions
- **Nav whitelists mirror the web** — Dashboard is super admin only. Quote figures are for admin and super admin (the roles that see Quotes on the web). Everything else is for everyone. Leave Approvals is super admin only and My Leaves is for everyone. (`mobile/src/navigation/access.ts`)
- **Quotes and POs are web-only** — The phone shows only read-only quote amounts: on admin Home, on a customer's Overview and on the Dashboard. Quote rows open nothing. The server works out totals with the web's own pricing code (`shared/quote-pricing.ts`), so the amounts match the website. (`mobile/src/api/business.ts`, `mobile/src/screens/business/parts.tsx`, `mobile/src/navigation/RootNavigator.tsx`)
- **Task rules** — Staff can only mark a task done or not done. Only a super admin can assign a task to someone else, edit a task or delete it. Everyone else's new tasks are forced to themselves. (`mobile/src/api/tasks.ts`; `mobile/src/screens/tasks/TaskFormScreen.tsx`)
- **Message rules** — Only the sender can edit a message. "Delete for everyone" is allowed for the sender or a super admin. Stars are per person. The server enforces all three. (`mobile/src/api/messages.ts`; `mobile/src/screens/customers/CustomerDetailScreen.tsx`, `canDeleteForEveryone`)
- **Profile edits** — Anyone can edit their own name and email. Changing a role stays with the super admin on the website. (`mobile/src/api/auth.ts`, `updateProfile`; `mobile/src/screens/SettingsScreen.tsx`)
- **Soft deletes** — Deleting a customer or an architect is super admin only. The server keeps the row and only hides it. (`mobile/src/api/customers.ts`, `deleteCustomer`, `deleteArchitect`)
- **Stage changes** — Anyone signed in can change a customer's stage or tick it done, as on the website's Pipeline. (`mobile/src/api/customers.ts`, `setStageDone`, `changeStage`)
- **Own-row attendance reports** — Staff and admin see only their own row in attendance reports, so the department and employee filters are hidden for them. (`mobile/src/screens/attendance/AttendanceReport.tsx`, `own`)

### CRM, customers & leads
- **Stage change adds a Notes line** — After a stage change, a "Stage changed to …" line is added to the customer's Notes, as the website's board does. The stage is saved first, so if the Notes line fails the change is not undone or hidden. (`mobile/src/api/customers.ts`, `changeStage`)
- **Retired and unknown stages** — Retired custom stages drop out of the filters but still name the customers in them. Those customers show after the active stages. A stage key the phone doesn't know (deleted on the web) gets a grey fallback badge. (`mobile/src/lib/stages.ts`, `buildStages`, `stageOrFallback`; `mobile/src/screens/crm/TicketsPanel.tsx`)
- **Final-offer filter** — The from/to filter is in lakh, and a blank means no limit. A customer with no offer counts as 0 for "from". (`mobile/src/lib/pipeline.ts`, `OfferFilter`)
- **Customer search runs on the phone** — Search matches name, mobile, customer code or city, because the server's `?q=` only searches names. (`mobile/src/lib/customers.ts`, `matchesCustomer`)
- **WhatsApp numbers** — A 10-digit Indian number gets the 91 country code in the WhatsApp link. (`mobile/src/lib/customers.ts`, `whatsappUrl`)
- **Stale leads** — A lead is flagged when it has sat at New for more than 24 hours, matching the website's "New 24h+". The Leads list refreshes every 60 s, as the website polls. (`mobile/src/lib/leads.ts`, `isStaleLead`; `mobile/src/screens/crm/LeadsPanel.tsx`)
- **Move to Tickets** — A lead moves to Tickets at Advance paid. An admin may move it earlier after a confirm. (`mobile/src/screens/leads/LeadDetailScreen.tsx`)
- **Duplicate leads** — If the phone number already has an open lead, saving adds a repeat contact to it instead of a new lead. The server does the same check. (`mobile/src/screens/leads/LeadQuickAddScreen.tsx`)
- **@mentions** — Each @mentioned user gets a follow-up task and a bell notification from the server. Only people still named in the text when sending count as mentioned. (`mobile/src/api/messages.ts`, `sendNote`; `mobile/src/screens/customers/ChatComposer.tsx`)
- **Dashboard conversion** — Conversion is won quotes divided by won plus still-open (Draft) quotes. "Won" means approved, in-procurement, in-production, manufacturing, dispatched, installation or completed. The default range is the last 6 months up to today. (`mobile/src/lib/dashboard.ts`, `WON`, `defaultDashboardRange`)
- **Installation status is retired** — Old quotes keep the installation status. It is listed in the status split only when a quote still has it. (`mobile/src/lib/status.ts`; `mobile/src/screens/business/charts.tsx`, `StatusSplit`)
- **Status labels and meanings** — `in-procurement` shows as "Requirement Order" and `in-production` as "In Purchase". `manufacturing` applies to the company's own factory only. (`mobile/src/lib/status.ts`)
- **Upload size limits** — Chat files are limited to 20 MB, the same as the server. Up to 10 gallery photos can be picked at a time. Site photos are capped at 1920 px, big enough to read a measurement on a wall but small enough for mobile data. (`mobile/src/lib/device.ts`, `MAX_CHAT_FILE_BYTES`, `sitePhotoOptions`)
- **Typed names stay on the customer** — A city or other name typed in that isn't in the list is saved on that customer only. It is not added to the website's list. (`mobile/src/screens/customers/CustomerFormScreen.tsx`, `keepTypedLabel`)

### Attendance, IST, leaves & payroll
- **Always use India time** — Attendance days are IST calendar dates stored at UTC midnight. They are read from the text, so the phone's own timezone cannot shift them. "Today", greetings and notification grouping are computed in IST whatever the phone's timezone. (`mobile/src/lib/format.ts`, `formatDay`, `istToday`, `istGreeting`)
- **Check-in sources** — "unifi" means a face scan at the office door. "gps+photo" means a phone check-in. (`mobile/src/api/attendance.ts`)
- **GPS is best-effort, selfie is required** — The server accepts a check-in without coordinates, and the place name is optional. GPS is tried first. Indoors it falls back to Wi-Fi or mobile-network location, as a browser does. (`mobile/src/lib/device.ts`, `getLocation`; `mobile/src/screens/attendance/CheckFlowScreen.tsx`)
- **Selfie size** — Selfies are 480×640 JPEG at quality 0.7, to stay under the server's 500 KB limit. (`mobile/src/lib/device.ts`, `photoOptions`; `mobile/src/screens/attendance/SelfieCamera.tsx`)
- **Unlinked logins** — The Today card is hidden only once the app knows the login has no employee record (`employee: null`), because attendance can't be recorded then. (`mobile/src/screens/HomeScreen.tsx`, `showToday`; `mobile/src/api/attendance.ts`, `getToday`)
- **Edit times for Payroll** — Edit times changes only the times Payroll counts. The real check-in and check-out never change. An empty value goes back to the real time, and a value equal to the real time is not sent. It is super admin only and refused once the month is finalized. (`mobile/src/api/attendance.ts`, `editDayTimes`; `mobile/src/screens/attendance/AttendanceCalendarScreen.tsx`)
- **Finalizing a month** — A month can be finalized only after it has ended. Finalizing freezes the totals and rate. The server refuses an open month, missing setup or open days. Reopening makes the month computed live again. (`mobile/src/api/attendance.ts`, `finalizeMonth`, `reopenMonth`; `mobile/src/screens/attendance/SalaryScreen.tsx`)
- **Default off days** — Payroll treats Saturday and Sunday as off days until a schedule is set. (`mobile/src/api/attendance.ts`, `weeklyOffDays`)
- **Holiday ranges** — A holiday range is saved as one row per day and removed all at once. The UI groups consecutive same-name days into one entry. (`mobile/src/api/attendance.ts`, `addHoliday`, `removeHolidays`; `mobile/src/screens/attendance/EmployeesScreen.tsx`, `groupHolidays`)
- **Leave days** — A half day counts as 0.5 and must be on a single date. Otherwise the count is the weekdays (Mon–Fri) in the range, and a backwards range counts 0. Only a pending leave can be cancelled. The server checks overlaps, working days and the employee link, and its message is shown as is. (`mobile/src/lib/leaves.ts`, `leaveDays`, `weekdaysBetween`; `mobile/src/api/leaves.ts`)
- **History range** — The attendance history endpoint serves about 3 months at a time, so history covers this month and the two before. (`mobile/src/screens/attendance/AttendanceScreen.tsx`)
- **No check-out** — A past day without a check-out is flagged, as on the web calendar. (`mobile/src/lib/attendance.ts`, `dayBadge`)
- **Keep in sync with the web** — Attendance labels and password rules are copies of the web's and must be kept in sync. The server re-checks the password rules; the phone's checks only drive the live ticks. (`mobile/src/lib/attendance.ts`, `mobile/src/lib/password.ts`)

### Uploads & storage (Garage/S3)
- **Three-step upload** — Uploads follow the web's three steps: get a short-lived presigned link from the server, PUT the bytes straight to Garage, then save the record with the storage key. The PUT's Content-Type must be the one that was signed. (`mobile/src/api/upload.ts`, `uploadFile`, `put`)
- **Expired links** — A presigned link lives about 2 minutes. The app gets a fresh one per upload, and one more if storage rejects the link as expired. (`mobile/src/api/upload.ts`, `uploadFile`)
- **iOS JPEG type** — The iOS picker reports JPEGs as "image/jpg", but the server only accepts "image/jpeg", so the type is normalised. (`mobile/src/api/upload.ts`, `cleanType`)
- **React Native FormData** — React Native's FormData takes a `{ uri, type, name }` object for a file, not a Blob. (`mobile/src/api/attendance.ts`, `uploadSelfie`)
- **Android PDFs** — Android returns `content://` addresses for picked PDFs, so the file is copied into the app before upload. (`mobile/src/lib/device.ts`, `PickedPdf`)

### Push notifications & app version
- **Push is Android only** — iPhone push needs an Apple developer account. Firebase is therefore excluded from the iOS build (no `GoogleService-Info.plist`, no pod changes), and `push.ts` loads Firebase lazily on Android only. (`mobile/react-native.config.js`; `mobile/src/lib/push.ts`, `fm`)
- **Background handler** — Android shows background pushes itself. Registering a background handler is still needed to keep Firebase quiet. (`mobile/index.js`, `setBackgroundHandler`)
- **Notification permission** — Android 13+ asks once for notification permission. Older Android (the OPPO test phone is on 11) allows it already. (`mobile/src/lib/push.ts`, `askPermission`)
- **Tap before navigation is ready** — A push tap that started the app can arrive before navigation is ready, so opening the bell is retried up to 20 times, 150 ms apart. (`mobile/src/navigation/PushSetup.tsx`)
- **Live notification read state** — The website keeps the read state of live bell items per browser, so the phone keeps its own copy. Stored notifications share read state with the web. (`mobile/src/lib/liveRead.ts`; `mobile/src/api/notifications.ts`)
- **Bell polling** — The bell polls every 15 s while open. (`mobile/src/screens/notifications/useNotifications.ts`, `REFRESH`)
- **Minimum version check** — The minimum version comes from the website's static `web/public/app-version.json`, which needs no login. The fetch gives up after 5 s and never throws, and anything odd means "carry on", because a network hiccup must never block staff. The check is Android only, since the iPhone app isn't distributed yet. (`mobile/src/api/appVersion.ts`, `mobile/src/lib/appVersion.ts`, `needsUpdate`, `mobile/src/navigation/RootNavigator.tsx`)
- **Bump versions together** — When bumping `APP_VERSION`, keep it in step with versionName/versionCode in `android/app/build.gradle` and MARKETING_VERSION/CURRENT_PROJECT_VERSION in the iOS project. (`mobile/src/config.ts`, `APP_VERSION`)

### Build & tooling
- **Monorepo resolution** — Metro reads only `mobile/` and `../shared`. Packages, including those needed by `shared/` files, always resolve from `mobile/node_modules`, never from the web app's root `node_modules`. The `@shared/...` alias must match across metro, jest and tsconfig. (`mobile/metro.config.js`, `mobile/jest.config.js`)
- **Zod 4 Babel plugin** — Zod 4 uses `export * as x from`, which the React Native preset doesn't convert, so `@babel/plugin-transform-export-namespace-from` is required. (`mobile/babel.config.js`)
- **Import order** — `react-native-gesture-handler` must be imported first in `index.js`. Swipe-to-complete on tasks needs it. (`mobile/index.js`)
- **Re-link fonts** — Rerun `npx react-native-asset` after adding or removing a font in `assets/fonts`. Android weights are mapped through `res/font/raleway.xml` and `manrope.xml`, registered in `MainApplication.kt`. (`mobile/react-native.config.js`; `mobile/src/theme/tokens.ts`)
- **Clipboard** — `Clipboard` is still imported from react-native (marked as moving out) to avoid an extra package. (`mobile/src/screens/customers/MessageActions.tsx`)

### UI rules & React Native quirks
- **Numbers in Manrope** — Digits and ₹ must render in Manrope, as on the website. Always import `Text` from `src/components/Text`; ESLint blocks react-native's `Text`. A TextInput can only have one font, so only numeric-keyboard inputs use Manrope. (`mobile/.eslintrc.js`; `mobile/src/components/Text.tsx`; `mobile/src/components/ui.tsx`, `NUMBER_KEYBOARDS`)
- **Keyboard handling with edge-to-edge** — With edge-to-edge on, Android no longer resizes the window for the keyboard. Screens therefore use KeyboardAvoidingView with "padding" on both platforms and scroll the focused field into view manually. (`mobile/src/components/AuthLayout.tsx`; `mobile/src/components/form.tsx`, `FormScreen`; `mobile/src/screens/customers/CustomerDetailScreen.tsx`)
- **Scroll only when covered** — Scroll to a focused field only when the keyboard actually covers it. Scrolling a visible field while typing made fast typing drop letters. For the same reason, the customer code preview re-renders on its own instead of re-rendering the whole form. (`mobile/src/components/form.tsx`, `FormScreen`; `mobile/src/screens/customers/CustomerFormScreen.tsx`, `CodePreview`)
- **iOS pickers after a sheet** — iOS can't open a picker while a sheet is still sliding away, so it opens from the sheet's `onDismiss`. Android has no `onDismiss` and opens it straight away. (`mobile/src/screens/customers/Photos.tsx`, `mobile/src/screens/customers/ChatComposer.tsx`)
- **Android rounding** — Android drops border rounding when a background is added after the first draw, so every tab item always has a background and only its colour changes. Use exact half-size radii, since Android can square off a larger radius. (`mobile/src/navigation/TabBar.tsx`; `mobile/src/screens/attendance/CheckButton.tsx`)
- **Font scale cap** — Font scaling is capped at 1.5×, because larger accessibility sizes (about 3×) broke words mid-letter on an iPhone SE. (`mobile/src/theme/tokens.ts`, `MAX_FONT_SCALE`)
- **Pull-to-refresh spinner** — The spinner tracks only the user's own pull, not `isRefetching`. Background refetches made it appear with nobody pulling. (`mobile/src/lib/usePullRefresh.ts`)
- **Tab bar at the top** — The tab bar is forced full-size within 24 px of the top, not only at exactly 0, because a fast Android fling can stop without a final event at 0. iOS bottom bounce is ignored so it isn't read as scrolling up. (`mobile/src/navigation/tabBarScroll.ts`, `TOP_ZONE`)
- **Camera permission** — Camera permission is requested only once. The permission object changes on every render, and a second request leaves a dangling native promise. (`mobile/src/screens/attendance/SelfieCamera.tsx`)
- **Glass on iPhone only** — Liquid Glass (iOS 26+) is used only on supported iPhones. Android and older iPhones get the same solid View, so the OPPO keeps the existing design. (`mobile/src/components/glass.tsx`, `glassOn`)
- **Tab bar colour comments disagree** — The tab bar is described as a white pill with a brand-blue selected tab in some comments and as a dark surface with a dark selected pill in others (may be outdated). (`mobile/src/navigation/TabBar.tsx`, `mobile/src/theme/tokens.ts`, `darkSelected`)
- **Warning tint** — The palette's warning-transparent (#FEF3F5) reads pink next to errorTint, so warning-100 (light yellow) is used instead. (`mobile/src/theme/tokens.ts`)
- **Android card shadows** — Below Android 12 the elevation shadow is a hard grey. Cards on Android use the lowest elevation plus a hairline border instead. (`mobile/src/theme/tokens.ts`, `shadow`)
