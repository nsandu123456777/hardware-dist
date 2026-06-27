# Demo → Production Gap

What we built deliberately-shortcut for the demo, and what each item costs to harden. **Don't ship to NSA without going through this.** Add to it as we discover more — anything you'd defend in a sales call but couldn't defend at 2am during an incident.

Severity:
- **P0** — would lose NSA's trust / cause a real-world problem on day one.
- **P1** — needed within the first month of real use.
- **P2** — needed before scaling beyond the demo client.

---

## Data & schema

| # | Gap | Sev | Cost |
|---|---|---|---|
| 1 | **Hardcoded rate card** in `modules/security-quoting/rate-card.config.ts` (lands Phase 4) — values live in code, no per-client overrides, no historic price record. | P0 | ~1 day: move to `tenant.settings.security.rateCard` Json, add a Settings → Rate Card UI page with CSV upload + validation, version rate cards so historical quotes use the rate from when they were sent. |
| 2 | **No PSIRA expiry tracking.** `ContractorProfile.psiraNumber` is free-text. Real life: PSIRA cards expire annually and an expired card disqualifies a contractor from armed posts. | P0 | ~1 day: add `psiraExpiresAt DateTime?`, daily job to flip `active=false` when expired, surface "Expires in N days" warning on cards. |
| 3 | **`documents` is `Json[]` of `{label,url}`** — URLs are not validated, not virus-scanned, not access-controlled. Currently empty. | P1 | Use the existing `supabase storage` + signed-URL pattern from `services/storage.service.ts` and `trade-in-media`. ~2 days to do it properly (upload UI, presigned URLs, retention policy). |
| 4 | **`Contact.contactType` is nullable with no migration of existing rows.** Future client repos that pull upstream will inherit untyped contacts. | P2 | Backfill job per tenant. Cheap. |
| 5 | **No audit trail on `ContractorAssignment` status transitions.** When a contractor goes assigned → on_site → completed, we update the row but don't record who/when. | P1 | Add `ContractorAssignmentStatusHistory` model or reuse `Activity` with a new type. ~half a day. |
| 6 | **No CASCADE thinking on Deal soft-delete.** If a Deal is soft-deleted, its `ContractorAssignment` rows are orphaned-but-visible. The frontend will probably show "—" for the deal name. | P1 | Either soft-delete cascades or assignments filter `deal.deletedAt IS NULL`. ~2h. |
| 7 | **No "rate" per contractor.** Some contractors cost more than others (PSIRA A vs C, experience, language). Assignments don't carry a cost. | P2 | Phase 6+ feature. Adds Quote-line correlation. |

## Auth & permissions

| # | Gap | Sev | Cost |
|---|---|---|---|
| 8 | **Owner role has `{"*":["*"]}`** — only Joseph has access. No client-side role boundaries. | P0 if NSA grows beyond Joseph. | Define real roles (Owner, Ops Manager, Scheduler, Site Supervisor, Viewer). ~1 day of permission keys + role seed data + role assignment UI. |
| 9 | **Contractors gated on `'contacts'` permission resource.** A role that can read contacts can also read every contractor record. | P1 | Add `'contractors'` permission resource, swap `requirePermission('contacts', ...)` → `('contractors', ...)` in the security-contractors module. Half-day including role-seed updates. |
| 10 | **No `featureFlags.security.enabled` gate.** Upstream automotive provisioning has its `featureFlags.automotive.enabled` guard (added Phase 1). The NSA security module has no analogous guard — every tenant that pulls this fork gets the security module unconditionally. | P2 | Symmetry with automotive. ~30min. |
| 11 | **JWT access tokens** appear short-lived. Long demo sessions need refresh-token-aware curl helpers. Frontend handles it automatically. | P2 | Documentation only — not a real issue. |

## Backend behavior

