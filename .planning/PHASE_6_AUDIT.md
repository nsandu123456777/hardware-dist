# Phase 6 Audit — NSA Demo Readiness

Conducted by walking through both workflows in code + targeted curl probes against the running backend. No browser inspection available in this environment (Docker not installed; visual confirmation of every render is on Nick).

Findings categorized:
- **DEMO-BLOCKER** — visible failure or confusion in the live demo path. Fix in Phase 6.
- **DEMO-DEGRADATION** — rough edges that detract from polish. Fix if time permits.
- **DEMO-SURVIVABLE** — already logged in `DEMO_TO_PRODUCTION_GAP.md`, or Nick can talk around. Skip.

---

## DEMO-BLOCKER (8)

### B1. Browser tab title is "Zorah CRM"
`frontend/index.html` sets `<title>Zorah CRM</title>`. Every page in the NSA demo shows this in the browser tab. A prospect glancing at the tab sees "Zorah CRM" not "NSA Security Consultants". The screen shows NSA branding everywhere else, the tab betrays the platform identity.

**Fix**: change to `NSA Security Consultants` (or `NSA Operations`).

### B2. Favicon is a purple `Z` square
`frontend/public/favicon.svg` is a hardcoded purple square with the letter `Z` for "Zorah". Same problem as B1 — visible in the tab.

**Fix**: replace SVG with a neutral NSA-appropriate mark (shield icon, slate background, "NSA" or `🛡`).

### B3. Login screen says "Zorah CRM - Built for modern sales teams"
`frontend/src/components/auth/AuthLayout.tsx` line 26 is a hardcoded footer string. Visible the moment Nick opens the URL to log in for the demo.

Same component, line 15: the brand mark in the login card is a purple "Z" square.

**Fix**: replace both. Footer can be "NSA Security Consultants" or removed entirely; brand mark should be a shield or "NSA".

### B4. Login screen offers a "Register" link
`frontend/src/pages/auth/Login.tsx` line 143-144: `Don't have an account? Register →`. For a single-tenant client demo, a registration link is wrong — it suggests this is multi-tenant SaaS the prospect can self-sign-up for, which contradicts the pitch. Worse, the `/register` page probably allows arbitrary tenant creation, which would derail a click-curious prospect.

**Fix**: hide the register link on this build. Keep the route accessible so we don't need a deploy-time toggle.

### B5. Post-login dashboard is the automotive dealership dashboard
The route `/` resolves to `DashboardV2` → `AutomotiveDashboard`. Visible cards:
- "Here's your **dealership** overview for today"
- **Total Inventory** KPI (vehicle count)
- **Inventory Value**
- **Test Drives Today**
- **Inventory by Status** chart
- **Today's Test Drives** list
- **Sales Trend** chart, **Pipeline Distribution** chart

This is the first screen Nick sees after login. **The demo is dead before he opens the sidebar.**

**Fix**: redirect `/` → `/security/calendar` for the demo build. Calendar opens immediately on a populated operations dashboard. The route is preserved in case Nick navigates back. (Building a security-specific dashboard is a Phase 7+ scope item — logged in gap doc.)

### B6. DealDetail tabs include "Finance" and "Trade-Ins" for Security Operations deals
`frontend/src/pages/DealDetail.tsx` — when pipeline is Security Operations, the Assignments tab is inserted, but Finance + Trade-Ins remain visible. Clicking them on an NSA job shows empty/automotive UI.

Tab order on an NSA job today:
`Overview · Assignments · Finance · Trade-Ins · Timeline & Activity · Quotes & Invoices`

Demo target:
`Overview · Assignments · Timeline & Activity · Quotes & Invoices`

**Fix**: filter `BASE_TABS` for security pipelines to drop `finance` + `trade-ins`. ~5 lines.

### B7. Seeded contact "Sarah Client" surfaces with placeholder last-name
The seed `splitName()` logic in `quote-request.service.ts` and `seed-nsa-quote-requests.ts` falls back to `lastName = 'Client'` when the name string is a single token. The Acme Events Co. seed uses `clientName = "Sarah / Acme Events Co."`, slash-splits to `"Sarah"`, then name-splits to `firstName='Sarah'`, `lastName='Client'`. When Nick opens the Acme Events inbox conversation, the linked contact shows as **Sarah Client** — visibly wrong.

**Fix**: edit the seed to use `clientName = "Sarah Williams / Acme Events Co."`. Same applies to `Hilton Sandton` (currently `firstName=Hilton, lastName=Sandton` — passable). Verify each of the 4 seeded QR clients renders sanely.

### B8. "Test parser" link visible on `/security/quote-requests` header
`QuoteRequestsList.tsx` shows a "Test parser" button in the page header. This is the debug surface I built for sales conversations — but it's labelled "Test parser", which reads as "internal engineering tool not finished yet" to a prospect. They'll wonder why it's there.

**Fix**: gate by a tenant setting (e.g. `tenant.settings.security.showTestParser`). For the demo build set to `false` — Nick can navigate directly to `/security/quote-requests/test-parser` if needed. ~5 lines.

---

