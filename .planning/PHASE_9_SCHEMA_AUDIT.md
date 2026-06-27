# Phase 9 Analytics — Schema Audit

**Date:** 2026-05-27
**Audited at commit:** `286c508` (latest on `main`)
**Tenant probed:** `nsa-security` (id `d6aa6a55-48ae-4c59-8f84-09fbf7daeb2e`)
**Scope:** Read-only schema inventory + live-data sanity check + analytics-metric gap matrix + baseline performance + Phase 9.1 recommendation.

**Re-validated:** 2026-06-02 — still on commit `286c508` (schema byte-identical, so Parts 1/3/5 unchanged). Re-ran every Part 2 live-data query and all Part 4 EXPLAIN ANALYZE probes against the `nsa-security` tenant: **zero data drift** (11 quotes all draft / 0 `sent_at`; deals 8 Quoted+6 Staffed+2 In Progress+1 Confirmed; 24 assignments / 5,841 planned hrs; 20 contractors / 0 with documents / 0 expiry columns; 12 candidates; 0 activities) and perf still <3ms across the board. One nit vs. original: `is_override = true` on **2** assignments (1 `assigned`, 1 `confirmed`), not 1 — immaterial to conclusions. Report stands as written.

> **Note:** The prompt referenced "R.1 through R.11 complete" — actual progress on `main` is through R.16 (commits `e3b27ac` R.12, `a2e5628` R.13, `36e4002` R.14, `a335831` R.15, `2a70784` R.16 + `286c508` checklist-label fix). Doesn't change the audit conclusions but worth flagging.

---

## TL;DR — the three things that matter for Phase 9.1

1. **The Quote funnel is broken at the data layer.** `Quote.sentAt`, `viewedAt`, `respondedAt` all exist in the schema, are well-typed, indexed — and are **NULL on all 11 quotes in the tenant**. Either the send-quote service path is silently skipping the write, or operators have literally never clicked "Send Quote" in the demo. **Until this is verified and the field is populated reliably, every revenue-funnel metric is structurally impossible** (`quote-sent-to-accepted`, `time to quote sent`, etc.). The single highest-leverage 9.1 deliverable is to verify + fix this source of truth, not to add new tables.

2. **Compliance expiry tracking is structurally absent.** `ContractorProfile` represents certifications as bare booleans (`firearmCompetent`, `firstAidCertified`, `defensiveDriving`). PSIRA has grade + number but no expiry. There is no expiry column anywhere. The expiry data **exists upstream** in `RecruitmentCandidate.extractedData` (parsed from PDFs), but it's discarded at promotion time. Every "expiring in 30/60/90 days" metric in the Compliance lens is **❌ Missing data** — needs schema additions. This is the second-highest-leverage 9.1 deliverable.

3. **Performance is not the problem.** Every analytics-shaped query I ran completes in **<3ms** at current scale. Rollups, materialised views, and dedicated analytics indexes are premature. The 9.1 spec should focus on **plugging the data-capture holes**, not on a query layer. The query layer can stay as direct Prisma until tenant data is 10–100× current size.

The rest of the funnel (recruitment, ops, jobs, stage history, assignments) is **richly captured** and can be queried straight away. About 60% of the listed metrics are ✅ Queryable now; about 25% are ⚠️ Derivable with light work; about 15% are ❌ Missing data (mostly compliance + a few utilization fields).

---

## Part 1 — Schema Inventory

Schema is **171 models, 7767 lines**. Below is the categorised inventory of the models that touch analytics. For each, the full field list with timestamps highlighted and any obvious gaps flagged.

### A. Revenue & Quoting