| # | Gap | Sev | Cost |
|---|---|---|---|
| 12 | **Conflict detection is single-contractor only.** No "is the contractor double-booked across all my assignments" dashboard. We only check overlap on assign. | P1 | New endpoint + a Conflicts widget on the Calendar page. ~half-day. |
| 13 | **No notifications on assignment.** Assigning a contractor doesn't message them, doesn't update an in-app inbox, doesn't write an Activity. | P1 | Wire into the existing `notificationDispatcher`. ~half-day. |
| 14 | **Redis adapter startup logs an `ERROR` then degrades gracefully.** Confusing on first read; the system actually works. Pre-existing in upstream — not introduced here. | P2 | Downgrade the log to `warn` upstream. ~10min. |
| 15 | **No rate limiting on `/security/contractors/:id/availability`.** Phase 3 conflict dialog will hammer this. Currently runs through the global rate limiter only. | P2 | Add per-route limit if QPS becomes a concern. |
| 16 | **`/contacts` response mapper doesn't emit `contactType`.** Upstream `toContactResponse()` doesn't include the new field. Existing contact UI can't filter or display contact type. | P2 | One-line upstream change in `contact.service.ts`. |
| 16a | **`ContractorAssignment` has no status-change audit trail** (Phase 3 §5d). Status transitions update the row in place — we lose who/when changed `assigned → on_site → completed`. | P1 | Add `ContractorAssignmentStatusHistory` model OR reuse `Activity` rows. ~half-day. |
| 16b | **Two-layer ID strategy for contractors** (Phase 3 §5a): the public API uses `ContractorProfile.id`, the DB FK uses `Contact.id`. The service translates at every boundary via `resolveContractor()`. Works but costs a DB hop per write. | P2 | Decide a single canonical id post-demo: either FK migrates to `ContractorProfile.id`, or external API surfaces `Contact.id`. Either way ~1 day plus a data migration. |
| 16c | **No `'contractors'` permission resource yet** (Phase 3 §5b). Both contractors and assignments are gated on `'contacts'` and `'deals'` respectively, which means a role with `contacts:read` automatically sees every contractor record. Acceptable while Owner is the only role. | P1 | Add `'contractors'` + `'assignments'` permission resources, update role seed data, swap `requirePermission` calls. Half-day. |
| 16d | **`quoteService.create()` doesn't accept a `tx` client** (Phase 4 §7d). It uses the prisma singleton, which means the QuoteRequest approve() flow has to do contact+deal in a transaction, then call quoteService.create() outside it, then roll back the deal in a try/catch if the quote insert fails. Works correctly but doesn't give us a single atomic boundary. | P1 | Refactor `quote.service.ts` upstream: `create(request, data, tx?: Prisma.TransactionClient)`. Then approve() runs the whole flow inside `prisma.$transaction(async tx => ...)`. ~half-day in core + pull. |
| 16e | **Anthropic SDK `input_schema` cast in the parser** (Phase 4 §8a). `email-parser.prompt.ts` uses JSON-Schema union types (`['string', 'null']`) which are wider than the SDK's `Anthropic.Tool['input_schema']` TypeScript type — cast through `unknown` to compile. Runtime works (the API accepts the wider schema), but the cast hides a real type drift if Anthropic narrows their schema later. | P2 | Track Anthropic SDK releases; if/when the SDK's typing supports unions natively, drop the cast. Until then, the comment in the file explains the workaround. |
| 16f | **Email parser uses Sonnet 4 instead of Haiku 4.5** (Phase 4 §7c). Sonnet works fine (~1s latency) but Haiku would be cheaper + faster for short structured-extraction. One-line model swap once we've benchmarked accuracy on a sample of real client emails. | P2 | Build a benchmark harness with 50-100 real emails labeled with expected output. Swap to Haiku, compare accuracy. ~half-day. |

## Migrations & data integrity

| # | Gap | Sev | Cost |
|---|---|---|---|
| 17 | **`add_security_module` migration mixed concerns.** It includes both the security tables AND drift cleanup that should have been a separate upstream migration. Already happened — flagging for future hygiene. The drift cleanup did land separately in core later (`drop_deprecated_company_fks`), idempotent so safe to re-apply. | P2 | History-only. No action. |
| 18 | **No baseline migration covering the pre-fork schema state.** STATE.md flags that fresh DB creation can fail because the migration history doesn't replay cleanly. New environments rely on `prisma migrate deploy` against an already-bootstrapped DB. | P0 for any new env. | Create a `0_baseline.sql` from `pg_dump` and `prisma migrate resolve`. ~half-day. |
| 19 | **Local Postgres `zorah` DB, no Supabase.** Demo runs locally. Real production needs Supabase or a managed Postgres + the schema applied there. | P0 to ship. | Standard ops work. |

