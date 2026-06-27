# NSA Full Demo Script — Workflows A + B + C

**Status:** R.9 final cut. Reflects R.8 outbound-conversation flow, R.9
inbox sub-filters, realistic cover letters, and quoting EmailConnection
fix.

**Target runtime:** 7–8 minutes total.
**Setup pre-req:** see `PRE_DEMO_CHECKLIST.md` and walk through it before
the live demo. Seeds must be fresh, dev servers up, Claude API key
loaded, browser at 100% zoom.

The three workflows share one inbox, one contacts list, one pipeline.
Sell the unification — *"every email, quote, candidate, contractor on
the same audit trail"* — between workflows.

---

## Opening (15s)

> "NSA Security Consultants runs three workflows back-to-back every
> week: client quote requests, job staffing with their contractor pool,
> and recruiting new operators from PSIRA-registered training facilities.
> I'm going to show all three on one system in about eight minutes.
> Everything happens in the same inbox, same audit trail — no
> spreadsheets, no separate tools."

---

## Workflow A — Quoting (2:00)

> "First workflow: a client emails NSA with a security request. Watch
> how that becomes a costed quote in under two minutes."

### A.1 — Inbox → Quoting → Inquiries (15s)

1. Sidebar → **Inbox**.
2. Workflow chip → **Quoting**. Secondary chip row appears → **Inquiries**.
3. List narrows to 4 client inquiries. Point at the sender names —
   Sarah from Acme Events, Reza from Discovery, M. van Heerden from
   the Pretoria Embassy, Hilton Sandton.
4. Click **"Quote request — 6 armed guards, 12 June gala"**.

### A.2 — Read the email + Parse (20s)

1. Conversation pane shows Sarah's full email — venue, date, 6 armed
   guards, 8 hours, attendance, liaison contact.
2. Header → click **"Parse for Quote"**.
3. Dialog shows the text seeded into the parser; **click Parse**.
4. ~8s pause for live Claude call.
5. Parser drawer slides in showing extracted fields: client name,
   personnel count = 6, role type = armed_guard, start/end times,
   location. AI confidence ~0.9.

> "Note: this is a live Claude vision call. The model has never seen
> Sarah's email before today. Everything you see was extracted in
> real-time."

### A.3 — Approve + Quote (30s)

1. Drawer → **Approve & Generate Quote**.
2. Lands on `/billing/quotes/<new>` with line items pre-filled from
   the rate card — 6 armed guards × 8 hours × R-rate, VAT applied.
3. Walk the audience through the line items briefly.
4. **Send Quote** → email modal opens with Sarah's address pre-filled
   and a pre-rendered PDF attachment.
5. Cancel out of the email modal (we don't actually send during the
   demo). Mention: "In production this would be the same as hitting
   Send on any quoting tool — just with everything pre-loaded."

### A.4 — Convert to Invoice (15s)

1. From the quote detail → **Convert to Invoice**.
2. Invoice opens with line items + totals carried across.
3. Status indicators visible on the original deal in the kanban
   (one quick hop): **Quoted** stage.

### A.5 — Tie back to inbox (15s)

1. Inbox → Quoting → **Quotes Sent** sub-tab. *(Currently empty in the
   seed; mention this is where future outbound quote correspondence
   will live as the workflow extends — same architecture as
   recruitment correspondence in Workflow C.)*
2. Return to **Inquiries** → click any other inquiry to show variety
   (Discovery weekend, Pretoria embassy, Hilton VIP).

**Closing transition:**
> "That's quote-to-invoice in two minutes. Same email, same client,
> never re-typed. Now — the people who staff those jobs."

### A — Fallback moves

- If live parse hangs or errors: pull up an already-parsed conversation
  (Discovery, Hilton, embassy) and continue from A.3 onward. Narrate
  the gap: "We can also re-open any past parse — here's one from
  last week."
- If quote generation 500s: have a pre-built quote ready under
  `/billing/quotes` — open it directly and continue from A.4.

---

## Workflow B — Jobs + Contractors (2:30)

> "Once Sarah accepts the quote, that deal flips to Confirmed and
> we need to staff it. NSA has a contractor pool — let's see how
> we assign them."

