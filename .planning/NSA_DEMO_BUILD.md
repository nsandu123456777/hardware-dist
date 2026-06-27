# NSA Security Consultants — Demo Build Plan

**Status:** Draft for Nick's review. No code yet.
**Tenant:** NSA Security Consultants (`nsa-security`) — already bootstrapped, login `joseph@zorah.ai`.
**Goal:** Two end-to-end workflows good enough to close the deal. Production hardening after signature.

---

## 1. Demo Scope

NSA is a SA security firm: executive protection, tactical support, armed escorts, static guarding.
The demo turns the existing forked automotive CRM into a security-staffing CRM, narrowly scoped to
two workflows that we will click through live with NSA:

### Workflow A — Inbox → Quote → Invoice (automated)

1. Client emails NSA: *"Need 6 armed guards for 8 hours at our Sandton event on 12 June."*
2. Email lands in the existing `inbox` module (manually pasted into an inbox conversation for the
   demo; real IMAP/OAuth integration is optional and already exists if we want it).
3. An LLM call (via `modules/ai-services`) parses the conversation into a structured
   `QuoteRequest`: `personnel_count`, `role_type`, `hours`, `start_date`, `end_date`, `location`,
   `client_name`, plus free-form `notes`.
4. The parsed request appears in a new **"Quote Requests"** page where the operator can edit any
   field and approve. On approval, a `Quote` is auto-generated from a hardcoded placeholder rate
   card (per `role_type` × `hours`) using the existing `quotes` module, which auto-creates the
   matching line items and PDF via `pdf.service.ts`.
5. Operator reviews the quote on the existing `/billing/quotes/:id` page, optionally edits,
   sends it (existing flow).
6. One-click **Convert quote → invoice** using the existing `Quote.invoiceId` linkage and
   invoice module (existing).

### Workflow B — Jobs + Contractors + Assignments

1. **Contractors** page (`/security/contractors`) lists ~20 dummy guards with name, photo, PSIRA
   grade, firearm competency, first-aid, defensive driving, document URLs, active flag.
2. **Jobs** view (`/security/jobs`) is the existing Deal kanban repointed at a new
   `Security Operations` pipeline with stages: *Inquiry → Quoted → Confirmed → Staffed → In
   Progress → Completed*.
3. A new `ContractorAssignment` join table links contractors to deals with `start_at`, `end_at`,
   `role`, `status`. Assigning a contractor triggers availability conflict detection (any
   overlapping active assignment for the same contractor surfaces a warning in the UI).
4. A calendar view (`/security/calendar`) renders both jobs (by date range) and individual
   contractor assignments.

### Out-of-scope (explicit)

- PayFast / payments → routes hidden from sidebar, module left in tree.
- Chatwoot / WhatsApp / SMS / Twilio → not configured (env left blank).
- Mobile app (Expo) → not built.
- PSIRA expiry, document upload pipeline, multi-branch UI, real rate sheet, retainer billing,
  marketing campaigns, sequences, A/B testing → not built. Rate card is hardcoded in config.
- Automotive UI (vehicles, trade-ins, test drives, parts, F&I) → hidden from sidebar, modules and
  schema retained as reference until the post-demo deletion sweep.

### Reused-as-is from automotive (label-only changes in UI — schema stays)

- `Branch` / `BranchStaff` → can be relabelled "Sites" if needed, but **hidden** for the demo
  (single-tenant single-location). Keep schema; do not touch.
- `Supplier`, `PurchaseOrder`, `PurchaseOrderItem` → future-fit "equipment procurement". Hide.
- `StockCount`, `StockCountItem` → future-fit "armoury". Hide.

---

## 2. Current State

### What's running

- Backend: Node 20 + Fastify + Prisma at port 4000. ESM imports with `.js` extensions, services
  use direct `prisma` import (no DI), routes file pattern per
  `.planning/CODEBASE_PATTERNS.md`.
- Frontend: React 18 + Vite + Tailwind + shadcn/ui at port 5173. React Query + Zustand. Route tree
  in `frontend/src/App.tsx`.
- Database: PostgreSQL via Supabase. Schema has 160+ models including all the automotive ones.
- Storage: Supabase Storage bucket `zorah-files`, signed URLs.
- AI: `modules/ai-services` already wraps Claude (`claude.service.ts`, model
  `claude-sonnet-4-20250514`) and Gemini. There is also an `InquiryClassifierService` in
  `modules/automotive/communication/inquiry-classifier.service.ts` that does pattern-based intent
  classification for *automotive* inquiries — we will not reuse it as-is (its enums and entity
  shape are vehicle-specific), but it's a template for the LLM-driven version we'll build.
- Real-time: Socket.IO with Redis adapter (already wired, we get this for free).
- Email/inbox: full IMAP/OAuth + Chatwoot bridge already built; we only need the "paste a message
  and parse" UX for the demo.

### Tenant seed

`backend/scripts/seed-bootstrap.cjs` already creates:
- Tenant `NSA Security Consultants` (`nsa-security`)
- Owner role with `{ "*": ["*"] }` permissions
- User `joseph@zorah.ai` / `Dealer2026!Access` (full owner)

