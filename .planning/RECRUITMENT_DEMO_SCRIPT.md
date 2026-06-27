# Recruitment Demo Script — Workflow C

**Status:** R.7 ships the seed data this script depends on.
**Target runtime:** ~2 minutes (Workflow C alone). Full demo arc (A + B + C) targets 7–8 minutes.
**Pre-req:** `npm run seed:recruitment` has been run against the dev DB.

This is the canonical walk for the third workflow. Workflows A (quote
automation) and B (contractor staffing) have their own scripts in
`.planning/NSA_DEMO_BUILD.md`.

---

## Opening transition (10s)

> "Now the third workflow — recruitment. NSA processes about 100
> candidates a month from training facilities. Same parser concept as
> quoting, but for candidate documents. Watch how a fresh email becomes
> a contractor on the roster in under two minutes."

---

## The flow (1:50)

### Step 1 — Inbox, filter to Recruitment → Applications (10s)

1. Sidebar → **Inbox**
2. Workflow filter chip at the top of the conversation list → click
   **Recruitment**. The secondary chip row appears: **All / Applications /
   Correspondence**. Click **Applications**.
3. Conversation list narrows to 5 candidate cover letters. Point at the
   unread badges and the structured cover-letter bodies (PSIRA grade,
   experience bullets).
4. Click the **"Application — Sibusiso Mthembu (please review)"**
   conversation (the one not yet parsed — newest, top of list).

### Step 2 — Live parse (15s)

1. The conversation pane shows the email body + 3 PDF attachments
   (ID, training, references).
2. Click **"Parse Candidate"** in the conversation header.
3. ~10s pause while the live Claude vision call runs.
4. Right-side drawer slides in with extracted data:
   - Name, ID number, date of birth, phone
   - Training facility, PSIRA grade, firearm + first aid expiry
   - 3 references, languages
   - 12/12 criteria pass

**Safety net:** if the Claude API is unreachable (no internet at the
venue), the parser falls back to the `candidate-live-parse-fallback`
cache entry — a clean 12/12 profile for Sibusiso Mthembu (the same
person named in the conversation). The drawer looks identical from the
operator's side. **Confirm this works ahead of time** if demoing offline.

### Step 3 — Candidate detail + checklist (20s)

1. In the parse drawer, click **"Go to Candidate"**.
2. CandidateDetail page loads. Hero card shows the 12-criteria checklist
   — all green ticks.
3. Walk the audience through the checklist for credibility:
   "PSIRA Grade A, firearm current, first aid current, medical current,
   approved facility, recent training, two references, ID on file..."

### Step 4 — Approve & call in (10s)

1. Top-right of the candidate page → **"Approve & Call In"** button.
2. Confirmation modal → **Confirm**.
3. Status badge flips to **called_in**.
4. Toast: "Interview email logged for sibusiso.mthembu@…".
5. Briefly swap to Inbox → Recruitment → **Correspondence** to show the
   "Interview invitation" thread that just landed there. *(Single source
   of truth — same email, two lenses.)*

### Step 5 — Awaiting Assessment + auto-suggest banner (10s)

1. Sidebar → **Recruitment → Candidates**.
2. Status tabs along the top. Click **"Awaiting Assessment"**.
3. Tab shows 6 candidates: Ayesha Singh, Themba Sithole, Justin Wilson,
   Khanyisile Khumalo, Damian Reddy, Faruk Omar.
4. The **auto-suggest banner** is visible at the top: *"6 candidates ready
   for assessment. Auto-form Group #4 at Vanderbijlpark Practical Shooting
   Club?"* — point it out. The system noticed and proactively suggests.
5. Say: "These six have cleared fingerprinting. Rather than reminding the
   operator, we offer one-click formation."

### Step 6 — Form a new group (live) (20s)

Two paths — pick one based on flow.

**Path A (banner — recommended):** click **"Form Group"** on the banner.
The new group lands at **range_contacted** with the booking email already
fired to Vanderbijlpark.

**Path B (manual):** sidebar → **Recruitment → Groups**, top-right →
**"Form New Group"**. 3-step dialog (select 6 → pick range → confirm).
Use Path B only if you want to demo the manual workflow.

Either way: lands on the new group's detail page. Status:
**range_contacted**. The **range booking request** is visible at the
top of the page in the correspondence section. Quickly hop to Inbox →
Recruitment → Correspondence → see the thread there too. Six candidates
now in **grouped** status.

### Step 7 — Existing group at range_contacted → confirm date (20s)

1. Back to **Recruitment → Groups**.
2. The seeded **Group #1** (Brakpan Shooting Range, range_contacted)
   shows three proposed dates from the range.
3. Click into it. The **Range correspondence** section now shows the
   actual inbound reply from Brakpan — three weekend dates listed in
   the email body — with **"Select this date"** buttons rendered
   directly underneath each date.
