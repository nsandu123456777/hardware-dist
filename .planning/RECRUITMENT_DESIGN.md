# Recruitment Module — Design Reference

**Status:** Phase R.1 (foundation) shipped — data model, state machine, provisioning.
Phases R.2–R.8 add services, parsing, UI, manpower rename, and seed/polish.

This is the canonical reference for the recruitment workflow. If a downstream
phase needs to change the lifecycle, criteria, or promotion path, update this
doc *and* the corresponding code in the same PR.

---

## End-to-end flow

```
Inbound candidate PDF (email/upload)
        │
        ▼
RecruitmentCandidate row (pending_review)
        │   ──► checklist evaluation (12 criteria)
        ▼
[pending_review] ──► flagged_for_review ──► called_in ──► awaiting_assessment
                 └─► rejected (terminal)        │              │
                                                └─► do_not_use ▼
                                                            grouped (in AssessmentGroup)
                                                                │
                                                                ▼
                                                          assessment_booked
                                                                │
                                                                ├─► passed_assessment (terminal)
                                                                └─► do_not_use (terminal)
```

Promotion path: when a candidate reaches **`passed_assessment`**, a
`ContractorProfile` is created (R.6) and `RecruitmentCandidate.promotedContractorProfileId`
is set, linking the recruitment lineage to the resulting contractor.

---

## RecruitmentCandidate lifecycle — 9 statuses

| Status                 | Meaning                                                                  | Terminal? |
| ---------------------- | ------------------------------------------------------------------------ | --------- |
| `pending_review`       | Default on ingest. Checklist not yet evaluated, or score below threshold. | no        |
| `flagged_for_review`   | Borderline result — operator must look manually.                         | no        |
| `rejected`             | Operator rejected (reason in `rejectionReason`).                         | **yes**   |
| `called_in`            | Operator decided to invite for an interview / fingerprinting.            | no        |
| `do_not_use`           | Blocklist (e.g. failed fingerprint, no-show, bad references).            | **yes**   |
| `awaiting_assessment`  | Cleared fingerprinting — waiting to be batched into a group.             | no        |
| `grouped`              | Member of an `AssessmentGroup` that is still being scheduled.            | no        |
| `assessment_booked`    | Group has a confirmed date at a shooting range.                          | no        |
| `passed_assessment`    | Promoted to `ContractorProfile`. End of recruitment lineage.             | **yes**   |

### State machine rules (R.1 — hard-coded; mirrors deal-stage)

| From                   | Allowed next                                          |
| ---------------------- | ----------------------------------------------------- |
| `pending_review`       | `flagged_for_review`, `rejected`, `called_in`         |
| `flagged_for_review`   | `rejected`, `called_in`                               |
| `called_in`            | `do_not_use`, `awaiting_assessment`                   |
| `awaiting_assessment`  | `grouped`                                             |
| `grouped`              | `assessment_booked`, `awaiting_assessment` ¹          |
| `assessment_booked`    | `passed_assessment`, `do_not_use`, `awaiting_assessment` ² |
| `rejected`             | — (terminal)                                          |
| `do_not_use`           | — (terminal)                                          |
| `passed_assessment`    | — (terminal)                                          |

¹ `grouped → awaiting_assessment` exists so that a candidate can fall back to
the awaiting pool when their group dissolves (range cancellation, etc.) without
re-running the called-in / fingerprinting steps.

² Same rationale for `assessment_booked → awaiting_assessment` — when an
already-confirmed group is cancelled (range pulled out, operator change of
mind), members go back to the awaiting pool since they were never actually
assessed. Added in Phase R.2.

All transitions go through `RecruitmentStateService.transitionCandidate`,
which writes a `RecruitmentStatusHistory` row in the same transaction.
Direct `prisma.recruitmentCandidate.update({ status })` calls are forbidden.

---

## AssessmentGroup lifecycle — 6 statuses

| Status            | Meaning                                                              |
| ----------------- | -------------------------------------------------------------------- |
| `forming`         | Members being added; not yet contacted any range.                    |
| `range_contacted` | Range emailed with proposed dates.                                   |
| `date_selected`   | Operator picked one of the proposed dates (`selectedDate` populated). |
| `confirmed`       | Range confirmed — candidates have been notified.                     |
| `completed`       | Assessment ran; outcomes recorded on each `AssessmentGroupMember`.   |
| `cancelled`       | Range pulled out, group dissolved. Members → `awaiting_assessment`.  |