No branches, contacts, deals, contractors, pipelines or quote templates exist yet for this
tenant. Provisioning that runs for "automotive tenants" (creates default branch + pipeline) has
**not** been run for NSA — and we should not run it, because it would seed an automotive sales
pipeline. We'll create our own NSA-specific provisioning script (see Phase 1).

### Planning state

- `.planning/PROJECT.md` still describes Zorah Automotive Platform (pre-fork content). Not
  updated for the NSA fork — we'll leave it alone for now and add a header pointer in NSA_DEMO.
- `.planning/STATE.md` reflects the pre-fork phase tracker. Leave alone; the demo work is
  tracked here.

---

## 3. Data Model Changes Required

All new models live in their own `modules/security-*` folders. We'll keep them in the same
`prisma/schema.prisma` (single schema) but group them with a `// ============ Security Module
============` banner so the deletion sweep is easy.

### 3.1 New enum: `PsiraGrade`

```prisma
enum PsiraGrade {
  A
  B
  C
  D
  E
}
```

### 3.2 New enum: `ContractorRole`

```prisma
enum ContractorRole {
  armed_guard
  unarmed_guard
  close_protection
  tactical
  driver
  escort
}
```

### 3.3 New enum: `ContractorAssignmentStatus`

```prisma
enum ContractorAssignmentStatus {
  assigned
  confirmed
  on_site
  completed
  cancelled
}
```

### 3.4 New enum: `QuoteRequestStatus`

```prisma
enum QuoteRequestStatus {
  parsed        // AI parsed, awaiting human review
  reviewed      // human edited fields, ready to convert
  quoted        // a Quote has been generated
  rejected      // operator decided not to quote
}
```

### 3.5 New model: `SecurityContractor`

Lightweight, **not** an extension of `Contact` (per spec). Self-contained for the demo so we can
seed and demo without polluting the contacts table.

```prisma
model SecurityContractor {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")

  // Identity
  firstName       String          @map("first_name")
  lastName        String          @map("last_name")
  email           String?
  phone           String?
  photoUrl        String?         @map("photo_url")

  // Certifications
  psiraGrade      PsiraGrade?     @map("psira_grade")
  psiraNumber     String?         @map("psira_number")     // free-text, no expiry tracking for demo
  firearmCompetent Boolean        @default(false) @map("firearm_competent")
  firstAidCertified Boolean       @default(false) @map("first_aid_certified")
  defensiveDriving Boolean        @default(false) @map("defensive_driving")

  // Documents (dummy URLs for demo)
  documents       Json            @default("[]")           // [{ label, url }]
  notes           String?

  // Status
  active          Boolean         @default(true)

  // Audit
  createdBy       String          @map("created_by")
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")
  deletedAt       DateTime?       @map("deleted_at")

  // Relations
  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  createdByUser   User            @relation("SecurityContractorCreator", fields: [createdBy], references: [id])
  assignments     ContractorAssignment[]

  @@index([tenantId])
  @@index([tenantId, active])
  @@index([tenantId, psiraGrade])
  @@map("security_contractors")
}
```

### 3.6 New model: `ContractorAssignment`

```prisma
model ContractorAssignment {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")
  contractorId    String          @map("contractor_id")
  dealId          String          @map("deal_id")          // jobs are deals

  role            ContractorRole
  startAt         DateTime        @map("start_at")
  endAt           DateTime        @map("end_at")
  status          ContractorAssignmentStatus @default(assigned)
  notes           String?

  createdBy       String          @map("created_by")
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  contractor      SecurityContractor @relation(fields: [contractorId], references: [id], onDelete: Cascade)
  deal            Deal            @relation("DealSecurityAssignments", fields: [dealId], references: [id], onDelete: Cascade)
  createdByUser   User            @relation("ContractorAssignmentCreator", fields: [createdBy], references: [id])

  @@index([tenantId])
  @@index([tenantId, contractorId, startAt, endAt])  // for conflict queries
  @@index([dealId])
  @@index([startAt, endAt])
  @@map("contractor_assignments")
}
```

### 3.7 New model: `SecurityQuoteRequest`

The AI-parsed structured representation of an inbound enquiry. Lives alongside `Quote`, not
inside it. A `SecurityQuoteRequest` becomes a `Quote` on approval (we store the resulting
`quoteId` for traceability).

```prisma
model SecurityQuoteRequest {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")

  // Source
  conversationId  String?         @map("conversation_id")  // inbox conversation if applicable
  messageId       String?         @map("message_id")       // inbox message if applicable
  sourceText      String          @map("source_text") @db.Text  // raw text we parsed

  // AI parse output (editable by operator)
  clientName      String?         @map("client_name")
  clientEmail     String?         @map("client_email")
  clientPhone     String?         @map("client_phone")
  personnelCount  Int?            @map("personnel_count")
  roleType        ContractorRole? @map("role_type")
  hours           Int?
  startDate       DateTime?       @map("start_date")
  endDate         DateTime?       @map("end_date")
  location        String?
  notes           String?

  // AI metadata
  aiModel         String?         @map("ai_model")          // e.g. "claude-sonnet-4-20250514"
  aiConfidence    Float?          @map("ai_confidence")     // 0..1
  aiRawResponse   Json?           @map("ai_raw_response")

  // Workflow
  status          QuoteRequestStatus @default(parsed)
  quoteId         String?         @unique @map("quote_id")  // set once converted

  // Audit
  createdBy       String          @map("created_by")
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  createdByUser   User            @relation("SecurityQuoteRequestCreator", fields: [createdBy], references: [id])
  conversation    Conversation?   @relation(fields: [conversationId], references: [id], onDelete: SetNull)
  quote           Quote?          @relation("QuoteRequestToQuote", fields: [quoteId], references: [id], onDelete: SetNull)

  @@index([tenantId])
  @@index([tenantId, status])
  @@index([conversationId])
  @@map("security_quote_requests")
}
```