| Model | Key fields | Timestamps captured | Gaps for analytics |
|---|---|---|---|
| `Quote` | quoteNumber, dealId, contactId, status (`draft/sent/viewed/accepted/rejected/expired`), validUntil, subtotal, taxAmount, discount, total, currency, rejectionReason, rejectionCategory, respondedByEmail, respondedByName, conversationId, invoiceId, ownerId | **createdAt, updatedAt, sentAt, viewedAt, respondedAt, pdfGeneratedAt, priceLockedAt, lastPriceChange, publicTokenExpiresAt** | Rich lifecycle — `sentAt`, `viewedAt`, `respondedAt` already model the funnel. **But see Part 2: these are NULL in practice.** |
| `QuoteRecipient` | quoteId, email, type (to/cc/bcc), token, viewCount | createdAt, **viewedAt, lastViewedAt, tokenExpiresAt** | Per-recipient open tracking exists. Multi-touch quote read analytics is structurally supported. |
| `QuoteLineItem` | quoteId, productId, partId, description, quantity, unitPrice, discount, taxRate, total, itemType, calculationBreakdown, variableValues | (none — derived from parent) | Line-item revenue mix queryable via `itemType` enum (vehicle/addon/trade_in_allowance/warranty/labor). |
| `QuoteComment` | quoteId, authorEmail, content, isInternal | createdAt | Useful for collaboration metrics; not for revenue. |
| `QuoteTemplate` | name, configuration | createdAt, updatedAt | Quote-by-template attribution available. |
| `Invoice` | invoiceNumber, quoteId, bookingId, dealId, contactId, status (9-value enum), subtotal, taxAmount, discount, total, currency, amountPaid, amountDue, billingName, billingEmail, conversationId | **createdAt, updatedAt, issueDate, dueDate, paidAt, sentAt, viewedAt, finalizedAt, finalizedBy, lastReminderSentAt, reminderCount, pdfGeneratedAt** | Excellent. Overdue/aging analytics straightforward. |
| `InvoiceLineItem` | invoiceId, description, quantity, unitPrice, total, itemType, partId, laborHours, laborRate | (none) | Revenue mix queryable. |
| `InvoiceRecipient` | invoiceId, email, type, token, viewCount | createdAt, viewedAt, lastViewedAt | Per-recipient open tracking, same as QuoteRecipient. |
| `PaymentTransaction` | invoiceId, amount, currency, status, provider, providerTransactionId | createdAt, updatedAt | Payment lifecycle captured. |
| `SecurityQuoteRequest` | conversationId, sourceText, clientName/Email/Phone, personnelCount, roleType, hours, startDate, endDate, location, aiModel, aiConfidence, status (`parsed/reviewed/quoted/rejected`), quoteId, dealId, rejectionReason | createdAt, updatedAt | **No `parsedAt` or `quotedAt` distinct from createdAt/updatedAt — but updatedAt approximates final-state timestamp.** Conversion from quote-request → quote derivable via `quoteId IS NOT NULL`. |
| `Conversation` (quoting-tagged via emailConnection) | channel, status, contactId, assignedTo, emailThreadId, branchId | createdAt, updatedAt, **lastMessageAt** | `lastMessageAt` is the bubble-to-top signal. Recruitment + quoting both share this model. |
| `Message` | conversationId, direction (inbound/outbound), channel, content, sentBy, attachments JSON | createdAt only (`sentBy` for outbound) | Outbound message createdAt = effective sent time. `sentAt` distinct field absent but inferable. |
| `EmailLog` | sender, recipient, subject, status | createdAt | Per-email delivery audit (separate from conversation). |

### B. Operations & Jobs

| Model | Key fields | Timestamps | Gaps |
|---|---|---|---|
| `Deal` | name, contactId, pipelineId, stageId, stageOrder, value, currency, customFields, pipelineFields, ownerId, isWon, isLost, lostReason, probability, tags | **createdAt, updatedAt, stageEnteredAt, expectedCloseDate, actualCloseDate** | Rich. `value` + `stageEnteredAt` + `actualCloseDate` give full win-rate and cycle-time analytics. |
| `DealStageHistory` | dealId, fromStageId, toStageId, movedBy, **duration** (int seconds) | **movedAt** | Append-only; per-stage durations already computed. Every probed transition has `duration` set. **Solid.** |
| `DealContact` | dealId, contactId, role, isPrimary | createdAt | |
| `DealAssignee` | dealId, userId, role, isPrimary | createdAt | Multi-assignee → per-consultant attribution works. |
| `ContractorAssignment` | dealId, contractorId, role (enum), startAt, endAt, status (`assigned/confirmed/on_site/completed/cancelled`), notes, isOverride, overrideReason, slotIndex | createdAt, updatedAt | **No actualStartAt/actualEndAt** — can't distinguish planned hours from realised hours. **No no-show flag** beyond `cancelled` status (which is ambiguous: who cancelled, contractor or client?). |
| `DealStaffingRequirement` | dealId, role, requiredCount, slotDetails JSON | createdAt, updatedAt | Required vs filled headcount queryable by joining ContractorAssignment. |
| `Branch` | name, code, brands, businessHours, managerId, isActive | createdAt, updatedAt | Full branch model. Deals/contacts/quotes/invoices all carry `branchId`. |
| `Pipeline` | name, isDefault | createdAt, updatedAt | |
| `PipelineStage` | pipelineId, name, **order**, probability, isWon, isLost | createdAt, updatedAt | `probability` + `isWon` + `isLost` flags drive forecast metrics. |