### B.1 — Pipeline (15s)

1. Sidebar → **Jobs**. The Security Operations kanban opens.
2. Six lanes visible: Inquiry → Quoted → Confirmed → Staffed → In
   Progress → Completed.
3. Drag the Sarah / Acme gala card from **Quoted → Confirmed** *(or
   point at an already-Confirmed card if drag-drop is glitchy)*.
4. Click into the **"Hilton Sandton VIP Stay"** card (Confirmed
   stage, has line items + 3 contractors needed).

### B.2 — Deal detail + assignment (30s)

1. Deal detail page shows: client, quote, requirement summary, plus
   an **Assignments** tab.
2. Click **Assignments**.
3. Three assignment slots. Click **Assign contractor** on the first.
4. Picker drawer opens with the manpower pool. Filters at the top:
   PSIRA grade, firearm competency, defensive driving, availability.
5. Filter to **PSIRA Grade A + firearm competency**. List narrows
   to ~6 contractors.
6. Pick the top one — **Lebogang Makaba**. Assignment confirmed.

### B.3 — Availability conflict moment (20s)

1. Try assigning the same Lebogang to a second overlapping job
   (open a second deal in another tab, or use the demo seed which
   has a deliberate conflict ready).
2. Conflict warning appears: *"Lebogang Makaba is already assigned
   to Hilton Sandton VIP Stay during this window."*
3. Either confirm (override, demo only) or back out.

> "We catch double-bookings at assignment time, not on the day. Saves
> a phone call you don't want to make."

### B.4 — Calendar view (15s)

1. Sidebar → **Calendar** (security/calendar).
2. Month view shows the 3 confirmed jobs + their individual
   contractor assignments as side-bars under each day.
3. Toggle to week view → see overlapping shifts visually.

### B.5 — Manpower → recruitment lineage (20s)

1. Sidebar → **Manpower** (security/contractors).
2. List of ~20 active contractors.
3. Click **Anika Reddy** (from Group D's promoted batch — R.6
   lineage).
4. Detail page → scroll to **Recruitment History** section.
5. Shows the full state-machine journey: `pending_review` →
   `flagged_for_review` → `called_in` → ... → `passed_assessment`,
   with timestamps and operator names.

> "Anika joined NSA seven months ago through the recruitment
> workflow you're about to see. Every step audited, no missing
> paper trail."

**Closing transition:**
> "That's how a deal becomes a confirmed job with staffed contractors.
> Last workflow — recruiting the people who fill those slots."

### B — Fallback moves

- Drag-and-drop on the kanban can be flaky. If it stalls, click the
  card and use the stage dropdown in the detail header instead.
- Contractor filter UI can be slow first paint — narrate "the filter
  panel is loading" rather than letting the silence stretch.

---

## Workflow C — Recruitment (2:30)

> "Final workflow: NSA processes about a hundred candidates a month
> from training facilities. Same parser idea as Workflow A, but for
> candidate documents instead of client requests."

*(Use `RECRUITMENT_DEMO_SCRIPT.md` verbatim for the detailed
beat-by-beat. The key points to hit in the full demo:)*

### C.1 — Inbox → Recruitment → Applications (10s)

- Inbox → Recruitment → Applications chip. 5 cover letters listed.
- Open **Sibusiso Mthembu (please review)** — the live-parse target.
  His cover letter has the Grade A + 8-years + multi-language profile.

### C.2 — Live parse + checklist (30s)

- **Parse Candidate** → ~10s Claude vision call → drawer with 12/12
  checklist. Walk through PSIRA Grade A, firearm current, recent
  training, multiple references.

### C.3 — Approve & Call In (10s)

- **Approve & Call In** → status flips to `called_in`. Toast.
- Hop to Inbox → Recruitment → **Correspondence** → show the
  "Interview invitation" thread that just appeared. *(One source of
  truth — same email, two views.)*

### C.4 — Auto-suggest banner + Form Group (20s)

- Sidebar → Recruitment → Candidates → Awaiting Assessment tab.
- Auto-suggest banner: *"6 candidates ready. Auto-form Group #4
  at Vanderbijlpark Practical Shooting Club?"*