## DEMO-DEGRADATION (6)

### D1. Quotes/Invoices filter dropdowns include "Vehicle Sale"
`pages/billing/QuotesContent.tsx`, `pages/billing/InvoicesContent.tsx`, `pages/quotes/Quotes.tsx`, `pages/invoices/Invoices.tsx` each have a `<SelectItem value="vehicle_sale">Vehicle Sale</SelectItem>` in the type filter. Visible if the prospect opens the dropdown. Nick won't, but it's a tell.

**Fix**: hide the type filter entirely for security tenants (the rate card produces only `service` / `fee` line items, so the type column on the list is also unhelpful). Or omit the `vehicle_sale` option specifically. The terser fix (omit the option) is ~4 lines × 4 files.

### D2. Sidebar `navigationIcons` map still has dealership entries
`frontend/src/components/layout/Sidebar.tsx` lines 90-94 declare icons for `/vehicles`, `/parts`, `/counter-sales`, `/trade-ins`, `/test-drives`. These don't render because the routes themselves are commented out in `NAVIGATION_ITEMS`. Dead code that imports lucide icons (`Car`, `Package`, etc.) — bundles ship a few kB of unused JS.

**Fix**: defer. Logged in `DEMO_TO_PRODUCTION_GAP.md` as part of the post-demo deletion sweep. Not visible.

### D3. Inbox conversation contact panel can show "automotive context" sections
Looking at the seeded conversation payload, `automotiveContext` is `null` — won't render. But the UI components that read it (`ContactPanel`, etc.) exist in case a future inbound message gets routed through the automotive classifier. No demo-time risk because nothing seeds that table for NSA.

**Fix**: nothing required.

### D4. The 26 pre-existing `dashboard/dashboard.service.ts` TS errors
Carried forward from Phase 1. They don't block the dev server (tsx ignores type errors). Visible only if Nick opens devtools and reads the build output. Not customer-visible.

**Fix**: defer.

### D5. Cosmetic — "Trade-in valued" / "Trade-in pending" labels on `DealProfilePanel`
The deal profile sidebar (left column on DealDetail) has conditional badges for trade-in status. For security deals, `deal.tradeIns` is always empty, so these don't render. Safe today; flagging because it's another tradein artifact.

**Fix**: defer.

### D6. The `/contacts` response doesn't include `contactType` field
Already logged as gap #16 (`toContactResponse` omission). Visible only via the Contacts UI which doesn't currently surface contact type. Demo path doesn't visit Contacts page in a way that exposes this. Logged.

**Fix**: defer.

---

## DEMO-SURVIVABLE (8)

These I'm flagging for completeness; they're documented or harmless.