### C. People & Manpower

| Model | Key fields | Timestamps | Gaps |
|---|---|---|---|
| `Contact` | firstName, lastName, email, phone, mobile, jobTitle, lifecycleStage (7-value enum), contactType, leadScore, leadScoreBreakdown, source, ownerId, companyId, tags, primaryBranchId, customerSince | **createdAt, updatedAt, lastActivityAt, leadScoreUpdatedAt, customerSince, unsubscribedAt, lastBouncedAt, financialMetricsUpdatedAt** | Financial metrics already **denormalised on the row** — `totalRevenue`, `outstandingBalance`, `quoteValuePending`, `paidBookingsTotal`, `dealPipelineValue`, `activeSequencesCount`, `financialMetricsUpdatedAt`. **Top-clients / dormant-clients analytics are essentially pre-computed.** |
| `ContractorProfile` | contactId, **psiraGrade, psiraNumber, firearmCompetent (BOOL), firstAidCertified (BOOL), defensiveDriving (BOOL)**, documents JSON, notes, active | createdAt, updatedAt, deletedAt | **The core compliance gap.** Certifications are boolean flags with no expiry. PSIRA has grade + number but no expiry. Documents JSON has `{key, url, name, size, contentType}` — no expiry per doc. |
| `RecruitmentCandidate` | tenantId, contactId (linked at call-in), status (9-value), email, fullName, phone, extractedData JSON, checklistResult JSON, checklistScore (0-12), rejectionReason, doNotUseReason, promotedContractorProfileId | createdAt, updatedAt, **statusChangedAt, promotedAt** | `extractedData` JSON **contains every expiry date the analytics needs** (firearm expiry, first-aid expiry, medical expiry, ID number) — but it's dropped at promotion time. |
| `RecruitmentStatusHistory` | candidateId, fromStatus, toStatus, changedBy, notes | **changedAt** | Append-only audit, every transition timestamped. Probed sample shows full journey (4 transitions in ~1s). Solid. |
| `AssessmentGroup` | shootingRangeId, status (`forming/range_contacted/date_selected/confirmed/completed/cancelled`), proposedDates JSON, selectedDate, groupNumber | createdAt, updatedAt, **completedAt** | Lifecycle clear. `completedAt` populated on completion. |
| `AssessmentGroupMember` | groupId, candidateId, outcome (`pending/passed/failed`), outcomeNotes, recordedBy | createdAt, **recordedAt** | Per-member outcome with audit. |
| `ShootingRange` | name, contactEmail, contactPhone, capacity, active, **lastAssignedAt** | createdAt, updatedAt | Round-robin signal already on row. Range frequency analytics trivial. |
| `RecruitmentChecklist` | criteria JSON (12 criteria spec) | updatedAt | Per-tenant config. |

### D. Compliance & Documents

| Model | Compliance fields | Expiry tracking | Gaps |
|---|---|---|---|
| `ContractorProfile` | psiraGrade, psiraNumber, firearmCompetent, firstAidCertified, defensiveDriving | **NONE** | Every "expiring in N days" query is impossible against this model. |
| `RecruitmentCandidate.extractedData` | (JSON) training.firearmCompetency.expiryDate, training.firstAid.expiryDate, medical.expiryDate, identity.idNumber, identity.dateOfBirth | Inside JSON only | Not indexable. Not queryable by Prisma directly. Discarded on promotion. |
| `Message.attachments` (JSON) | `{key, url, name, size, contentType}` | None per attachment | Generic — these are inbox attachments not cert documents. |
| `FinanceApplicationDocument` | (automotive — finance proof) | n/a | Not applicable to security manpower. |
| `TestDrive.licenseExpiry` | Driver's license expiry **for test-drive customers** | One field, automotive context | Not applicable to contractor compliance. |
| `ComplianceActionLog` | actionType, entityType, entityId, performedBy, metadata JSON | createdAt | POPIA/GDPR audit log — covers data-subject requests, not certifications. |
| `DataSubjectRequest` | type, status, requestedBy | createdAt, updatedAt, completedAt, exportExpiresAt | POPIA only. |

**Conclusion:** there is **no general document-management model** with per-document expiry. There is **no certification-tracking model** with expiry. For the Compliance lens to work, this must be added.

### E. Audit & History

