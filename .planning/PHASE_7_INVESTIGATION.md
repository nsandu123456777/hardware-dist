# Phase 7 — Investigation Report (Step 1)

10 issues reported. For each: what I can confirm via code reading + curl + Vite probe, what I can't confirm without a browser, and what the fix surface looks like.

I cannot open a browser in this environment, so I can't directly capture Nick's devtools Network tab. Where browser observation is required, I say so and propose how to confirm.

---

## Issue 1 — Calendar still times out

**Backend timing** (live, just now, repeated 3 times):
```
GET /security/assignments/calendar?from=…&to=… → HTTP 200, 16ms / 5ms / 5ms
```

**Phase 6.5 fix is deployed in Vite**:
```
$ curl http://localhost:3000/src/lib/api.ts | grep paramsSerializer
  paramsSerializer: {
```
The `paramsSerializer` is being served. No undefined-as-string param leaks possible from this code path.

**Retry config**: TanStack Query `retry: 1` (queryClient.ts:8), not 3. My Phase 6.5 commit message was wrong about retry depth — but that just means the pre-fix bug would have hung shorter, not longer.

**What I cannot confirm without Nick's devtools**:
- Whether his browser still has the pre-fix axios bundle cached.
- Whether the actual request URL is well-formed.
- Whether some other slow request blocks the render.

**Most likely cause**: Vite HMR + axios singleton. The `api` instance is created at module-load time. HMR replaces the module but the captured `axios.create(config)` instance keeps the original config. **Only a full page reload** (Cmd+Shift+R) re-evaluates the instance with the new `paramsSerializer`. Nick's session probably has the old instance still live.

**Step to verify before any fix**: hard-refresh /security/calendar, watch devtools Network. Should resolve in <100ms with HTTP 200. If it still 400s or hangs, share the request URL.

If hard-refresh doesn't fix it, alternate causes to chase:
- A different page is firing infinite refetches (e.g. CalendarSummary missing memoization, queryKey churning every render — investigate `useCalendarFilters` returning a fresh filter object each call)
- The `usePipeline` hook for the security pipeline returns a different shape than the destructure expects, infinite re-suspend
- Some other hook is firing 4xx in a loop

**Bucket: needs Nick to re-confirm after hard-refresh.** If still broken, deeper investigation. **Trivial / 5 min if it's just a stale tab. Real work if not.**

---

## Issue 2 — Dashboard "Upcoming this week" links don't load

**Confirmed bug, deterministic, reproducible.**

`SecurityDashboard.tsx:267` and `JobRow.tsx:57+79` link to `/security/jobs/${id}?tab=assignments`. **No such route is registered in App.tsx** — only `/deals/:id` resolves to `DealDetail`. Three click sites are 404s.

This was a Phase 5 design slip on my part. The user spec (Phase 0) used "Jobs" naming and proposed `/security/jobs` paths. Phase 1 relabeled the sidebar but I never created the route alias. Phase 5 then introduced the broken links.

**Fix surface**: add `<Route path="security/jobs/:id" element={<DealDetail />} />` in App.tsx. One line. Optionally also `/security/jobs` (list) → reuse Deals.tsx.

**Bucket: Trivial / <10 min.**

---

## Issue 3 — Deal Overview tab shows "No vehicle linked"

**Confirmed. Phase 6.5 fixed the wrong component.**

The "No vehicle linked" string lives at:
- `frontend/src/components/deal-detail/tabs/OverviewTab.tsx:293`
- `frontend/src/components/deals/DealVehicleCard.tsx:72`

`OverviewTab.tsx` is the deal-overview-tab content. It renders Vehicle section (lines 248-302), F&I Products section (line 304+), and Trade-In sections regardless of pipeline — there's no `isAutomotive` or `isSecurityPipeline` check anywhere in the file.

My Phase 6.5 fix passed `isAutomotive={!isSecurityPipeline}` to **DealProfilePanel** (the sidebar) but never touched OverviewTab. The tab is the main content of the page and is wholly automotive.

**Fix surface**: two options, A is simpler.
- **(A)** Build a small `SecurityOverviewTab.tsx` (Client / Job title / Date range / Stage progress / Assignments summary / Quote+invoice summary / Recent activity). In `DealDetail`, render that instead of `OverviewTab` when `isSecurityPipeline`. ~2 hours.
- **(B)** Add `isSecurityPipeline` guards inside `OverviewTab.tsx` to hide Vehicle / F&I / Trade-In sections. Same density, lots of `&&` clauses. ~1 hour but reads worse and risks future drift.