### 3.8 Reverse relations on existing models

The new models need back-references on `Tenant`, `User`, `Deal`, `Conversation`, and `Quote`.
These are additive lines inside the existing models (Prisma requires both sides of the
relation).

**`Tenant` (add):**
```prisma
securityContractors      SecurityContractor[]
contractorAssignments    ContractorAssignment[]
securityQuoteRequests    SecurityQuoteRequest[]
```

**`User` (add):**
```prisma
securityContractorsCreated     SecurityContractor[]     @relation("SecurityContractorCreator")
contractorAssignmentsCreated   ContractorAssignment[]   @relation("ContractorAssignmentCreator")
securityQuoteRequestsCreated   SecurityQuoteRequest[]   @relation("SecurityQuoteRequestCreator")
```

**`Deal` (add):**
```prisma
securityAssignments  ContractorAssignment[]  @relation("DealSecurityAssignments")
```

**`Conversation` (add):**
```prisma
securityQuoteRequests SecurityQuoteRequest[]
```

**`Quote` (add):**
```prisma
securityQuoteRequest SecurityQuoteRequest? @relation("QuoteRequestToQuote")
```

**Upstream-change flag:** these additions touch core models (`Tenant`, `User`, `Deal`,
`Conversation`, `Quote`). They are **additive-only back-references** — no field renames, no
type changes, no removals. The risk to core CRM functionality is essentially zero (just extra
relation arrays Prisma needs). I am treating these as *not* "upstream changes" per the rule,
since they only exist to make new tables work; no core service code needs to change. If Nick
disagrees, the alternative is to leave them as `@@map`-only loose relations (queryable from the
security side, but Prisma will warn about missing back-references).

### 3.9 Pipeline data (not schema)

The "Security Operations" pipeline and its stages are **data**, not schema — created by the
provisioning script (Phase 1) using the existing `Pipeline` and `PipelineStage` models. Stages:

| Order | Name        | Probability | Won | Lost |
|-------|-------------|-------------|-----|------|
| 1     | Inquiry     | 10          |     |      |
| 2     | Quoted      | 30          |     |      |
| 3     | Confirmed   | 60          |     |      |
| 4     | Staffed     | 80          |     |      |
| 5     | In Progress | 90          |     |      |
| 6     | Completed   | 100         | ✅  |      |

We will mark it `isDefault = true` for the NSA tenant so the Deal kanban opens there by default.

---

## 4. New Backend Modules

All new code lives under `backend/src/modules/security-*`. The folder structure mirrors the
deals/branch convention exactly.

### 4.1 `modules/security-quoting/`

Owns the rate card, the LLM email parser, the QuoteRequest CRUD and the "approve →
generate quote" action.

```
modules/security-quoting/
├── index.ts                          # barrel export
├── security-quoting.routes.ts        # route registration
├── rate-card.config.ts               # HARDCODED placeholder rates
├── rate-card.service.ts              # priceForRequest(roleType, hours, personnel) -> { lines }
├── email-parser.service.ts           # calls Claude via ai-services, returns parsed fields + confidence
├── email-parser.prompt.ts            # the system prompt + zod schema for structured output
├── quote-request.service.ts          # CRUD + status transitions + convert-to-quote
├── quote-request.controller.ts
└── quote-request.schema.ts           # zod schemas
```

**Routes** (mounted at `/security/quote-requests`):

| Method | Path                           | Purpose |
|--------|--------------------------------|---------|
| GET    | `/`                            | List QuoteRequests (paginated, filter by status) |
| GET    | `/:id`                         | Get one |
| POST   | `/parse`                       | Body `{ text, conversationId? }` → runs LLM parser, creates `SecurityQuoteRequest` row in `parsed` status |
| PATCH  | `/:id`                         | Operator edits parsed fields |
| POST   | `/:id/approve`                 | Generate `Quote` from rate card + transition request to `quoted` |
| POST   | `/:id/reject`                  | Status → `rejected` |

**Service responsibilities:**

- `email-parser.service.ts`: calls `claude.service.ts` (already wraps `@anthropic-ai/sdk`) with a
  strict JSON output schema (`personnel_count`, `role_type`, `hours`, `start_date`, `end_date`,
  `location`, `client_name`, `client_email`, `client_phone`, `notes`, `confidence`). Returns the
  parsed object + the raw Claude response (saved into `aiRawResponse` for the demo so we can
  show "look, the AI did this").
- `rate-card.service.ts`: pure function over the hardcoded rate config:
  `{ armed_guard: { hourlyRate: 250, dayMinimumHours: 12 }, ... }`. Produces an array of
  `{ description, quantity, unitPrice, total }` line items.