`AssessmentGroup.groupNumber` is unique per tenant and used in outbound
comms ("Group #14 — Brakpan Range, 2026-06-12"). The next group number is
the current max + 1 (computed by R.2 service).

Range selection is round-robin: the active range with the oldest (or null)
`lastAssignedAt` gets the next group. `lastAssignedAt` is bumped when a group
moves to `range_contacted`.

---

## Recruitment checklist — 12 criteria

Seeded per tenant via `provision-nsa-tenant.cjs`. Stored as
`RecruitmentChecklist.criteria` JSON (one row per tenant).

| # | Key                          | Required for NSA |
| - | ---------------------------- | ---------------- |
|  1 | `training_facility_approved` | yes              |
|  2 | `psira_grade_minimum_c`      | yes              |
|  3 | `firearm_competency_valid`   | yes              |
|  4 | `first_aid_not_expired`      | yes              |
|  5 | `medical_not_expired`        | yes              |
|  6 | `age_21_or_older`            | yes              |
|  7 | `id_document_present`        | yes              |
|  8 | `references_minimum_2`       | yes              |
|  9 | `training_within_5_years`    | yes              |
| 10 | `contact_details_present`    | yes              |
| 11 | `documents_minimum_2`        | yes              |
| 12 | `not_in_do_not_use`          | yes              |

`RecruitmentCandidate.checklistResult` shape:
```json
[{ "key": "psira_grade_minimum_c", "pass": true, "reason": "Grade B verified" }, ...]
```
`checklistScore` is the count of `pass: true` entries (0–12).

Phase R.2 will define a threshold: score ≥ N → eligible for `called_in` straight
from `pending_review`; score < N → routed to `flagged_for_review`.

---

## Promotion path: candidate → contact → contractor profile

```
RecruitmentCandidate (no contact)
        │  operator clicks "Call in"
        ▼
Contact created (contactType = 'contractor', lifecycleStage = 'prospect')
RecruitmentCandidate.contactId set, status → called_in
        │  ... fingerprinting, group, assessment ...
        ▼
status → passed_assessment
        │  R.6 service creates ContractorProfile
        ▼
ContractorProfile (active=true)
RecruitmentCandidate.promotedContractorProfileId set, promotedAt = NOW()
```

Once promoted, the `RecruitmentCandidate` row is preserved as audit
provenance — the recruitment timeline is queryable via
`ContractorProfile.recruitmentSource`.

---

## Data model summary

| Model                       | Purpose                                                                 |
| --------------------------- | ----------------------------------------------------------------------- |
| `RecruitmentCandidate`      | One inbound applicant. Carries denormalised identity until linked.      |
| `RecruitmentStatusHistory`  | Append-only audit log of every status transition.                       |
| `ShootingRange`             | External assessment venue. Round-robin via `lastAssignedAt`.            |
| `AssessmentGroup`           | Batch of candidates booked together. `groupNumber` unique per tenant.   |
| `AssessmentGroupMember`     | Pivot RecruitmentCandidate ↔ AssessmentGroup; per-candidate outcome.    |
| `RecruitmentChecklist`      | Per-tenant criteria config. One row per tenant.                         |

All models are tenant-scoped and live behind the
`// ============ Recruitment Module ============` banner in
`backend/prisma/schema.prisma` — same carve-out pattern as the Security Module.

---

## Phase roadmap

| Phase | What it adds                                                  |
| ----- | ------------------------------------------------------------- |
| R.1   | Data model, migration, state machine, provisioning, tests *(this phase)* |
| R.2   | Services: candidate CRUD, group lifecycle, range round-robin  |
| R.3   | PDF parser → RecruitmentCandidate.extractedData               |
| R.4   | Inbox-side review UI                                          |
| R.5   | Groups + ranges UI                                            |
| R.6   | Promotion to ContractorProfile + "Manpower" rename            |
| R.7   | Seed data for demo                                            |
| R.8   | Polish, copy, edge cases                                      |
