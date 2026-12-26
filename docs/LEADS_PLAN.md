# Leads plan: every enquiry becomes a lead

Source: `modusys-lead-intake-spec.pdf` (Urvil, 7 Dec 2026). Agreed in chat on 7 Dec 2026:
a separate **Leads** tab in CRM, next to Tickets, with the decisions in §7.

## 1. The idea in four lines

1. A customer contacts THE FURN: website form, info@ email, call, WhatsApp, Instagram, Google profile or a walk-in.
2. It lands in the **Leads** tab. Website and email arrive by themselves; the rest go in through **Quick add** (under 30 seconds on a phone). A number that is already a lead adds to that lead instead of making a new one.
3. The team moves the lead along: New → Contacted → Studio visit booked → Visited → Quoted → Advance paid, or Lost.
4. At **Advance paid** someone presses **Move to Tickets**. The lead becomes a customer ticket and the work carries on in Tickets exactly as today.

Leads = people who enquired. Tickets = paying customers whose work is in progress.

## 2. Rules that stay fixed

- Capture only. Modusys never sends a message, email or auto-reply to a lead. The WhatsApp / Call / Email buttons only open the user's own app.
- The old CRM Google Sheet is not read, written or synced.
- Tickets keeps its stages and behaviour. The "Website Inquiry" stage stays for the cards already in it but gets no new ones (see L3).
- No "free site visit" wording anywhere (the site is visited only after the advance). The unused `THEFURN_WHATSAPP_SITE_VISIT_LINK` in `shared/constants/websiteInquiries.ts` is removed in L3.
- Route d (WhatsApp Cloud API / Instagram webhooks) is not started. It needs Urvil's separate written approval.

## 3. Lead fields (spec §2)

| Field | Stored as | Notes |
|---|---|---|
| Source | `source` text key | website, email, phone-call, whatsapp, instagram, google-profile, walk-in, referral, other |
| Name | `name` | may be blank |
| Phone | `phone` (+91XXXXXXXXXX) + `phoneKey` (last 10 digits) | duplicate check uses `phoneKey` |
| Email | `email` | lower-cased |
| Area / city | `area` | free text (Vesu, Adajan, Bharuch…) |
| What they want | `wants` text[] | kitchen, wardrobe, whole-home, tv-unit, storage-other |
| Message | `message` | first message or call notes |
| Received at | `receivedAt` | set automatically; editable on Quick add; shown in IST |
| Status | `status` | new, contacted, visit-booked, visited, quoted, advance-paid, lost |
| Owner | `ownerId` → User | default Urvil |
| Lost reason | `lostReason` | budget, timing, chose-another, no-response, not-a-fit; only when Lost |
| Returned | `repeatCount` > 0 | shows the "Returned" badge |
| Phone missing | no phone | shows the "Phone missing" flag |
| Previous lead | `previousLeadId` | set when a new lead re-uses a Lost lead's number |
| Ticket | `customerId` | set by Move to Tickets |
| History | `LeadEvent` rows | every status change, repeat contact, owner change and note, with time, user and source |

Status rules: every lead starts at New; statuses move in any order; every change writes a
`LeadEvent` with its time (the reports read these).

## 4. Duplicate check (spec §3), one function for every route

`backend/server/leads.ts → intakeLead(input, via)` is the only way a lead is created. Website,
email, Quick add and `/api/leads` all call it.

1. Normalise the phone: strip spaces, dashes, brackets; drop a leading 0; add +91 to a 10-digit Indian number. `phoneKey` = last 10 digits.
2. An **open** lead (any status except Lost) with that `phoneKey` → no new lead. Add a `LeadEvent` "Repeat contact via [source]" with the new message, fill blank email/area/name (never overwrite), `repeatCount + 1`.
3. Only a **Lost** lead has that number → create a new lead with `previousLeadId` = the Lost one.
4. No phone → match an open lead by email the same way; no match → create the lead flagged Phone missing.
5. Runs in one database transaction, so two submissions at once can't make two leads.

Matching is on the last 10 digits, so 099256 18895, 9925618895 and +91 99256 18895 are the same number.

## 5. Phases

Each phase: work branch from `garage-migration` → build → `npm run check` → browser test on
localhost (staging DB) → commit → merge → push → Urvil deploys. One database migration (L1) for the
whole feature; it follows `live-db-migration-runbook` (backup, then apply with
`OWNER TO modusys_app`).

### L1. Database (additive only)

New tables, nothing existing changed:

- `Lead`: the fields in §3, plus `createdAt`, `updatedAt`, `deletedAt`.
- `LeadEvent`: `leadId`, `kind` (created, status, repeat, owner, note, moved-to-ticket, field), `fromStatus`, `toStatus`, `source`, `text`, `userId`, `createdAt`. Indexed on (`kind`, `createdAt`) for the reports.
- `LeadApiKey`: `name`, `keyHash` (SHA-256, the key itself is shown once), `lastUsedAt`, `revokedAt`, `createdById`.
- `LeadIntakeLog`: every call to `/api/leads` and the website webhook: key or route, status code, outcome, lead id, time. No message bodies.