- `quote-request.service.ts`:
  - `create()` writes a parsed request.
  - `approve()` opens a transaction: build line items via `rate-card.service`, call existing
    `quoteService.create()` (already in `modules/quotes/quote.service.ts`) with the new
    `Quote` payload, then `update SecurityQuoteRequest set quoteId, status='quoted'`.
  - All transitions enforce a valid-states map (`parsed → reviewed | quoted | rejected`,
    etc.), mirroring the trade-in service pattern.

### 4.2 `modules/security-contractors/`

Standard CRUD for `SecurityContractor`. Pure resource module.

```
modules/security-contractors/
├── index.ts
├── security-contractors.routes.ts
├── security-contractors.controller.ts
├── security-contractors.service.ts
├── security-contractors.schema.ts
└── seed-contractors.ts               # invoked by the seed script, kept here for cohesion
```

**Routes** (mounted at `/security/contractors`):

| Method | Path        | Purpose |
|--------|-------------|---------|
| GET    | `/`         | Paginated list, filters: `active`, `psiraGrade`, `firearmCompetent`, search |
| GET    | `/:id`      | Detail |
| POST   | `/`         | Create |
| PATCH  | `/:id`      | Update |
| DELETE | `/:id`      | Soft delete |
| GET    | `/:id/availability?from=&to=` | (optional, see 4.3) returns overlapping assignments |

### 4.3 `modules/security-jobs/` — or: just reuse `deals`?

**Decision: do not create a new jobs module. Reuse `modules/deals` wholesale.**

Reasoning:
- The `Deal` model already has `pipelineId`, `stageId`, `value`, `expectedCloseDate`, contacts,
  quotes, invoices, kanban support, activities, ownership. Everything we need.
- The pipeline is just data (Inquiry/Quoted/.../Completed) — no schema change.
- The frontend "Jobs" view is a relabeled `Deals` page that filters to the Security Operations
  pipeline by default.

The **only** new backend surface specific to jobs is:

```
modules/security-assignments/
├── index.ts
├── security-assignments.routes.ts
├── security-assignments.controller.ts
├── security-assignments.service.ts
└── security-assignments.schema.ts
```

**Routes:**

| Method | Path                                       | Purpose |
|--------|--------------------------------------------|---------|
| GET    | `/security/deals/:dealId/assignments`      | List assignments for a job |
| POST   | `/security/deals/:dealId/assignments`      | Create assignment. Returns `{ assignment, conflicts: [] }`. The service queries `ContractorAssignment` for any overlapping `(startAt, endAt)` for the same contractor with status not in (`cancelled`, `completed`), and includes them in the response. The frontend decides whether to warn or block. |
| PATCH  | `/security/assignments/:id`                | Update (reschedule, change status) — re-runs conflict check |
| DELETE | `/security/assignments/:id`                | Delete |
| GET    | `/security/assignments/calendar?from=&to=` | Returns assignments + deals in date range for the calendar view |
| GET    | `/security/contractors/:id/availability?from=&to=` | Returns overlapping assignments for a contractor (used by the assign dialog before submit) |

**Conflict-detection query** (will live in `security-assignments.service.ts`):
```ts
prisma.contractorAssignment.findMany({
  where: {
    tenantId,
    contractorId,
    status: { notIn: ['cancelled', 'completed'] },
    AND: [{ startAt: { lt: endAt } }, { endAt: { gt: startAt } }],
    id: { not: excludeId }, // when editing
  },
})
```

### 4.4 Route registration

Add to `backend/src/app.ts` in the same block as the other module registrations:

```ts
import securityRoutes from './modules/security/security.routes.js'
await registerVersionedRoutesWithLegacy(app, securityRoutes, '/security')
```

`modules/security/security.routes.ts` will be a thin index that mounts the three sub-modules at
`/contractors`, `/quote-requests`, `/assignments`, mirroring the `automotive.routes.ts` pattern.

---

## 5. New Frontend Pages

Under `frontend/src/pages/security/`:

| Path                                          | Page | Description |
|-----------------------------------------------|------|-------------|
| `/security/quote-requests`                    | `QuoteRequests.tsx` | List of parsed inbound requests with status badges + paste-and-parse drawer |
| `/security/quote-requests/:id`                | `QuoteRequestDetail.tsx` | Editable form of parsed fields, "Generate Quote" CTA, link to resulting quote |
| `/security/contractors`                       | `Contractors.tsx` | Card grid + list view of contractors with filters (grade, firearm, active) |
| `/security/contractors/new`                   | `ContractorEdit.tsx` (create mode) | Form to add contractor |
| `/security/contractors/:id`                   | `ContractorDetail.tsx` | Profile + assignment history + edit |
| `/security/contractors/:id/edit`              | `ContractorEdit.tsx` (edit mode) | |
| `/security/jobs`                              | `Jobs.tsx` | **Thin wrapper around the existing `Deals.tsx`** that pre-filters to the Security Operations pipeline. Reuses the existing kanban component. |
| `/security/jobs/:id`                          | `JobDetail.tsx` | **Wraps `DealDetail.tsx`** but adds an "Assignments" tab showing contractors with start/end times, conflict warnings, an "Assign contractor" dialog |
| `/security/calendar`                          | `SecurityCalendar.tsx` | Calendar view (month + week toggle) showing jobs as date-range bars and contractor assignments inline. Built on the same calendar primitives used by `/test-drives` |