- Click **Form Group**. Group #4 lands at `range_contacted` with the
  booking email already fired.

### C.5 — Pick a date from the inbound reply (20s)

- Recruitment → Groups → click **Group #1** (Brakpan,
  range_contacted).
- Range correspondence section shows the actual inbound email from
  Brakpan with 3 proposed weekends. Each date has a **"Select this
  date"** button right under the email body.
- Click the middle date. Confirm. 7 emails fire: 1 to range, 6 to
  candidates. Status → `confirmed`. Candidates → `assessment_booked`.

### C.6 — Range detail page (15s)

- Sidebar → Recruitment → Ranges → click **Brakpan Shooting Range**.
- Sidebar shows range identity. Conversation section shows
  Group #1's thread now with 4 messages (booking req, range reply,
  date confirmation, optional). Upcoming bookings section shows
  Group #1.

> "All correspondence with a range, in one panel. The team can see
> who they've talked to, when, and what's coming up."

### C.7 — Completed group → manpower (15s)

- Recruitment → Groups → **Group #3 (completed)** → scroll to
  "Promoted to Manpower" panel.
- Click **Anika Reddy** → land on her manpower record with
  recruitment history. (Same person from Workflow B's lineage beat.)

**Closing transition:**
> "Three workflows, one platform, one audit trail. Joseph's team
> handles all three every week — this is how they scale without
> adding ops headcount."

### C — Fallback moves

- Live parse fails → fall through to `candidate-live-parse-fallback`
  cache entry (already wired in R.8). Same Sibusiso profile lands;
  narrate "and if our Claude connection drops, we cache the recent
  profile so the workflow stays operational."
- Banner doesn't appear → manually navigate Recruitment → Groups →
  Form New Group and follow Path B.

---

## Closing (10s)

> "Three workflows, eight minutes. NSA scales their security operations
> with one platform that handles client work, contractor staffing, and
> the recruitment pipeline. Full audit trail, no separate tools, no
> manual paper. Questions?"

---

## Time budget breakdown

| Section | Target | Cumulative |
|---|---|---|
| Opening | 15s | 0:15 |
| Workflow A — Quoting | 2:00 | 2:15 |
| Workflow B — Jobs + Contractors | 2:30 | 4:45 |
| Workflow C — Recruitment | 2:30 | 7:15 |
| Closing | 10s | 7:25 |
| Buffer | 35s | 8:00 |

If a section runs hot, the recruitment fallback (skip Step C.6 — range
detail page) cuts 15s. If running cold, slow down on C.2 (the live
parse beat) — that's the audience's "wait, really?" moment.

---

## Three solo dry-runs before NSA

Run this script three times solo before the live demo.

**Dry-run 1 — happy path:** all three workflows back-to-back at
presentation pace. Goal: muscle memory. Time each section; if any runs
>30s over, trim narration.

**Dry-run 2 — live moments:** specifically rehearse A.2 (quote parse)
and C.2 (candidate parse). Both are live Claude calls and the
"wait, really?" beat depends on them landing cleanly. If either
consistently takes >15s, pre-warm by parsing a throwaway message
before the demo starts.

**Dry-run 3 — recovery:** deliberately break the riskiest moments
without panic:
- A.2 fails → fall back to a pre-parsed conversation.
- B.3 doesn't show conflict → skip ahead, narrate "we'd see a warning
  here in the conflict case."
- C.2 fails → fall back to cached Sibusiso profile.
- Banner missing in C.4 → manual Form Group.

Each recovery should sound like a feature, not a failure.

---

## Hand-off: Nick's cold-start sequence

See `PRE_DEMO_CHECKLIST.md`. Short version:

1. `cd backend && npm run dev` (port 4002)
2. `cd frontend && npm run dev` (port 5173)
3. `npm run reset:recruitment -- --yes && npm run seed:recruitment` (in
   backend/) — fresh recruitment data.
4. `npx tsx scripts/seed-nsa-quote-requests.ts` — quote conversations
   linked to the quoting EmailConnection.
5. Browser → http://localhost:5173 → log in as
   joseph@zorah.ai / Dealer2026!Access.
6. Pre-open three tabs: Inbox, Jobs, Recruitment → Groups.
7. Walk the script.