The existing `WebsiteInquiry` receipt table stays: it still blocks retried website submissions.

Apply on staging, then live with the runbook.

### L2. Leads tab (web)

- CRM tabs become **Tickets · Leads · Tasks** (`/crm?tab=leads`). Tickets stays the default.
- Board with the 7 statuses as columns, drag and drop, same look as Tickets (reuse the pipeline card / column pattern and `stageColorTokens`). Filters: source, owner, "Returned", "Phone missing", search by name / phone / area.
- Card: name (or phone), source icon, what they want, area, received date, owner, Returned and Phone missing badges, red mark when it has sat at New for more than 24 h.
- Side panel: all fields (editable), status, owner, lost reason (asked when moved to Lost), WhatsApp / Call / Email buttons, internal note box, full history.
- **Move to Tickets** button (only at Advance paid; Super Admin can use it earlier after a confirm): creates the Customer in the first Tickets stage (name, phone, email, city = area), writes the lead's message and history summary as the ticket's first note, links `Lead.customerId`. A moved lead shows "Moved to ticket" with a link.
- Shared status / source / wants lists in `shared/constants/leads.ts` so the phone app can use the same.
- API routes (thin, work in `backend/server/leads.ts`): list, get, update, add note, move to ticket.
- Who can see it: everyone with CRM access (as Tickets). Delete: Super Admin only (soft delete).

### L3. Website form → Leads

- `/api/webhooks/thefurn-inquiry` calls `intakeLead(…, "website")` instead of creating a Customer. Website payload maps to Source = Website, area = city, wants from inquiry type, message, received at = submitted at.
- The "Website Inquiry" stage stays in Tickets for the cards already there (decision 1); nothing new goes into it.
- Existing live tickets in that stage: a one-time script copies each into Leads (Source = Website, status New, its first note as the message, received at = ticket created date, linked to the ticket). The tickets themselves are not changed. Dry run first, applied on live only with an explicit yes.
- No change needed on the website (same webhook, same secret).

### L4. Quick add (web / PWA)

- One mobile-first screen `/crm/leads/new`, opened from a "+ Lead" button in the Leads tab and from a home-screen shortcut (PWA manifest `shortcuts`).
- Order: Source buttons (Phone call, WhatsApp, Instagram, Google profile, Walk-in, Other) → Phone (number keypad) → Name → What they want (chips) → Area → Message → Received at (defaults to now).
- As the phone is typed (10 digits), it shows "Existing lead: [name], [status]" with **Add to this lead**; saving then records a repeat contact instead of a new lead.
- Target: under 30 seconds on a phone.

### L5. info@ email → Leads

- info@thefurn.co is on **Google Workspace**. Modusys reads the mailbox every 5 minutes (Coolify scheduled task calling a cron route, same pattern as `cron/cleanup-old-photos`, `CRON_SECRET`).
- Access, read-only: preferred a Google Workspace service account with read-only Gmail access to info@ only; fallback IMAP with an app password if Workspace allows it. Urvil has the info@ account; which of the two is used is settled at the start of L5 (see §7, decision 3).
- Each new mail: Source = Email, sender name and address, subject + body as message, a phone number picked from the body if there is one, then `intakeLead`. Remembers the last mail read so nothing is taken twice.
- Skipped: no-reply senders, newsletters (List-Unsubscribe header), invoices / receipts, our own outgoing mail, and a block list Urvil can edit in Leads settings.
- Never sends, labels or deletes anything in the mailbox.
- Built (8 Dec 2026): service account `modusys-mail-reader` (Cloud project "My First Project", key-creation block overridden for that project only), domain-wide delegation with `gmail.readonly` only. Code: `shared/leads-email.ts` (skip rules, phone pick-up, body clean-up), `backend/server/lead-email-intake.ts`, cron route `POST /api/cron/leads-email` (`CRON_SECRET`). "Already read" = a `LeadIntakeLog` row (route `email`, keyId `gmail:<id>`) for every mail looked at, so no database change. Job portals, Google notices and payment mail are blocked by default.
- Settings (Coolify, runtime): `LEADS_GMAIL_KEY_JSON` (the key file, base64), `LEADS_EMAIL_SINCE` (go-live time; nothing before it is read; without it the job does nothing), optional `LEADS_GMAIL_MAILBOX` (default info@thefurn.co) and `LEADS_EMAIL_BLOCK` (comma list of addresses / @domains). The block list is a setting for now; editing it in Leads settings would need a small table (later, if wanted).

### L6. `/api/leads` for other tools