4. Click **"Select this date"** on the middle option (~21 days out).
5. Confirm. 7 emails fire: 1 range confirmation + 6 candidate
   "assessment scheduled" emails. Status: **confirmed**. Candidates flip
   to **assessment_booked**. Range detail page (`/recruitment/ranges/
   <brakpan>`) now shows the booking confirmation in Brakpan's
   conversation thread — point this out for the audit-trail beat.

### Step 8 — Completed group → promoted to manpower (15s)

1. Back to **Recruitment → Groups**.
2. The seeded **Group #3** (Vanderbijlpark, completed) shows the green
   "Promoted to Manpower" panel with 6 names:
   - Lebogang Makaba, Precious Mahlangu, Tumi Nkosi,
     Arnold Witbooi, Anika Reddy, Siyabonga Zwane.
3. Click **Anika Reddy**'s name.
4. Landing: contractor detail page in `/security/contractors`. The
   **Recruitment History** section is visible — showing the candidate's
   full state-machine journey from `pending_review` through
   `passed_assessment` with timestamps.

---

## Closing (10s)

> "From inbox to manpower in one platform. Full audit trail, automated
> checklist, no spreadsheets. Joseph's team handles a hundred of these
> a month — this workflow scales without adding ops headcount."

---

## What the seed data looks like

After `npm run seed:recruitment`, the tenant has:

| Status               | Count | Used for |
|----------------------|-------|----------|
| `pending_review`     | 4     | Inbox demo (Sibusiso + 3 unreviewed) |
| `flagged_for_review` | 2     | "Operator override" demo (optional) |
| `rejected`           | 3     | Distribution variety |
| `called_in`          | 5     | "Interview pending" filter |
| `do_not_use`         | 2     | Blocklist demo (1 criminal, 1 failed assessment) |
| `awaiting_assessment`| 6     | **Step 6 live group formation** |
| `grouped`            | 6     | **Step 7 — Group #1 (range_contacted)** |
| `assessment_booked`  | 6     | **Group #2 (confirmed)** |
| `passed_assessment`  | 6     | **Step 8 — Group #3 (completed, promoted)** |
| **Total**            | **40** | |

Plus 5 inbox conversations (4 pre-parsed, 1 live-parse target),
3 assessment groups, 6 promoted contractors, and a recruitment
EmailConnection so the workflow filter chip lights up.

---

## Three solo walkthroughs — Nick's prep

After R.7 lands, run the full demo arc three times solo before the live
demo. Target: **7–8 minutes total** across Workflows A + B + C
(2–3 min per workflow).

### Walkthrough 1 — happy path (no curveballs)

Run all three workflows back-to-back at presentation pace. Goal:
muscle memory for the click order. Time each workflow:

- Workflow A (quote automation): target ~2 min
- Workflow B (contractor staffing): target ~2-3 min
- Workflow C (recruitment): target ~2 min

If any workflow runs >30s over target, identify which step is
slow and trim.

### Walkthrough 2 — verify the live moments

The two live AI calls are the riskiest moments. Practice both:

- **Workflow A live parse** — quote request email through Claude.
- **Workflow C live parse** — candidate PDF through Claude vision.

For each: confirm the call completes within ~10s. If consistently slow
(>15s), pre-warm by parsing a throwaway message before the demo starts.

**Offline fallback test:** disable network mid-demo to confirm the
cache fallback kicks in for the recruitment live-parse step. The
`candidate-live-parse-fallback` cache entry should return a clean 12/12
Sibusiso Mthembu profile. If it doesn't, fix before demo day.

### Walkthrough 3 — recovery rehearsal

Deliberately break each demo at the riskiest moment and recover
without panic:

- Workflow C, Step 2: live parse fails → fall back to the cached
  conversation (click any pre-parsed conversation instead, click "View
  Candidate", continue from Step 3). Practice this transition without
  it sounding like a fallback.
- Workflow C, Step 6: group formation fails (e.g. validation error) →
  navigate directly to the seeded **Group #1** and resume from Step 7.
- Workflow C, Step 8: contractor detail page slow → narrate the
  Recruitment History feature while it loads.

---

## Specific things to verify before each walkthrough

| Check | How |
|---|---|
| Seed has run | `npm run seed:recruitment` reports "0 created, N existing" |
| Recruitment intake email connection exists | Inbox workflow filter shows "Recruitment" chip |
| 6 manpower contractors visible | `/security/contractors` shows ≥6 active contractors |
| Group #1 has proposed dates | `/recruitment/groups/<id>` shows 3 date buttons |
| Group #3 has 6 passed members | `/recruitment/groups/<id>` shows green promotion panel |
| Live parse Claude key set | `ANTHROPIC_API_KEY` in backend `.env` |
| Cache fallback ready | `seed-data/recruitment-parse-cache.json` contains `candidate-live-parse-fallback` |

If any check fails, run `npm run reset:recruitment -- --yes` then
`npm run seed:recruitment` to start from a clean slate.

---

## Iteration notes

If a Tuesday-Friday dry-run reveals demo-flow gaps, surface them as
R.8 (polish) work items. Don't patch the seed mid-demo cycle — let it
stabilise, run Nick's three solos, then react.