| Model | Coverage | Gaps |
|---|---|---|
| `DealStageHistory` | Every deal stage transition. `movedAt` + `duration` populated. | Solid. |
| `RecruitmentStatusHistory` | Every candidate status transition with from/to + actor. | Solid. |
| `RecruitmentEmail` | Append-only audit of every recruitment email (call-in, cleared, range-booking, etc.) with template key, to/from, body, variables, renderedBy, renderedAt. | Solid. **Use this for the Daily Email "emails sent" metric.** |
| `Activity` | Tasks, meetings, notes — rich event-type tagging (`quoteEventType`, `invoiceEventType`, `dealEventType`, `bookingEventType`). | **0 rows in NSA tenant** — the activities surface isn't being exercised. Schema is rich; it's underused. |
| `EmailLog` | Generic email delivery log (sender, recipient, subject, status). | Separate from RecruitmentEmail. |
| `LoginHistory` | Per-login record (user, ip, userAgent, success). | Could power "team activity" metrics. |
| `ComplianceActionLog` | POPIA actions only. | Doesn't cover security-cert audit. |
| `MarketingHubAuditLog` | Marketing-hub-specific audit. | Not relevant here. |

There is no generic per-record audit table (e.g., "ContractorAssignment edited by X on Y"). Field-level change tracking would require a new model.

---

## Part 2 — Live Data Check (NSA tenant)

