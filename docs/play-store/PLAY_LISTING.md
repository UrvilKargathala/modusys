# Google Play: answers to copy into the Play Console

App: **Modusys** (`com.modusys.app`), THE FURN PROJECTS LLP. Written 01/12/2026 to match
https://modusys.co.in/privacy and what the app actually does. If the app changes (new permission, new
service), update this file and the privacy page together.

---

## 1. Store listing (Grow users → Store presence → Main store listing)

**App name** (30 max)
```
Modusys
```

**Short description** (80 max, this one is 75)
```
Work app for Modusys staff: attendance, CRM, customers, tasks and leaves.
```

**Full description** (4000 max)
```
Modusys is the work app for the staff of THE FURN PROJECTS LLP, a modular kitchen, wardrobe and interiors company in Surat.

Your account is created by your administrator. There is no public sign-up, so you need a Modusys account to use the app.

ATTENDANCE
• Check in and out with one tap: the app takes a selfie and records where you are, at that moment only
• See your month at a glance: present, late, leave and absent days
• Managers see the team's attendance and reports

CRM AND CUSTOMERS
• Every customer from first enquiry to site completion, by stage
• Add customers and architects, move them between stages, call or message them
• Chat with your team on each customer, with photos, voice notes and PDFs
• See each customer's quote figures

TASKS AND LEAVES
• Your tasks with due dates; swipe to complete
• Apply for leave and follow its approval; managers approve on the go

NOTIFICATIONS AND SECURITY
• Alerts for new tasks, messages and approvals
• Sign in with Face unlock or fingerprint instead of your password
• Your data stays with your company: no ads, nothing sold

Quotes and purchase orders stay on the Modusys website, modusys.co.in.

Privacy policy: https://modusys.co.in/privacy
```

**App icon**: 512 × 512 PNG. Waiting on the logo choice (`docs/brand/logos`); the current app icon can be
exported meanwhile.
**Feature graphic**: 1024 × 500 PNG. Waiting on the logo choice.
**Phone screenshots**: `docs/play-store/screenshots/` (1080 × 2160). Need at least 2; only
`01-attendance.png` so far. The rest are to be taken on the demo account (section 6) so no real
names, figures or customers appear.

**App category**: Business · **Contact email**: developer@modusys.co.in · **Website**: https://modusys.co.in

---

## 2. Data safety (Policy → App content → Data safety)

**Overview questions**
| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS only) |
| Do you provide a way for users to request that their data is deleted? | **Yes** → URL `https://modusys.co.in/privacy#delete-account` |

**Data types**: tick each one below. For every type: **Collected = Yes, Shared = No** (Firebase,
OpenStreetMap and Anthropic act as service providers for us, which Google does not count as sharing),
**Processed ephemerally = No**, **Required** unless marked optional.

| Category → type | Optional? | Purposes to tick |
|---|---|---|
| Location → **Precise location** | Required | App functionality |
| Personal info → **Name** | Required | App functionality, Account management |
| Personal info → **Email address** | Required | App functionality, Account management |
| Personal info → **Phone number** | Required | App functionality, Account management |
| Personal info → **User IDs** | Required | App functionality, Account management |
| Messages → **Other in-app messages** (customer chat) | Optional | App functionality |
| Photos and videos → **Photos** (check-in selfie, chat photos) | Required | App functionality |
| Audio → **Voice or sound recordings** (chat voice notes) | Optional | App functionality |
| Files and docs → **Files and docs** (chat PDFs, drawings) | Optional | App functionality |
| App activity → **Other user-generated content** (customers, tasks, leaves, notes) | Required | App functionality |
| App info and performance → **Crash logs** | Required | Analytics (fixing problems) |
| Device or other IDs → **Device or other IDs** (push token) | Optional | App functionality |

**Do not tick**: Approximate location (only precise is read), Financial info, Health and fitness,
Contacts, Calendar, Web browsing, Installed apps, Emails, SMS. **Biometrics are not collected**: Face
unlock and fingerprint stay on the phone.

---

## 3. Content rating (Policy → App content → Content rating)

- Email: developer@modusys.co.in · Category: **All other app types** (not a game)
- Violence, fear, sexuality, language, crude humour, drugs, alcohol, tobacco, gambling, simulated gambling: **No** to every question
- Does the app let users interact or exchange content? **Yes**. Users can message each other in customer chats (private to staff of one company; no public posting)
- Does the app share the user's current physical location with other users? **Yes**. Managers see where staff checked in
- Can users buy digital goods? **No**
- Is it a web browser or search engine? **No**

Expected result: **Everyone / 3+** in most regions (IARC). The interaction and location answers add
the notices "Users interact" and "Shares location"; that's expected for a work app.

---

## 4. Other App content items

| Item | Answer |
|---|---|
| Privacy policy | `https://modusys.co.in/privacy` |
| App access | **All or some functionality is restricted** → add the demo login from section 6 with the note: "Accounts are created by the company admin; use this login." |
| Ads | **No, my app does not contain ads** |
| Target audience and content | Age group **18 and over** only. Appeals to children: **No** |
| News app | No |
| COVID-19 contact tracing | No |
| Government app | No |
| Financial features | **My app doesn't provide any financial features** |
| Health | No health features |
| Data safety | Section 2 |

---

## 5. Production release

Test and release → Production → **Countries / regions** → add **India** → **Create new release** →
**Add from library** (the 1.0.1 (2) bundle already on internal testing) → release notes:
```
New sign-in screen, Face unlock / fingerprint sign-in, smaller tab bar while scrolling, and fixes.
```
→ Next → Save → **Send for review**. A first review usually takes 1–7 days.

---

## 6. Demo account (still to do, by the admin on the live site)

- A staff user such as `playreview@modusys.co.in`, role **staff**, with a strong password used only for Google.
- Give it 3–5 made-up customers (e.g. "Demo – Patel Residence", Surat), 2 tasks and one leave request,
  so Google's reviewer and the screenshots show working screens without real names or figures.
- Put the email and password in App access (section 4) **only in the Play Console**, never in this file.