New shared components under `frontend/src/components/security/`:

- `QuoteRequestParseDrawer.tsx` — paste raw email, hit "Parse", see structured fields appear.
- `QuoteRequestForm.tsx` — editable form for parsed fields (reused on list and detail).
- `ContractorCard.tsx` — card with photo, name, grade badges, status.
- `ContractorBadges.tsx` — PSIRA grade + firearm + first-aid + driving as compact chips.
- `AssignContractorDialog.tsx` — searchable contractor picker + date/time pickers + role
  selector. Calls `/security/contractors/:id/availability` on every contractor focus and
  shows red conflicts inline before submit.
- `JobAssignmentList.tsx` — table of assigned contractors with status pills, reschedule,
  cancel.
- `ConflictWarning.tsx` — banner shown above the form when a conflict is detected.

### 5.1 Sidebar & nav

Update `frontend/src/components/layout/Sidebar.tsx`:
- Add a "Security" nav group with: Inbox, Quote Requests, Jobs, Calendar, Contractors,
  Quotes, Invoices.
- Hide automotive nav items (Vehicles, Trade-ins, Test Drives, Parts, F&I, Counter Sales,
  Automotive Reports, Branches, Marketing Hub). For the demo we'll comment them out with a
  `// DEMO: hidden` marker so re-enabling is one line. Removal happens in the post-demo
  deletion sweep.
- Map "Deals" item to point to `/security/jobs` for the demo.
- Hide "Payments" sub-routes in the settings nav (keep the module installed but unlinked).

---

## 6. Reused Existing Components

What we plug into:

| Existing module / file                                                | How we reuse it |
|-----------------------------------------------------------------------|-----------------|
| `modules/inbox/*`                                                     | Untouched. Operator opens an inbox conversation, clicks **Parse for Quote** → calls `POST /security/quote-requests/parse` with the message body + `conversationId`. |
| `modules/email/*`                                                     | Untouched. Existing IMAP/OAuth wiring already feeds inbox; for the demo we'll paste-and-parse to avoid live email config. |
| `modules/ai-services/claude.service.ts`                               | Called from `security-quoting/email-parser.service.ts`. We import `getClient()` indirectly (need a new helper export — see Open Question Q3) or simply build our own Anthropic call inside the parser. |
| `modules/quotes/quote.service.ts`                                     | `approve()` constructs a `CreateQuoteInput` and calls `quoteService.create(request, data)`. We feed it the contact, line items (from rate card), `validUntil`, and the auto-linked `dealId` if present. PDF generation, email send, public token flow are all already wired. |
| `modules/invoices/*`                                                  | The existing "Convert quote to invoice" flow in `Quote` (`invoiceId` linkage + service method) covers Workflow A step 6. No changes needed. |
| `services/pdf.service.ts`                                             | Triggered by `quoteService` on send. Uses the tenant's default template. We'll seed one minimal `QuoteTemplate` for NSA with their (placeholder) branding in Phase 1. |
| `modules/deals/*`                                                     | The entire Jobs workflow rides on this. We add `ContractorAssignment` as a related child but do not modify deal service code. |
| `modules/pipelines/*`                                                 | Used as-is. The Security Operations pipeline + stages are seeded as data. |
| `modules/contacts/*`                                                  | The `clientName` from a parsed QuoteRequest becomes a `Contact` (created on the fly inside `approve()` if no match exists) and is attached to the resulting `Quote` and `Deal`. Standard contact dedupe by email if available. |
| `modules/notifications/*`                                             | Optional: dispatch a notification on `parse` so the operator gets an inbox notification when AI is done. Probably skip for the demo; the parse is synchronous from the UI's POV. |
| `frontend/src/pages/Deals.tsx`, `DealDetail.tsx`                      | Reused under `/security/jobs`. We add a pipeline filter prop and an "Assignments" tab. |
| `frontend/src/components/ui/*` (shadcn)                               | All forms, dialogs, badges, tables built on existing primitives — no new design system work. |
| `frontend/src/hooks/api/useDeals.ts`                                  | Reused for the jobs view. We add a new `useContractors`, `useQuoteRequests`, `useAssignments` following the exact same hook pattern. |

---

## 7. Seed Data Plan

A new script `backend/scripts/seed-nsa-demo.cjs` (idempotent like `seed-bootstrap.cjs`) creates:

### 7.1 Tenant configuration