**Bucket: Real work, ~2 hours. Recommend (A).**

---

## Issue 4 — Deal creation flow is automotive

**Confirmed, severe.**

`pages/Deals.tsx:274` button label: `"Add Deal"`.
`components/deals/CreateDealDialog.tsx:148` title: `"Add Deal"`.
`components/deals/CreateDealDialog.tsx:160` passes `showVehicle` unconditionally.
`components/deals/DealFormFields.tsx:164` renders a `VehicleCombobox` with placeholder `"Search vehicle..."`.

No `isSecurityPipeline` branch anywhere. NSA operators clicking "Add Deal" see a dealership form. Nothing about clients, sites, dates, personnel, or roles.

**Fix surface**: new component `CreateSecurityJobDialog.tsx` per Nick's spec. Fields: Job title, Client picker (filtered to `contactType=client`, with inline create), Site auto-fill, Start/End datetimes, Location free text, Estimated personnel, Primary role, Expected value, Notes. On submit: Deal in Security Operations / Inquiry stage + DealContact primary link + owner=current user + branchId from tenant. Lands on `/security/jobs/:id?tab=assignments`.

Need to route the Deals page "Add Deal" CTA (and any Jobs kanban "+" affordance) to this dialog when the user is on the Security Operations pipeline (or, simpler: ALWAYS on NSA, since NSA only has one pipeline).

**Bucket: Real work, ~3-4 hours. Largest single piece in Phase 7. Hero of the demo.**

---

## Issue 5 — Dashboard + Contractors visual density

**Confirmed. Several visible "too colorful" tells:**

- `SecurityDashboard.tsx:79-80`: KPI alert/good card icon box uses `bg-red-200 / bg-emerald-200` — bright marketing-CRM colors. Should be neutral `bg-muted` with a subtle border or dot indicator.
- `SecurityDashboard.tsx:74-75`: KPI card surface uses `bg-red-50/60 / bg-emerald-50/60` on alert/good — same issue.
- `ContractorAvatar.tsx:6-16`: PALETTE has 10 entries including `bg-blue-800 / bg-indigo-800 / bg-teal-800 / bg-emerald-800 / bg-amber-800 / bg-rose-800`. Per Phase 2 Q3 user direction (rank-not-alarm), the avatar palette should be slate/zinc/stone neutrals — not 6 different bright hues.
- `SecurityDashboard.tsx:89`: KPI value uses `text-2xl` — could shrink to `text-xl` for Linear-style density.
- `SecurityDashboard.tsx:78`: Icon box is `h-10 w-10` — could shrink to `h-9 w-9` (or remove the box entirely, just inline the icon).
- Roster snapshot bars: `bg-foreground/70 on bg-muted` — already subtle. Probably fine. Nick says "drop the bright bar colors" — there are no bright bar colors in the roster snapshot, so this might be misremembered, or he wants even more muting.

**Fix surface**: small surgical CSS edits across SecurityDashboard.tsx + ContractorAvatar.tsx. Lower padding (p-3 not p-4 for stat cards), smaller icons (h-9 w-9), kill bright-tone variants, swap avatar palette to slate-only.

**Bucket: Trivial-ish but several touchpoints, ~30-45 min.**

---

## Issue 6 — Calendar can't be demonstrated live (no Create Job CTA)

**Confirmed.** No button on `/security/calendar` to create a job. The dashboard "Upcoming" widget could have a "+ New job" button but doesn't.

**Fix surface**: dependent on Issue 4. Once `CreateSecurityJobDialog` exists, add the "+ New job" CTA on:
- `/security/jobs` page header (replacing Deals.tsx "Add Deal")
- `/security/calendar` page header (new button, opens dialog)
- `/security/dashboard` "Upcoming this week" empty state + a "+" affordance on the section header

**Bucket: Real work, but bundled with Issue 4. ~30 min after the dialog exists.**

---

## Issue 7 — Contact detail page automotive tabs + lifecycle UI

**Confirmed, multiple leaks:**