| Area | Numbers |
|---|---|
| Quotes | 11 total, all `draft`, total value **R298,080**, range 2026-05-19 → 2026-05-26. **0 with `sent_at`. 0 with `responded_at`. 0 accepted. 0 rejected.** |
| SecurityQuoteRequests | 11 `quoted` (already created a Quote), 4 `parsed` (operator hasn't acted yet). |
| Deals (Security Operations) | 8 Quoted (R368,400), 1 Confirmed (R28,800), 6 Staffed (R1,942,500), 2 In Progress (R208,800). Total active pipeline: **R2,548,500 across 17 deals**. |
| DealStageHistory | 7 transitions recorded, all with `duration` populated. |
| ContractorAssignments | 15 assigned, 3 confirmed, 6 on_site, **0 completed, 0 cancelled**. Total planned hours: **5,841**. 1 override (S.D. ↔ T.M., close protection). |
| ContractorProfile | 20 total, 17 active. **All 20 have psiraGrade + psiraNumber.** 15 firearm-competent, 13 first-aid-certified. **All 5 sampled profiles have `documents: []` — empty.** |
| RecruitmentCandidate | 6 grouped, 5 pending_review, 1 rejected (12 total). |
| RecruitmentStatusHistory | Every probed candidate has 4 timestamped transitions (`null → pending_review → called_in → awaiting_assessment → grouped`). |
| Messages with attachments | 12 of 31 inbox messages carry attachment JSON. Shape `{key, url, name, size, contentType}` — no `expiresAt`. |
| RecruitmentEmail | 6 call-in, 6 cleared, 1 rejection. No range_booking_request fired (range workflow underexercised in current data). |
| Activity | **0 rows.** Tasks/notes/meetings layer is unused. |

### Sample candidate journey (anonymised)

```
D.P (current=grouped, score=12/12)
  2026-05-26 08:59:38  null → pending_review
  2026-05-26 09:00:33  pending_review → called_in
  2026-05-26 09:00:33  called_in → awaiting_assessment
  2026-05-26 09:00:33  awaiting_assessment → grouped
```

Every step has a precise timestamp. Average-time-in-stage is trivially queryable.

### Sample ContractorAssignment (anonymised)

```
S.D | close_protection | on_site | start=2026-05-18T04:00 | end=2026-05-24T18:00 | override=false
T.M | close_protection | confirmed | start=2026-05-22T04:00 | end=2026-05-24T18:00 | override=true (reason captured)
```

Override reason captured. But no `actualStartAt`/`actualEndAt` so realised vs planned hours indistinguishable.

---

## Part 3 — Analytics Metric Gap Matrix

Legend: ✅ queryable now · ⚠️ derivable (light work) · ❌ missing data (schema change) · ⛔ perf risk (would need rollups at scale)

### Revenue Lens

| Metric | Status | Note |
|---|---|---|
| Total quote value sent in date range | ⚠️ | Field exists (`sentAt`) but never populated in current data. **Fix data-write first, then ✅.** |
| Total invoiced revenue in date range | ✅ | `Invoice.total` × `issueDate`. |
| Quote → quote-sent conversion rate | ⚠️ | Same as above — needs `sentAt` populated. |
| Quote-sent → accepted conversion rate | ⚠️ | Needs `sentAt` + `respondedAt` populated. Schema ready. |
| Avg time inquiry-received → quote-sent | ⚠️ | `SecurityQuoteRequest.createdAt` → `Quote.sentAt` once populated. |
| Avg time quote-sent → client-decision | ⚠️ | `Quote.sentAt` → `respondedAt`. Same gating. |
| Average deal size | ✅ | `avg(Deal.value)`. |
| Win rate by quote type | ✅ | Quote has `type` (vehicle_sale/service/general) + status. |
| Per-consultant: quotes sent | ⚠️ | `count(Quote) WHERE ownerId = X AND sentAt IS NOT NULL`. |
| Per-consultant: response time | ⚠️ | Avg of `respondedAt - sentAt` by `ownerId`. |
| Per-consultant: conversion rate | ⚠️ | Accepted/sent by owner. |
| Per-consultant: deal size | ✅ | `avg(Deal.value) GROUP BY ownerId`. |
| Per-consultant: open quotes | ✅ | `count WHERE status IN ('sent','viewed') GROUP BY ownerId`. |
| Per-consultant: overdue follow-ups | ⚠️ | Need "follow-up due" definition — derivable from `Activity.dueDate < now() AND completedAt IS NULL AND assignedToId = X`, but Activity table is empty. |
| Top clients by revenue | ✅ | `Contact.totalRevenue` is pre-cached. |
| Top clients by quote volume | ✅ | `Contact.id JOIN Quote.contactId` count. |
| Dormant clients (no quote in 60+ days) | ✅ | `Contact WHERE NOT EXISTS quote in last 60d`. |

### Operations Lens

| Metric | Status | Note |
|---|---|---|
| Jobs starting today / this week | ✅ | `ContractorAssignment.startAt BETWEEN today AND today+7d`. |
| Contractors currently on-duty | ✅ | `ContractorAssignment WHERE status = 'on_site' AND now() BETWEEN startAt AND endAt`. |
| Conflicts in next 24h | ⚠️ | Index `(tenantId, contractorId, startAt, endAt)` already exists. Self-join for overlap detection is straightforward. |
| Active job value (sum of running work) | ✅ | `sum(Deal.value) WHERE stage = 'in_progress'`. |
| Job pipeline counts by stage | ✅ | `GROUP BY stageId`. |
| Branch activity comparison | ✅ | `branchId` on Deal/Quote/Invoice. |
| Jobs completed per month | ✅ | `Deal.actualCloseDate WHERE isWon = true`. |
| Average job duration | ✅ | `actualCloseDate - createdAt`. |
| Cancellation rate | ✅ | `Deal WHERE isLost = true / total`. Plus `ContractorAssignment.status = 'cancelled'`. |
| Override usage rate | ✅ | `ContractorAssignment.isOverride = true / total`. |
| Site frequency table | ✅ | `Deal.customFields.siteName` or location field — depends on schema usage. |
| Jobs stuck at stage > N days | ✅ | `Deal.stageEnteredAt < now() - N days`. |
| Quotes accepted with no job created | ✅ | `Quote WHERE status='accepted' AND dealId IS NULL`. Probed: 0 such quotes currently (because 0 accepted). |
| Realised vs planned hours per assignment | ❌ | No `actualStartAt` / `actualEndAt` on ContractorAssignment. **Needs schema addition.** |
| No-show rate | ❌ | No `noShow` flag; `cancelled` is ambiguous (operator vs contractor). **Needs schema addition** — see Part 5. |

### People Lens

| Metric | Status | Note |
|---|---|---|
| Active manpower count | ✅ | `ContractorProfile WHERE active = true`. |
| By PSIRA grade breakdown | ✅ | `GROUP BY psiraGrade`. |
| By certification breakdown | ✅ | Sum of booleans (firearmCompetent / firstAidCertified / defensiveDriving). |
| By branch breakdown | ⚠️ | ContractorProfile has no direct branchId; routes via `Contact.primaryBranchId`. Queryable but two-hop. |
| Off-roster count + reasons | ⚠️ | `active = false` count is easy; reason is in `notes` (unstructured). |
| Hours per contractor per month | ✅ | `sum(end - start) GROUP BY contractorId, date_trunc('month', startAt)`. |
| Idle contractors (zero hours this month) | ✅ | `LEFT JOIN ContractorAssignment + IS NULL`. |
| Overworked (200+ hrs/month) | ✅ | Same as hours-per-contractor + HAVING. |
| Average utilization rate | ⚠️ | Need a "capacity per contractor per month" baseline — define as constant (e.g., 160 working hours) or add per-contractor capacity field. **Decision needed, not schema.** |
| Contractor cancellation rate | ⚠️ | `ContractorAssignment.status = 'cancelled'`, but ambiguous attribution. **Improves with no-show flag.** |
| Override frequency per contractor | ✅ | `count WHERE isOverride = true GROUP BY contractorId`. |
| Most-requested contractors (by client) | ✅ | `Deal.contactId JOIN ContractorAssignment` count. |
| Recruitment applications received this month | ✅ | `RecruitmentCandidate WHERE createdAt >= date_trunc('month', now())`. |
| Pass-through rates per recruitment stage | ✅ | `RecruitmentStatusHistory` group + transitions. |
| Average time from application to promotion | ✅ | `promotedAt - createdAt` on promoted candidates. |
| Rejection reasons breakdown | ✅ | `RecruitmentCandidate.rejectionReason` + `doNotUseReason`. Free-text — categorisation would benefit, but text query works. |
| Training facility source quality | ⚠️ | Inside `extractedData.training.facility` JSON — queryable via Postgres JSON path but not indexed. |

### Compliance Lens

| Metric | Status | Note |
|---|---|---|
| PSIRA expiring in 30/60/90 days | ❌ | **No PSIRA expiry column on ContractorProfile.** Schema addition required. |
| Firearm comp expiring in 30/60/90 days | ❌ | Same — only a boolean. |
| First aid expiring in 30/60/90 days | ❌ | Same. |
| Medical expiring in 30/60/90 days | ❌ | No medical field on ContractorProfile at all. |
| ID document expiring in 30/60/90 days | ❌ | No ID expiry column. (`identity.idNumber` lives in extractedData JSON.) |
| Driver's license expiring in 30/60/90 days | ❌ | No drivers-license column on ContractorProfile. |
| % fully compliant manpower | ❌ | Depends on expiry columns above. |
| % expiring within 60 days | ❌ | Same. |
| % currently non-compliant | ❌ | Same. |
| Compliance by branch | ❌ | Same. |
| Recruitment lineage coverage (% of manpower with traceable path) | ✅ | `ContractorProfile JOIN RecruitmentCandidate ON recruitmentSource` — count vs total. |
| Override-reason coverage (% overrides with reason) | ✅ | `count WHERE isOverride = true AND overrideReason IS NOT NULL`. |
| Sensitive field access log | ❌ | No row-level access audit. `ComplianceActionLog` is POPIA-scoped, not security-cert. **Decision: do we need it for Phase 9?** |

**The Compliance lens is the largest concentration of `❌` ratings.** Phase 9.1's main schema work lives here.

### Daily Report Email

| Metric | Status | Source |
|---|---|---|
| Today's running jobs count | ✅ | ContractorAssignment active windows. |
| Today's starting/ending jobs | ✅ | ContractorAssignment.startAt/endAt = today. |
| This week's revenue invoiced | ✅ | Invoice.issueDate this week, sum total. |
| This week's quotes sent | ⚠️ | Quote.sentAt — needs population. |
| This week's jobs completed | ✅ | Deal.actualCloseDate this week + isWon. |
| PSIRAs expiring this week | ❌ | No expiry column. |
| Quotes overdue follow-up | ⚠️ | Needs follow-up rule + Activity layer used. |
| Candidates pending review | ✅ | `RecruitmentCandidate WHERE status IN ('pending_review','flagged_for_review')`. |

---

## Part 4 — Performance Baseline

Ran `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` on 7 representative queries against the NSA tenant. Postgres 15 via Supabase, local connection.

| # | Query | Execution | Planning | Rows |
|---|---|---|---|---|
| Q1 | Quote value by month (last 12 months) | **2.44ms** | 20.10ms | 1 |
| Q2 | Per-owner quote count + avg response time | **0.27ms** | 0.77ms | 0 (no sent quotes) |
| Q3 | Contractor utilization — sum hours last 30 days | **0.85ms** | 7.11ms | 16 |
| Q4 | Accepted quotes with no deal link | **0.06ms** | 0.20ms | 1 |
| Q5 | Recruitment funnel — count + avg time in status | **2.87ms** | 11.89ms | 3 |
| Q6 | Avg deal stage duration (last 12 months) | **1.63ms** | 33.34ms | 4 |
| Q7 | All active contractor_profiles for tenant (baseline scan) | **0.31ms** | 11.19ms | 17 |

**Conclusion:** every query is well under the 200ms flag. Planning time exceeds execution at this data scale, which is normal for small data. **No rollup tables or materialised views are warranted for Phase 9.1.** A direct query layer using Prisma is sufficient for the next 10–100× growth.

Indexes already in place that matter:
- `(tenantId, status)` on Quote, Deal, RecruitmentCandidate, AssessmentGroup
- `(tenantId, createdAt)` on Deal
- `(tenantId, contractorId, startAt, endAt)` on ContractorAssignment
- `(startAt, endAt)` on ContractorAssignment
- `(tenantId, dueDate)` on Invoice
- `(tenantId, contactId)` on Quote, Invoice
- `(tenantId, totalRevenue)` on Contact (for top-clients sort)

---

## Part 5 — Synthesis (Phase 9.1 Recommended Scope)

### A. What's solid

- **Recruitment lens:** every metric ✅ or ⚠️ with derivation. Status history is fully timestamped. Promotion lineage traceable. No schema work needed.
- **Operations lens (Deals + Jobs):** stage history, value, win/loss, assignment hours — all queryable. Override audit captured. Branch breakdown works.
- **Per-client metrics:** `Contact` already carries denormalised `totalRevenue`, `outstandingBalance`, `quoteValuePending`, `dealPipelineValue`. Top-clients and dormancy analytics are essentially pre-computed.
- **Invoice analytics:** rich lifecycle timestamps (issueDate, dueDate, paidAt, sentAt, viewedAt, lastReminderSentAt). Aging / overdue / partial-payment queries trivial.
- **Performance:** sub-3ms everywhere. No infra work needed.

### B. What's missing — concrete schema additions for 9.1

These are the column additions required to unlock the ❌ metrics. Listed light → heavy.

#### B1. ContractorProfile — certification expiry columns (LIGHT, single migration)

| Column | Type | Why |
|---|---|---|
| `psiraExpiryAt` | `DateTime?` | PSIRA renewal cycle ~24 months; required for "PSIRA expiring in N days" metric. |
| `firearmCompetencyExpiryAt` | `DateTime?` | Firearm comp typically 5 years from issue. |
| `firstAidExpiryAt` | `DateTime?` | First-aid certs typically 3 years. |
| `medicalExpiryAt` | `DateTime?` | Annual medicals typical. |
| `idDocumentExpiryAt` | `DateTime?` | Smart-card IDs / passports. |
| `driversLicenseExpiryAt` | `DateTime?` | 5-year SA licence. |
| `idNumber` | `String?` | Currently buried in `Contact.customFields` or `extractedData`; promote to column. |
| `dateOfBirth` | `DateTime?` | Same reason; also enables age-based reporting. |

**Index:** `@@index([tenantId, psiraExpiryAt])`, `@@index([tenantId, firearmCompetencyExpiryAt])` etc. — six small composite indexes, or one combined.

**Promotion service change:** when `RecruitmentCandidate` → `ContractorProfile` (line 521-526 in recruitment-candidates.service.ts area), copy these fields from `RecruitmentCandidate.extractedData` into the new columns.

#### B2. ContractorAssignment — realised-hours + no-show (LIGHT)

| Column | Type | Why |
|---|---|---|
| `actualStartAt` | `DateTime?` | Captured at check-in. Distinguishes planned vs realised. |
| `actualEndAt` | `DateTime?` | Captured at check-out. |
| `noShowFlag` | `Boolean default(false)` | Distinguishes contractor-no-show from operator-cancellation. |
| `cancellationReason` | `String?` | Categorical ("contractor-cancelled", "client-cancelled", "weather", "double-booked"). |

#### B3. Quote — fix `sentAt` writes (NO SCHEMA CHANGE; SERVICE FIX)

The field exists. It's just not being populated. **Investigation deliverable for 9.1**: trace the send-quote service path (`useSendQuote` → backend `/quotes/:id/send`) and confirm `sentAt = now()` is written. If not, fix it. If it IS written but the demo simply never triggers it, that's a demo issue not an analytics issue — but call it out so the daily-report email isn't permanently 0.

#### B4. Daily Report — `DailyReportSnapshot` table (LIGHT)

A simple row-per-day snapshot, populated by a scheduled job. Carries the daily email's numbers so we can backfill / recompute / chart over time:

```
DailyReportSnapshot
  id                    String   @id
  tenantId              String
  reportDate            Date     @unique (per tenant)
  runningJobsCount      Int
  startingTodayCount    Int
  endingTodayCount      Int
  weekRevenueInvoiced   Decimal
  weekQuotesSent        Int
  weekJobsCompleted     Int
  psiraExpiringThisWeek Int
  quotesOverdue         Int
  candidatesPendingReview Int
  snapshotPayload       Json   (full breakdown for drill-in)
  computedAt            DateTime
```

Not a rollup table (those are perf-driven and not needed yet). This is a **time-series record of the report itself** so trends over weeks/months become charts.

#### B5. (Optional, deferred) `CertificationDocument` model

Adds a proper per-certification document model with file URL, issue date, expiry, issuing authority. **Not for 9.1.** Phase 9.2 candidate if the operator wants to upload + verify documents in the UI.

### C. Rollup tables — NOT needed for 9.1

At current data scale (17 deals, 12 candidates, 20 contractors, 60 conversations), every analytical query runs under 3ms. **Defer rollup tables to Phase 10+.** When a single tenant has ~5k deals or ~10k candidates, revisit. The structures to consider then:

- `RevenueRollupDaily(tenantId, date, quotesCreated, quotesSent, quotesAccepted, invoicedAmount, paymentsReceived)`
- `ContractorUtilizationRollupMonthly(tenantId, contractorId, yearMonth, plannedHours, actualHours, assignmentCount, overrideCount)`
- `PipelineFunnelRollupDaily(tenantId, pipelineId, stageId, date, dealsEntered, dealsExited, avgValue)`

Build these only when a live query exceeds ~500ms on a real tenant.

### D. Indexes needed

Beyond what already exists, add **only if** B1/B2 above land:

- `ContractorProfile (tenantId, psiraExpiryAt)`
- `ContractorProfile (tenantId, firearmCompetencyExpiryAt)`
- `ContractorProfile (tenantId, firstAidExpiryAt)`
- `ContractorProfile (tenantId, medicalExpiryAt)`
- `ContractorProfile (tenantId, idDocumentExpiryAt)`
- `ContractorAssignment (tenantId, actualStartAt)` (for realised-hours queries)

No other index additions warranted by the audit.

### E. Recommended Phase 9.1 deliverable scope

A 2-week phase. In priority order:

1. **Investigate `Quote.sentAt` write path** (Day 1) — confirm whether the service sets it. If not, add a one-line fix. If demo just never triggers send, log this so the demo script gets updated. **Without this, the revenue funnel is dead in the water.**

2. **Add the 8 ContractorProfile expiry columns + idNumber + dateOfBirth** (Day 1–2) — single Prisma migration with 6 new indexes. Update promotion service to copy from `extractedData`. Backfill seed data + demo-tools-created profiles with random-but-realistic expiries.

3. **Add the 4 ContractorAssignment realised-hours/no-show columns** (Day 2) — single migration. Update assignment record/edit endpoints to accept the new fields.

4. **Build the query layer — direct Prisma, no rollups** (Day 3–7) — implement four service classes mirroring the four lenses (`RevenueAnalyticsService`, `OperationsAnalyticsService`, `PeopleAnalyticsService`, `ComplianceAnalyticsService`). Each method returns a typed result keyed off date ranges + filters. ~30 endpoints total. Aim for sub-50ms p95 at current data.

5. **Add `DailyReportSnapshot` model + scheduled job** (Day 8–9) — runs nightly, persists the daily summary, sends email via the existing email-send pipeline. The job reads from the four analytics services above so the email is consistent with what the dashboard shows.

6. **One frontend Analytics page** (Day 10–12) — five tabs (Revenue / Operations / People / Compliance / Daily Report). Charts via existing chart lib. No drilldowns yet (Phase 9.2).

7. **Integration tests + smoke** (Day 13–14) — unit tests per service method, integration tests for endpoints, end-to-end smoke verifying the daily email lands.

**Out of scope for 9.1, recommended for 9.2:**
- Rollup tables (not needed at current scale)
- Field-level access audit (compliance lens has it as `❌` but defer)
- `CertificationDocument` model with file upload (let the operator manage expiries in a form first; uploads can come later)
- Drilldown views on the dashboard

### F. The headline risk

**The `Quote.sentAt` finding from Part 2 is the single most important thing to verify on Day 1.** If it turns out the send-quote service silently skips that write, every revenue metric we build will read zero until that's fixed. If it turns out operators simply never click "send" in the demo, the analytics is correct but the demo story is incomplete. Either way, find out before building 30 endpoints on top of empty fields.

---

## Appendix — Files I read

- `backend/prisma/schema.prisma` (lines 350-467, 604-754, 945-1110, 1350-1512, 2251-2272, 2802-2997, 3517-3617, 7279-7449, 7456-7763)
- `.planning/PROJECT.md`, `.planning/NSA_DEMO_BUILD.md`, `.planning/ROADMAP.md`
- Live SQL probes against `nsa-security` tenant (Postgres via local DATABASE_URL)
- 7 EXPLAIN ANALYZE runs

No code modifications. No commits. Pure read + this report.