## Frontend

| # | Gap | Sev | Cost |
|---|---|---|---|
| 20 | **No contractor photos** — initials avatars only (per Q5). Will look less professional than the competitive landscape. | P2 | Reuse the avatar upload pattern from User profile. ~1 day. |
| 21 | **`contactType` filter on Contacts page** doesn't exist. The contacts list doesn't even know about contractor/client/vendor distinctions. | P2 | Couples with gap #16. |
| 22 | **No mobile view.** Demo is desktop-only. The mobile Expo app in `/mobile` is still automotive-shaped. | P2 | Out of demo scope per spec. |
| 23 | **Sidebar still says "Zorah CRM"** in the document title. Cosmetic. | P2 | One line in `index.html`. |
| 24 | **Bottom of sidebar shows pre-Phase-1 navigation items.** Already hidden via commenting in `lib/constants.ts`; deletion sweep is post-demo. | P1 | Already planned. |
| 24a | **Frontend bundle optimisation.** `npm run build` warns on chunks >500 kB: `TremorBarList-*.js` (786 kB / 209 kB gz), `AutomotiveReports-*.js` (373 kB / 100 kB gz), `index-*.js` (433 kB / 117 kB gz). AutomotiveReports goes away in the automotive deletion sweep. TremorBarList is a charting dependency and needs either lazy-loading behind a `React.lazy` boundary, replacement with a lighter chart lib, or `manualChunks` splitting in `vite.config.ts`. Verify whether it's actually on a critical render path or only loaded on a deep page before deciding. | P2 (post-demo) | ~half-day to audit + lazy-load TremorBarList; deletion sweep handles AutomotiveReports. |

## Operations

| # | Gap | Sev | Cost |
|---|---|---|---|
| 25 | **No backup of the `zorah` localhost DB.** Live demo data (NSA tenant, seeded contractors, etc.) only exists on Nick's laptop. | P0 if the laptop dies. | `pg_dump` script + cron + Supabase or S3 destination. ~1 day. |
| 26 | **`zorah-crm-core` is a local file remote.** No GitHub, no second-developer access, no CI. Tech-debt already logged in CONTRIBUTING.md. | P1 | GitHub push + remote swap. ~1h. |
| 27 | **No CI.** Husky pre-commit + Prettier/ESLint covers local hygiene. Nothing runs typecheck/tests on push. | P1 | GitHub Actions workflow. ~half-day after gap #26. |
| 28 | **No monitoring / alerting.** Sentry, OpenTelemetry, Prometheus are configured per CLAUDE.md but not wired to a real backend in this environment. | P1 | Standard ops. |
| 29 | **No deploy target.** Backend Fastify needs a host (Fly, Railway, Render, Hetzner, …); frontend Vite is happy on Vercel/Netlify/Cloudflare. | P0 to ship. | ~1–2 days. |
| 30 | **JWT secret in `.env`** — fine for dev. Real production needs a secret manager + rotation policy. | P0 to ship. | Standard ops. |

## Known unknowns

- **What's NSA's actual rate card?** Placeholders in `rate-card.config.ts`. Replace before the close.
- **Does NSA use multiple branches/offices in practice?** Schema supports it; demo shows one. Confirm during sales conversation.
- **What status transitions matter to NSA operationally?** The state machine we implemented (`assigned → confirmed → on_site → completed`) is a reasonable guess. Check.
- **Document upload policy?** PSIRA card scans + driver's licenses are real-world artefacts. Confirm what NSA wants to store.
- **POPIA compliance for contractor data?** Names, IDs, certifications — there's an existing `compliance` module that hasn't been wired into the security workflow.

---

## Process notes

- **Every line in this doc was created during demo build.** Don't let it rot — append as new shortcuts are taken.
- **Cost estimates are rough — half-day means "if nothing surprises me".** Some of these will hide more work.
- **P0 items block the production launch.** P1 items have a 1-month grace period. P2 items can ship and be addressed under normal product work.