| File | Line | What |
|---|---|---|
| `pages/ContactDetail.tsx` | 90 | TABS includes `{ value: 'test-drives', label: 'Test Drives' }` |
| `pages/ContactDetail.tsx` | 91 | TABS includes `{ value: 'service', label: 'Service' }` |
| `pages/ContactDetail.tsx` | 346-348 | Floating action button has "Schedule Test Drive" |
| `components/contact-detail/ContactProfilePanel.tsx` | 381-405 | Renders a lifecycleStage Select with all 7 marketing-CRM stages |
| `components/contact-detail/tabs/DealsTab.tsx` | 10, 66-68 | Groups deals by Active / Won / Lost with those exact labels |

NSA contractors all have `lifecycleStage='lead'` from the seed (Contact default) → ContactProfilePanel renders a "Lead" pill on every contractor's profile. That's the user's "doubly compounds the confusion" point.

**Fix surface**:
- Remove `test-drives` + `service` from TABS array (4 lines).
- Remove the "Schedule Test Drive" FAB entry (4 lines).
- Remove the lifecycleStage Select on ContactProfilePanel. Replace with a contactType badge next to the name (~10 lines).
- DealsTab: relabel `Active → Active jobs`, `Won → Completed`, `Lost → Cancelled` for NSA, OR hide the grouping entirely on NSA. Pick one; relabel is friendlier.

**Bucket: Real work, ~1 hour.**

---

## Issue 8 — Contacts list label + segment cleanup

**Confirmed:**

- `pages/Contacts.tsx:427` title text: `'Customers'`. Should be `'Contacts'` for NSA.
- `pages/Contacts.tsx:496` renders `<SegmentTabs>` with the 7 segments from `CONTACT_SEGMENTS` (All / Hot Leads / First-time / Customers / Recent activity / VIP / At Risk / Outstanding). These are marketing-CRM categories. They compete with my Phase 6.5 contactType filter chips above them — two filter rows, one for security taxonomy, one for marketing-CRM taxonomy. Confusing UI.
- The Phase 6.5 contactType filter chips work correctly — verified via API. Default to 'client' applies on the backend. Contractors filtered to "Contractors" chip return 20 results, "Leads" returns 0 (correct — no contact with contactType='lead' in seed). The visible lifecycleStage badge column would show "lead" for contractors though (because Contact.lifecycleStage defaults to 'lead'), so the *column* needs hiding even if the filter is right.