- **DS1**: Redis adapter logs `[ERROR]` then degrades to single-instance mode. Pre-existing in upstream. Not customer-visible. (Gap #14)
- **DS2**: 26 pre-existing TS errors in `dashboard/dashboard.service.ts`. (Gap, see D4)
- **DS3**: Quote builder still tags quotes as `vehicle_sale` if any line item has `itemType='vehicle'`. Our rate card only produces `service` / `fee` line items, so this never triggers for NSA-originated quotes.
- **DS4**: No `'contractors'` permission resource (gap #9). Owner has wildcard — no demo-time impact.
- **DS5**: No assignment audit trail (gap #16a). Doesn't surface during demo.
- **DS6**: `getCalendar` does a sub-query to resolve the contractor profile id → contact id on every contractor-filter call. Sub-millisecond. Logged for production.
- **DS7**: `/contacts` doesn't emit `contactType` (gap #16). Demo doesn't visit the Contacts page in a way that exposes this.
- **DS8**: The seeded inbox conversations are channel=`email` with `externalProvider=null` — they look like internal-only test conversations. Inbox UI might render them slightly differently from real emails (no "from" address chrome). Worth verifying once live.

---

## Workflow A walkthrough — Email → Quote → Invoice

| Step | Path | Status | Notes |
|---|---|---|---|
| 1. Open inbox | `/inbox` | ✓ | 4 seeded conversations visible |
| 2. Pick "Acme Events" conversation | click | ✓ | Source text + sender visible |
| 3. Click "Parse for Quote" button | header button | ✓ | Wand2 icon, tooltip |
| 4. Dialog opens pre-seeded with text | dialog | ✓ | Operator can edit |
| 5. Submit → AI parses | POST `/security/quote-requests/parse` | ✓ | Live Claude, ~1s |
| 6. Navigate to QR detail | redirect | ✓ | Toast + nav |
| 7. Edit + save fields | PATCH | ✓ | Silent state advance to `reviewed` |
| 8. Click "Generate quote" | POST `/approve` | ✓ | Creates Contact + Deal + Quote in seq |
| 9. Land on `/billing/quotes/:id` | redirect | ✓ | Existing quote builder |
| 10. Send quote | existing flow | (Nick verifies) | PDF generation tested end-to-end Phase 4 |
| 11. Convert to invoice | existing flow | (Nick verifies) | |

**Risks**:
- Step 5 depends on live Anthropic API. If it's down or rate-limited, the dialog shows an error toast and the demo stalls.
  - **Mitigation**: cache a successful parse outcome on disk before the demo. Switch the dialog to a "use cached" fallback button if the API fails. (Add to fix list if Nick wants this guard rail.)

---

## Workflow B walkthrough — Jobs → Conflict → Resolution

| Step | Path | Status | Notes |
|---|---|---|---|
| 1. Click "Jobs" in sidebar | `/deals` | ✓ | Kanban shows 8 deals across stages |
| 2. Click "Mining Site Audit Escort" | DealDetail | ✓ | But **B6** — tabs show Finance/Trade-Ins |
| 3. Click "Assignments" tab | tab | ✓ | 4 contractors listed |
| 4. Click "Assign contractor" | dialog | ✓ | Searchable list |
| 5. Search "Thabo" — see red conflict | inline | ✓ | "Unavailable" warning + disabled |
| 6. Pick someone else (Refilwe) | submit | ✓ | Assignment created |
| 7. Status walk through ⋯ menu | PATCH | ✓ | assigned → confirmed → on_site → completed |
| 8. Click "Calendar" in sidebar | `/security/calendar` | ✓ | 30-day default view |
| 9. See Thabo's overlap light up red | visual | ✓ | engineered seed pair |
| 10. Filter by Contractor → Thabo | URL-synced | ✓ | Narrows view |

---

## Additional findings (smaller surface)

### Strings, copy, branding

- ✓ No `Lorem ipsum`, `TODO`, `FIXME` in NSA-specific files (greps clean)
- ✓ No `console.log` in NSA-specific files (greps clean)
- ✗ Browser tab + favicon + login screen (B1/B2/B3/B4)
- ✓ `en-GB` locale used consistently across all NSA dates/times
- ✓ ZAR currency via `formatCurrency` helper used consistently
- ✓ South African phone format (+27) used in seed
- ✓ South African public holidays correctly seeded for the rate card multiplier

### Empty / loading / error states

- ✓ Contractors list — has filtered + unfiltered empty states
- ✓ Quote Requests list — has empty state pointing at test parser
- ✓ Assignments section — empty state with "Assign contractor" CTA
- ✓ Calendar — empty state when no assignments in range
- ✓ All hooks use TanStack Query loading states; pages show `<PageLoader />` or skeleton
- ✓ Toast feedback on every mutation (create/update/delete/approve/reject)
- ⚠ Error message in toast surfaces raw `axios` error if response has no `message` field — works for our endpoints; if Claude returns a malformed shape it'd be opaque

### Stale UI risk

- ✓ All mutations invalidate the relevant query keys (verified in `useContractors`, `useAssignments`, `useQuoteRequests`)
- ✓ Status transitions reflect in the row after PATCH (cache invalidation hits the deal's assignment list)
- ✓ Calendar refetches on filter change via URL-synced state

### Hidden modules / sidebar discipline

- ✓ Sidebar shows only: Dashboard, Inbox, Quote Requests, Jobs, Calendar, Contractors, Contacts, Quotes, Invoices, Settings
- ✓ All hidden items commented out, not deleted (per Phase 1 strategy)
- ✗ `Test parser` link surfaces (B8)

### Network behaviour

- ✓ Health/Ready/200 OK both
- ✓ Every NSA endpoint returns 200 in spot check (`/security/contractors`, `/security/quote-requests`, `/security/assignments/calendar`, `/security/assignments/calendar/summary`)
- ✓ `/dashboard` and `/dashboard/v2` return 200 but the consumer is the automotive view (B5)

### Login → post-login routing

- ✗ Post-login lands at `/` → dealership dashboard (B5)

---

## My recommended Phase 6 fix list

Surgical commits, one concern each, in this order:

1. **B5** — redirect `/` → `/security/calendar` for the demo (or replace with an NSA stub dashboard if Nick wants different)
2. **B1 + B2** — browser title + favicon
3. **B3 + B4** — login screen branding + remove register link
4. **B6** — security pipeline drops Finance + Trade-Ins tabs
5. **B7** — fix the "Sarah Client" seed name (run `reset-nsa-demo-state.cjs` + reseed after fix)
6. **B8** — hide Test parser link by default (env or tenant setting)
7. **D1** — hide `vehicle_sale` filter option on billing pages (if time permits)

Then Step 4: clean DB reset + full reseed + verify the demo scenarios. Then Step 5: write `DEMO_SCRIPT.md`.

Optional add-on Nick may want:
- **Mitigation for Workflow A step 5 risk**: cache a successful Claude parse result so the dialog has an offline fallback. Adds robustness for live-demo conditions; ~30 min of work.

---

## What I'm NOT touching

- New features
- Refactoring shared modules
- Building a security-specific dashboard component (out of scope, gap #5+ territory)
- Mobile responsive layouts
- Performance optimisation
- Test coverage for already-shipped surfaces (existing 347 unit tests + 43 integration tests cover the modules)
- Production hardening from `DEMO_TO_PRODUCTION_GAP.md`

Awaiting your triage on the BLOCKER + DEGRADATION lists before any fixes.