- Looks up tenant by slug `nsa-security` (bootstrap script already created it).
- Sets `tenants.settings.security = { rateCardVersion: 'v1-demo' }` for traceability.
- Creates default `QuoteTemplate` for NSA (placeholder branding: name "NSA Security
  Consultants", primary color #1f2937, no logo).

### 7.2 Security Operations pipeline

- Creates `Pipeline` "Security Operations" with `isDefault = true` for tenant.
- Creates 6 `PipelineStage` rows per the table in §3.9.

### 7.3 ~20 dummy contractors

Mix designed to demo filtering and conflict detection:

| Count | Profile | PSIRA grade | Firearm | First aid | Driving |
|-------|---------|-------------|---------|-----------|---------|
| 4     | Elite close protection ops | A | yes | yes | yes |
| 4     | Senior armed guards | B | yes | yes | partial |
| 5     | Standard armed guards | C | yes | no | no |
| 4     | Unarmed/static guards | D | no | partial | no |
| 3     | Drivers / escorts | C-D | mixed | yes | yes |

Each gets:
- South-African-style names (e.g. "Thabo Mokoena", "Sipho Dlamini", "Anna van der Merwe", ...).
- Placeholder photo URL from `https://i.pravatar.cc/300?u=<contractor-id>` so the UI looks real.
- `psiraNumber` = a fake-looking string like `PSI-2348293`.
- 1–3 dummy documents in JSON (`[{ label: 'PSIRA Card', url: 'https://example.com/dummy.pdf' }]`).
- `active = true` for ~17 of them, `false` for 3 (to demo the active filter).

### 7.4 ~5 sample jobs (deals) in different pipeline stages

| # | Name | Stage | Value (R) | Notes |
|---|------|-------|-----------|-------|
| 1 | Sandton Convention Centre — June Gala | Inquiry | 28,800 | New inbound, not quoted yet |
| 2 | Acme Mining HQ — Site Guarding | Quoted | 144,000 | Quote sent, no contractors yet |
| 3 | Executive Protection — Mr. Naidoo | Confirmed | 92,000 | Quote accepted, no contractors yet |
| 4 | Hilton Sandton — VIP Stay | Staffed | 76,800 | 6 contractors assigned, future date |
| 5 | Mining Site Audit Escort | In Progress | 54,000 | 4 contractors assigned, today/tomorrow |

Each job has an attached `Contact` (the booking client) and (for #4, #5) the appropriate
`ContractorAssignment` rows. Job #4 deliberately includes a contractor who is **also** assigned
to job #5 with overlapping times so the conflict UI has something to show.

### 7.5 ~3 sample inbound parsed quote requests

Stored as `SecurityQuoteRequest` rows in `parsed` status with realistic-looking
`sourceText` and pre-parsed fields:

| # | sourceText sample | Parsed |
|---|-------------------|--------|
| 1 | "Hi, we need 6 armed guards for our company event at the Sandton Convention Centre on 12 June from 6pm to 2am. Please send a quote." | personnel=6, role=armed_guard, hours=8, location=Sandton, start=2026-06-12T18:00 |
| 2 | "Looking for close protection for our CEO during a 3-day trip to Cape Town next month. Two operators." | personnel=2, role=close_protection, hours=72, location=Cape Town |
| 3 | "Need an armed escort vehicle for cash-in-transit between our Centurion and Midrand branches tomorrow morning." | personnel=2, role=tactical, hours=4, location=Centurion → Midrand |

### 7.6 Rate card config (not seed, but worth listing)

Lives in `backend/src/modules/security-quoting/rate-card.config.ts`. Hardcoded for the demo:

```ts
export const RATE_CARD_V1 = {
  armed_guard:      { hourlyRate: 250, dayMinimumHours: 12 },
  unarmed_guard:    { hourlyRate: 180, dayMinimumHours: 12 },
  close_protection: { hourlyRate: 650, dayMinimumHours: 8  },
  tactical:         { hourlyRate: 850, dayMinimumHours: 6  },
  driver:           { hourlyRate: 220, dayMinimumHours: 8  },
  escort:           { hourlyRate: 350, dayMinimumHours: 6  },
} as const
```

Surcharges / overtime / public-holiday rates are out of scope for the demo.

---

## 8. Demo Walkthrough Script (5 minutes)

The script Nick will perform live. **If a feature isn't in this script, we don't build it.**

> **Setup**: browser at `localhost:5173`, logged in as `joseph@zorah.ai`. Sidebar shows Inbox,
> Quote Requests, Jobs, Calendar, Contractors, Quotes, Invoices.

**0:00 — Opening (15s)**
> "This is NSA's CRM. Two workflows: how a quote gets generated from an email, and how a job
> gets staffed. Let me show you both."

**0:15 — Workflow A: Email → Quote (2:00)**
1. **Inbox** → click an existing conversation from "Acme Events Co." (seeded as one of the 3
   parsed-but-not-yet-shown inbound requests — the conversation will be seeded in inbox too).
2. Point at the message: "6 armed guards for the Sandton event on 12 June." Click **Parse for
   Quote**.
3. A drawer slides in. After ~1s the AI fills: personnel=6, role=Armed Guard, hours=8,
   start=12 June 6pm, location=Sandton. Operator clicks **Save** → a new row appears under
   Quote Requests.
4. Navigate to **Quote Requests**. Show the new row + the two other seeded ones. Click into
   the new one.
5. Show editable fields. Tweak one (e.g. bump personnel from 6 to 8) to prove the human-in-the-
   loop is real. Click **Generate Quote**.
6. We land on `/billing/quotes/:id` — the existing quote builder. Show: line items pre-filled
   from rate card, total in ZAR, validUntil set 7 days out. Click **Send Quote** → PDF
   generates, email goes out (or a "sent" status appears for the demo).
7. Click **Convert to Invoice** → existing invoice flow opens with the quote data carried
   over.

**2:15 — Workflow B: Jobs + Contractors + Conflicts (2:30)**
1. **Jobs**. The existing deal kanban, repointed at the Security Operations pipeline. Show 5
   seeded jobs across stages.
2. Click **Hilton Sandton — VIP Stay** (Staffed stage). Show the **Assignments** tab — 6
   contractors with their roles, dates, status pills.
3. Click **Assign Contractor**. Dialog opens with a searchable list. Pick a contractor who's
   **already on job #5** at the same time. A red **Conflict** banner appears: "Thabo Mokoena
   is already assigned to *Mining Site Audit Escort* from … to …". Operator picks someone else
   from the list (clean) and confirms.
4. Navigate to **Contractors**. Show the card grid. Filter by **PSIRA Grade A** → 4 elite
   contractors. Filter by **Firearm Competent** → narrower set. Click into one — profile shows
   certifications, photo, assignment history.
5. Navigate to **Calendar**. Show the next 30 days. Jobs render as horizontal bars; each bar
   has the assigned contractors listed underneath. Move forward a week, point at overlapping
   assignments.

**4:45 — Close (15s)**
> "End-to-end: an email becomes a structured quote, a quote becomes an invoice, a job gets
> staffed with conflict-aware scheduling. Everything's tied together through one database."

---

## 9. Build Order

Each phase ends with a working demo of the features added so far. We don't move forward until
the previous phase clicks through cleanly.

### Phase 1 — Data model + provisioning (est. 4–6 h)
- Add the 4 enums, 3 models, 5 reverse relations to `prisma/schema.prisma`.
- Generate migration (likely manual, given the existing migration history concerns in
  `STATE.md` — follow the `db execute` pattern from plan 20.13).
- Write `scripts/seed-nsa-demo.cjs` — pipeline + stages + quote template + tenant settings.
- Verify schema with `npx prisma validate`, run a smoke `npx prisma studio` look.
- **Acceptance**: tables exist in Supabase; pipeline visible in `/pipelines` for NSA tenant.

### Phase 2 — Contractors backend + UI + seed (est. 6–8 h)
- `modules/security-contractors/` full CRUD (service, controller, routes, schema).
- Register under `/security/contractors`.
- Extend the seed script with 20 contractors.
- Frontend: `useContractors` hooks, `Contractors.tsx` list, `ContractorDetail.tsx`,
  `ContractorEdit.tsx`, `ContractorCard.tsx`, `ContractorBadges.tsx`.
- Sidebar entry "Contractors".
- **Acceptance**: Contractors list renders 20 cards, filters work, edit form saves.

### Phase 3 — Jobs (Deals reuse) + Assignments + conflict detection (est. 8–10 h)
- Provisioning: switch NSA tenant's default pipeline to Security Operations.
- `modules/security-assignments/` (service + routes + conflict query).
- Frontend `/security/jobs` page = `Deals.tsx` with pipeline filter prop.
- Frontend `/security/jobs/:id` = `DealDetail.tsx` with an **Assignments** tab built from
  `JobAssignmentList.tsx` + `AssignContractorDialog.tsx` + `ConflictWarning.tsx`.
- Extend seed with 5 jobs + 10 assignments (including the deliberate conflict pair).
- **Acceptance**: kanban shows 5 jobs across stages; assigning a contractor shows
  a real-time conflict; assignment list updates without refresh.

### Phase 4 — Quote parser + Quote Requests + auto-quote (est. 8–10 h)
- `modules/security-quoting/rate-card.config.ts` + `rate-card.service.ts` (pure-function unit
  test).
- `email-parser.prompt.ts` (structured JSON schema, examples).
- `email-parser.service.ts` (calls Claude, parses JSON, validates with zod, returns confidence).
- `quote-request.service.ts` (CRUD + `approve()` that calls `quoteService.create()`).
- Routes under `/security/quote-requests`.
- Frontend: `useQuoteRequests`, `QuoteRequests.tsx`, `QuoteRequestDetail.tsx`,
  `QuoteRequestParseDrawer.tsx`.
- **Inbox integration**: small **Parse for Quote** button on inbox conversation header that
  POSTs the latest message to the parser. (This is the only file we touch in
  `pages/Inbox.tsx`; we add the button, not core logic.)
- Extend seed with 3 sample quote requests + 1 sample inbox conversation that contains the
  source message for the live demo.
- **Acceptance**: paste-and-parse in <3s, edit fields, click **Generate Quote** → land on
  existing quote builder with line items prefilled.

### Phase 5 — Calendar view (est. 4–6 h)
- `GET /security/assignments/calendar?from=&to=`.
- `SecurityCalendar.tsx` with month + week toggle, jobs as date-range bars, assignments
  inline. Built on the existing FullCalendar (or whatever the test-drive scheduler uses).
- **Acceptance**: 30-day view renders all seeded jobs + assignments; clicking a bar opens
  the job.

### Phase 6 — Polish, sidebar pruning, demo dry-run (est. 4–6 h)
- Hide automotive nav (comment out, don't delete).
- Hide payments route in settings nav.
- Set NSA tenant branding (name, color) in `tenants.branding` so the quote PDF has the right
  logo.
- Run the §8 walkthrough script end-to-end three times, fix sharp edges (loading states,
  empty states, broken links, error toasts).
- **Acceptance**: cold cache, the 5-minute script runs without dev intervention.

### Out-of-band: deletion sweep (post-demo, separate session)

Once the two workflows are signed-off, delete: automotive modules + their schema (vehicles,
trade-ins, test-drives, parts, F&I, marketing-hub, finance-applications, payments, campaigns,
sequences, helpdesk, team-channels if not used). This is a destructive operation and will be a
dedicated planning doc of its own.

**Rough total: 34–46 hours of focused build.** Plus an unknown amount of demo-time polish.

---

## 10. Open Questions for Nick

### Q1. Should `SecurityContractor` extend `Contact`, even though the spec says no?
The spec says "separate model, do NOT extend Contact for now." I followed it. But: every
contractor has a name, phone, email — same fields as Contact. If we *ever* want a contractor to
be invited via a booking link, sent an SMS, or appear in deal participants, we'll regret the
split. **My recommendation**: stick with the separate model for the demo (faster, cleaner
filters) and migrate to `Contact` with a `contactType` discriminator in the post-deal hardening
pass. Confirm?

### Q2. Where exactly does "Parse for Quote" live in the inbox UI?
Two options:
- (a) Button on the conversation header (one click → parse the latest inbound message).
- (b) Right-click / hover-action on a specific message bubble.
I picked (a) as it's simpler. If you'd rather demo (b) — message-level "parse this one" — say
so; both are cheap.

### Q3. Do we add a new generic helper to `ai-services/claude.service.ts`, or call Anthropic directly from `security-quoting/email-parser.service.ts`?
Existing `claude.service.ts` exposes domain-specific helpers (`generateCopy`,
`checkBrandCompliance`, `generateVehicleDescription`). It does not export a generic
"structured-output call." Two choices:
- (a) Add `generateStructured(prompt, schema)` to `claude.service.ts` (lives in `ai-services`,
  technically a small core-module change → "upstream change needed").
- (b) Just instantiate Anthropic inside `email-parser.service.ts` (no core change, but we
  duplicate the API-key bootstrap code).
I lean (a) — one small, defensible upstream change is better than copy-pasted credentials code.
Confirm?

### Q4. What rate-card values do you want?
The numbers in §7.6 are placeholders. Demo will work fine with them. But if NSA has even
rough real numbers we can drop in (R/hour for each role), the demo lands harder. Send me what
you've got, otherwise I ship the placeholders.

### Q5. Confirm contractor photos via `pravatar.cc`?
For seed data I'm planning placeholder photo URLs from `i.pravatar.cc`. They're stable cartoon-
adjacent avatars. Risk: in front of a security client, the demo could look less serious than
real photos. Alternative: pick ~20 stock photos and put them in `frontend/public/seed/`. More
effort, more polish. Up to you.

### Q6. Do we surface "AI confidence" in the Quote Requests UI?
The parser returns a confidence number. Showing it is a nice demo flourish ("AI is 0.92
confident — feel free to review"). It also invites the client to question every parse. Show or
hide? I lean show, in a small muted badge.

### Q7. Single-tenant vs branch-aware?
The schema gives Deals and Quotes optional `branchId`. For the demo we'll leave it null
(single-location). If NSA already operates from multiple offices and we want to demo branch
filtering at a later stage, we'd surface the existing Branches module with a "Sites" relabel.
Just flagging — not blocking.

### Q8. Do we need any of the unused-but-retained modules (campaigns, sequences, helpdesk, team-channels) to be visibly hidden?
They show in the sidebar today. For the demo I'm assuming we hide everything except: Inbox,
Quote Requests, Jobs, Calendar, Contractors, Quotes, Invoices, Settings. Confirm — anything
else you want visible (e.g. Activities, Contacts, Reports)?

### Q9. Authentication for the demo — leave the existing JWT/cookie/Owner role as-is?
The seed bootstrap gave `joseph@zorah.ai` the `Owner` role with `{ "*": ["*"] }`. Fine for the
demo. Just confirming we're not building roles/permissions UI before the deal.

### Q10. Codebase contradiction I noticed: `InquiryClassifierService` already exists
`backend/src/modules/automotive/communication/inquiry-classifier.service.ts` already does
pattern-based intent classification + Claude-Haiku-eventual ("In production, this would call
Claude Haiku API" — never implemented). It's automotive-specific (vehicle make/model/budget
extraction). I'm **not** reusing it, because:
- Its entity shape is wrong for security (no `personnel_count`, `role_type`).
- It writes to `ConversationAutomotiveContext` which is automotive-only.
- It's pattern-based, we want LLM.
Just flagging in case you want to consolidate later. Nothing to do for the demo.

### Q11. Codebase contradiction: provisioning auto-runs an automotive pipeline
`modules/automotive/provisioning/` will create a default automotive pipeline if invoked. We must
**not** call it for the NSA tenant. The seed script in Phase 1 should explicitly create the
Security Operations pipeline first, and we should *not* hit `POST /automotive/provisioning/setup`
for NSA. Confirming we're aligned — say so if you want me to also gate provisioning explicitly
in code.

---

*Author: Claude. Awaiting Nick's review before any code changes.*