**Fix surface**:
- Change title `'Customers'` → `'Contacts'`. 1 line.
- Hide `<SegmentTabs>` entirely on NSA build (or for all tenants — they're stale marketing-CRM artifact). Comment-toggle in the page. 3 lines.
- Hide the "Stage" column from the default visible columns on NSA. Already managed via `useColumnVisibility('contacts', CONTACTS_COLUMNS)`. Could remove the 'stage' entry from the default-visible set. 1 line.

**Bucket: Trivial, ~15 min.**

---

## Issue 9 — Contacts table sticky cell artifacts

**Confirmed both:**

`pages/Contacts.tsx:821` — table HEADER's sticky cell still has the original:
```
className="w-12 sticky right-0 bg-white relative before:absolute … before:to-black/5"
```
**This is the "top-left corner is white"** — header row's right-most cell is `bg-white`, contrasting with `bg-muted/40` row header background. My Phase 6.5 fix only patched the data cell at line 1010, not the header.

`pages/Contacts.tsx:1010` (my Phase 6.5 fix):
```
className="… bg-background … before:to-foreground/5 …"
```
The `before:to-foreground/5` gradient — `foreground` is a near-black token in light mode. Against a green-tinged neutral background (depending on the active theme palette), the very faint dark fade can look like a green/olive shadow on the left edge. Nick's "green shadow on the left edge of the cell" is this.

**Fix surface**: drop the gradient entirely on both cells; the sticky border + bg distinction is enough. Apply theme tokens to the header (`bg-muted` or `bg-card` to match the rest of the header row). ~4 lines.

**Bucket: Trivial, ~10 min.**

---

## Issue 10 — Marketing-CRM terminology sweep

**Confirmed leaks (NSA-visible surfaces only — automotive components like `AutomotiveDealCard` are inside `/automotive/*` routes, hidden):**

| Component | What |
|---|---|
| `components/contact-detail/tabs/DealsTab.tsx` | "Active / Won / Lost" group headers |
| `components/deals/DealCard.tsx` | check for won/lost styling on deal kanban cards (the Jobs kanban is `Deals.tsx` repointed) |
| `components/pipelines/PipelineBuilderDialog.tsx` | references hot leads / sales pipeline language (settings page only — not in demo path) |
| `lib/contact-segments.ts` | Hot Leads / VIP / At Risk / Customers segments (consumed by `SegmentTabs` on Contacts page) |
| `pages/Contacts.tsx:5` | doc comment: "Segment tabs (All, Hot Leads, Customers, etc.)" |

**Out of scope** (not in NSA demo path):
- `marketing-hub/*`, `campaign-intelligence/*`, `automotive/*`, `fi/*` — sidebar items are hidden.

**Won/Lost on deal kanban**: need to check the Deals kanban specifically — when Nick opens `/deals` (Jobs), does any column or card show "Won"/"Lost" labels? The Security Operations pipeline ends in a "Completed" stage with `isWon=true` per the seed; the kanban could pick up the `isWon` flag and render "Won" anywhere.

**Fix surface**: relabel won/lost to completed/cancelled on the Deals/Jobs surfaces visible to NSA. Trace each render path.

**Bucket: Real work, ~1 hour for the sweep + relabels.**

---

## Summary triage table

| # | Issue | Bucket | Est. |
|---|---|---|---|
| 1 | Calendar timeout | Likely stale browser cache | 5 min (verify) |
| 2 | Dashboard Upcoming links 404 | Trivial — add route alias | <10 min |
| 3 | DealDetail Overview vehicle leak | Real work — build SecurityOverviewTab | ~2 h |
| 4 | Deal create dialog automotive | **Real work — CreateSecurityJobDialog** | ~3-4 h |
| 5 | Dashboard/Contractors visual density | Trivial-ish | ~30-45 min |
| 6 | No Create Job CTA in calendar/jobs | Bundled with #4 | ~30 min after #4 |
| 7 | Contact detail tabs + lifecycle | Real work | ~1 h |
| 8 | Contacts page label + segments | Trivial | ~15 min |
| 9 | Sticky cell artifacts | Trivial | ~10 min |
| 10 | Marketing-CRM terminology sweep | Real work | ~1 h |

**Total**: roughly 8-10 hours of work. Issue 4 + Issue 3 + Issue 10 are the time sinks. The rest add up to ~2 hours of trivial.

## Architecture decisions needed before I start

**A1. Issue 1 path.** Should I push Nick to hard-refresh + report back, or skip-ahead and start fixing #2-#10 in parallel? I lean: start the rest, ask Nick to hard-refresh while I work. If calendar still hangs after that, we have empirical evidence and a real bug to chase.

**A2. Issue 3 approach.** SecurityOverviewTab (option A — new component, ~2h) vs. guards inside OverviewTab (option B — ~1h, drift risk). I lean A. Confirm.

**A3. Issue 4 dialog routing.** When Nick clicks "Add Deal" from the Jobs page, should it always go to the new CreateSecurityJobDialog (since NSA only has the Security Operations pipeline), or should it check the currently-selected pipeline and only swap when on Security Operations? I lean **always** for NSA (every NSA pipeline IS security ops; if a future pipeline is added we revisit). Simpler code path.

**A4. Issue 7 lifecycle stage.** Nick says "REMOVE the lifecycleStage UI entirely from contact detail in NSA's frontend." Confirm: I hide the Select on ContactProfilePanel + don't show the badge anywhere else (LifecycleStageBadge component is currently used on Contacts list table — already hidden by removing the 'stage' column from visible defaults per Issue 8). Anywhere else I should sweep for `LifecycleStageBadge` use?

**A5. Issue 10 won/lost labels.** Relabel on the consumer surfaces, leave Deal.isWon/isLost in the DB (production tenants might want different vocabulary). Or do nothing — Nick's note says won/lost map to completed/cancelled "in security ops vocabulary" — that's the relabel direction. Confirm.

## What I will not touch unless told to

- Don't refactor the OverviewTab + DealProfilePanel relationship if I go with option A for Issue 3
- Don't add new tests for Phase 7 polish (the existing suite has the core covered; visual changes aren't tested usefully)
- Don't push the seg-tabs hide upstream (it's an NSA preference — Phase 7 fix lives in the fork)
- Don't fix marketing-hub / campaign-intelligence / pipelines settings page leaks (out of demo path, post-demo deletion sweep)

Awaiting your confirmation on A1-A5 before any commits beyond this audit doc.