- `POST /api/leads`, JSON with the §3 field names. Required: `source`, plus `phone` or `email`.
- `X-API-Key` header; keys created and revoked by Super Admin in Leads settings (shown once, stored hashed). HTTPS only (Cloudflare / Coolify). 60 requests a minute per key.
- Replies: 201 `{ ticket_id, result: "created" | "merged" }` (ticket_id = the lead id, as the spec names it), 400 bad input, 401 bad or revoked key, 429 too many.
- Every call logged in `LeadIntakeLog`. Later the website form can move onto this endpoint too.
- Built (8 Dec 2026): keys under CRM → Leads → **API keys** (Super Admin). Key format `mlk_…`. `mergeIntoId` is refused on this route. Create / revoke go to the audit log. No database change (the `LeadApiKey` table came with L1).

### L7. Reports (+ CSV)

On a "Reports" view inside the Leads tab, IST throughout:

1. **Leads by source per week** (Monday–Sunday): one row per week, one column per source, totals; new leads and repeat contacts shown separately.
2. **Studio visits per month**: leads moved to Studio visit booked, and to Visited, by source.
3. **Funnel per month** (New, Contacted, Visited, Quoted, Advance paid) and **leads at New for more than 24 h**.
4. Download as CSV for each.

Counts come from `LeadEvent`, so they start on the go-live day (there is no history before it).

### L8. Phone app (in scope, after L4)

The Leads tab and Quick add in the React Native app (`mobile/`), using the same API and shared
lists. Needs a new app version through Play. Until then Quick add works from the phone browser /
home-screen shortcut.

## 6. Rough effort

| Phase | Days |
|---|---|
| L1 Database | 0.5 |
| L2 Leads tab + panel + Move to Tickets | 2–3 |
| L3 Website → Leads (+ moving old Website Inquiry tickets) | 0.5–1 |
| L4 Quick add | 1–1.5 |
| L5 Email | 1–2 (plus Google Admin setup) |
| L6 `/api/leads` + keys | 1 |
| L7 Reports + CSV | 2 |
| **Total** | **about 10–14 working days** |
| L8 Phone app (Leads + Quick add) | 2–3 |

## 7. Decisions (Urvil, 7 Dec 2026)

1. **Old Website Inquiry tickets on live:** copy each into Leads and leave the original ticket untouched. The copied lead links to its ticket (`customerId`) and shows "Already a ticket". Because those tickets stay in the "Website Inquiry" stage, that stage is **kept in Tickets** (new submissions stop going there); it can be removed later once the team has moved those cards on and it is empty.
2. **Phone app:** in scope now (L8). Quick add on the phone browser / home-screen icon ships first (L4), then Leads + Quick add inside the Android app.
3. **info@ access:** Urvil has the info@thefurn.co Google account. Read-only access to that one mailbox only. Setup is chosen in L5: a service account with Gmail read-only scope (truly read-only, needs the Workspace admin console) or, if Urvil's account is not a Workspace admin, an app password on info@ (needs 2-step verification on info@; Modusys's code only reads, but the password itself is not limited to reading).
4. **Default owner:** Urvil's Modusys account.
5. **Move to Tickets:** only at Advance paid. Super Admin can override with a confirm for a rare exception.

6. **26 Dec 2026:** Website Inquiry and Upcoming Inquiry moved from Tickets to the start of the Leads board, as the same customer cards. Move to Tickets now lands in Inquiry.

## 7b. Build notes (L1–L3, 7 Dec 2026)

- Branch `work-leads-l1-l3`. Migrations `20261207120000_add_leads` (4 new tables) and `20261207130000_website_inquiry_lead_id` (one new column on `WebsiteInquiry`); both applied on staging.
- New setting **`LEADS_DEFAULT_OWNER_EMAIL`** (Coolify, runtime only): the email of Urvil's Modusys account. Without it new leads have no owner.
- Copy script for decision 1: `backend/scripts/copy-website-inquiries-to-leads.ts --db-host <host> [--apply]` (dry run by default, safe to run twice).
- Live order: back up → apply both migrations (with `OWNER TO modusys_app` for the 4 new tables) → set `LEADS_DEFAULT_OWNER_EMAIL` → merge and deploy → run the copy script (dry run, then `--apply`).

## 8. Acceptance (spec §6)

- [ ] A test mail to info@ appears as a lead (Source = Email) within 5 minutes; nothing is sent back.
- [ ] On a phone, a call lead goes in through Quick add in under 30 seconds, Source = Phone call.
- [ ] 099256 18895, 9925618895 and +91 99256 18895 give one lead with two "Repeat contact" history entries.
- [ ] A number that matches only a Lost lead creates a new lead linked to the old one.
- [ ] `POST /api/leads` with a valid key → 201; without a key → 401; a repeat phone → "merged".
- [ ] Website form submissions arrive in Leads (Source = Website) with the fields filled; old Website Inquiry tickets are copied into Leads and the tickets are unchanged.
- [ ] Move to Tickets creates the ticket in Tickets with the lead's details and links back.
- [ ] Weekly source report and monthly studio-visit report match a hand count of the test leads; both download as CSV.
- [ ] No auto-replies anywhere; the old Google Sheet untouched; Tickets otherwise unchanged.
- [ ] All test leads removed from staging and live afterwards.
