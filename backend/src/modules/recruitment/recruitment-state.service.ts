// recruitment-state.service.ts — Phase R.1
//
// Central state machine for RecruitmentCandidate. Mirrors the deal-stage
// pattern (Phase 8.1): every status change goes through transitionCandidate
// so we always:
//   - validate the transition is allowed
//   - update status + statusChangedAt + statusChangedBy atomically with
//   - append a RecruitmentStatusHistory audit row
//
// Direct prisma.recruitmentCandidate.update({ status }) calls are forbidden.
//
// TODO: lift the transition table into the database (per-tenant override)
// when a second client needs a different recruitment flow. For now it's
// hard-coded — same shape as the Security Operations deal-stage table.

import type { Prisma, RecruitmentCandidate, RecruitmentCandidateStatus } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { BadRequestError, NotFoundError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { sendRecruitmentEmailQuiet } from '../recruitment-emails/recruitment-emails.service.js'
import { tryAutoFormGroup } from '../assessment-groups/auto-form.js'

// R.3: candidate-targeted emails fired post-transition. Operational defaults
// stand in for fields the operator would normally supply in the UI (date /
// address). Phase R.4 will replace the defaults with form-driven values.
const DEFAULT_INTERVIEW_ADDRESS = 'NSA Security Consultants, NSA Johannesburg HQ, 12 Rivonia Road, Sandton'
const DEFAULT_INTERVIEW_DATE_PLACEHOLDER = 'to be confirmed'
const DEFAULT_INTERVIEW_TIME_PLACEHOLDER = 'to be confirmed'
const DEFAULT_ASSESSMENT_WINDOW = 'within 4 weeks'

// Prisma 7 typed extensions surface the `tx` from `prisma.$transaction(async (tx) => ...)`
// as a distinct type from `Prisma.TransactionClient`. Derive `Tx` from the
// callback parameter so callers passing their own `tx` (also from $transaction)
// match without needing casts.
//
// The Prisma reference type — symmetric for any places that genuinely need it.
type _PrismaTxClient = Prisma.TransactionClient // referenced for type-side clarity
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
// Silence the unused-type linter complaint while keeping the reference visible.
export type { _PrismaTxClient as RecruitmentStateTxClient }

// --- Transition rules (hard-coded) --------------------------------------

// Maps current status → allowed next statuses. Terminal statuses appear as
// keys with an empty array; that's how `getAllowedTransitions` reports them
// without a separate concept of "terminal".
const ALLOWED_TRANSITIONS: Record<RecruitmentCandidateStatus, RecruitmentCandidateStatus[]> = {
  pending_review: ['flagged_for_review', 'rejected', 'called_in'],
  flagged_for_review: ['rejected', 'called_in'],
  called_in: ['do_not_use', 'awaiting_assessment'],
  awaiting_assessment: ['grouped'],
  // A group can dissolve and members fall back to the awaiting pool; that's
  // why grouped → awaiting_assessment is legal.
  grouped: ['assessment_booked', 'awaiting_assessment'],
  // R.2 addition: a confirmed group can also be cancelled (range pulled out,
  // operator changes mind, etc.) — members go back to the awaiting pool
  // since they were never assessed.
  assessment_booked: ['passed_assessment', 'do_not_use', 'awaiting_assessment'],
  // Terminal states — no outgoing transitions.
  rejected: [],
  do_not_use: [],
  passed_assessment: [],
}

const TERMINAL_STATUSES = new Set<RecruitmentCandidateStatus>(
  (Object.keys(ALLOWED_TRANSITIONS) as RecruitmentCandidateStatus[]).filter((s) => ALLOWED_TRANSITIONS[s].length === 0)
)

function isTerminal(status: RecruitmentCandidateStatus): boolean {
  return TERMINAL_STATUSES.has(status)
}

// --- Service ------------------------------------------------------------

export class RecruitmentStateService {
  /**
   * Return the list of statuses a candidate in `currentStatus` is allowed to
   * move to. Returns an empty array for terminal statuses.
   *
   * Pure / synchronous — safe to call from UI helpers without touching the DB.
   */
  getAllowedTransitions(currentStatus: RecruitmentCandidateStatus): RecruitmentCandidateStatus[] {
    return [...(ALLOWED_TRANSITIONS[currentStatus] ?? [])]
  }

  /**
   * Move a candidate to `toStatus`. The ONLY supported path for changing
   * `RecruitmentCandidate.status` — direct prisma updates of the status
   * column are forbidden going forward.
   *
   * Rejects with:
   *   - NotFoundError when the candidate doesn't exist in this tenant
   *   - BadRequestError when the transition isn't allowed by the rules
   *
   * Writes one RecruitmentStatusHistory row per call, atomically with the
   * candidate update.
   *
   * R.2: accepts an optional `tx` argument so the caller can compose the
   * transition into a larger transaction (e.g. group formation, promotion
   * to ContractorProfile). When `tx` is passed we use it directly without
   * opening a nested transaction — Prisma forbids nested $transaction calls.
   */
  async transitionCandidate(
    tenantId: string,
    candidateId: string,
    toStatus: RecruitmentCandidateStatus,
    userId: string,
    notes?: string,
    tx?: Tx
  ): Promise<RecruitmentCandidate> {
    // When the caller passes a tx, they own the parent transaction's
    // lifecycle and are responsible for firing any emails after their
    // own commit. We don't fire here because the parent could roll back.
    if (tx) {
      return this.runTransition(tx, tenantId, candidateId, toStatus, userId, notes)
    }

    // R.10: capture fromStatus before the transition so fireTransitionEmail
    // can disambiguate which template to fire on multi-source statuses
    // (e.g. do_not_use can come from called_in (criminal-record path) or
    // assessment_booked (failed-assessment path, handled by recordOutcomes).
    const fromRow = await prisma.recruitmentCandidate.findFirst({
      where: { id: candidateId, tenantId },
      select: { status: true },
    })
    const fromStatus = fromRow?.status ?? null

    const updated = await prisma.$transaction((newTx) =>
      this.runTransition(newTx, tenantId, candidateId, toStatus, userId, notes)
    )

    // Post-commit, fire-and-forget email for candidate-targeted transitions.
    // sendRecruitmentEmailQuiet swallows errors — a missing template or
    // recipient never blocks the transition path. We await so tests are
    // deterministic; in production these are sub-millisecond inserts.
    await this.fireTransitionEmail(updated, fromStatus, notes)

    // R.11: strict server-side auto-form. When a candidate lands in
    // awaiting_assessment and the tenant's awaiting pool just reached
    // GROUP_SIZE (6), form a group immediately. Bypassed during seed via
    // NSA_DISABLE_RECRUITMENT_AUTOFORM=1.
    if (toStatus === 'awaiting_assessment') {
      await tryAutoFormGroup(tenantId, userId)
    }

    return updated
  }

  // Determine which template (if any) corresponds to this transition and
  // dispatch. Standalone for testability — keep all the routing logic here,
  // not inline.
  //
  // R.10 coverage matrix (transitions fired here vs. elsewhere):
  //   pending_review     → rejected            : recruitment_rejection
  //   flagged_for_review → rejected            : recruitment_rejection
  //   called_in          → do_not_use          : recruitment_rejection_criminal
  //   pending_review/    → called_in           : recruitment_call_in
  //     flagged_for_review
  //   called_in          → awaiting_assessment : recruitment_cleared
  //   assessment_booked  → do_not_use          : (handled by recordOutcomes
  //                                              with assessment_failed — we
  //                                              skip here to avoid duplicates)
  //   assessment_booked  → passed_assessment   : (handled by recordOutcomes
  //                                              with assessment_passed — we
  //                                              skip here to avoid duplicates
  //                                              when promotion runs inside a tx)
  private async fireTransitionEmail(
    candidate: RecruitmentCandidate,
    fromStatus: RecruitmentCandidateStatus | null,
    notes: string | undefined
  ): Promise<void> {
    const common = {
      tenantId: candidate.tenantId,
      candidateId: candidate.id,
      toEmail: candidate.email,
      renderedBy: candidate.statusChangedBy ?? candidate.createdBy,
    }
    switch (candidate.status) {
      case 'rejected':
        await sendRecruitmentEmailQuiet({
          ...common,
          templateKey: 'recruitment_rejection',
          variables: {
            candidateName: candidate.fullName,
            reason: notes ?? candidate.rejectionReason ?? 'After review of your application',
          },
        })
        return
      case 'called_in':
        await sendRecruitmentEmailQuiet({
          ...common,
          templateKey: 'recruitment_call_in',
          variables: {
            candidateName: candidate.fullName,
            interviewDate: DEFAULT_INTERVIEW_DATE_PLACEHOLDER,
            interviewTime: DEFAULT_INTERVIEW_TIME_PLACEHOLDER,
            officeAddress: DEFAULT_INTERVIEW_ADDRESS,
          },
        })
        return
      case 'awaiting_assessment':
        await sendRecruitmentEmailQuiet({
          ...common,
          templateKey: 'recruitment_cleared',
          variables: {
            candidateName: candidate.fullName,
            expectedAssessmentWindow: DEFAULT_ASSESSMENT_WINDOW,
          },
        })
        return
      case 'do_not_use':
        // R.10: do_not_use from called_in is the criminal-record path.
        // do_not_use from assessment_booked is the failed-assessment path
        // and is fired by recordOutcomes (with the richer assessment date).
        // Skip here for assessment_booked to avoid duplicate sends.
        if (fromStatus === 'called_in') {
          await sendRecruitmentEmailQuiet({
            ...common,
            templateKey: 'recruitment_rejection_criminal',
            variables: { candidateName: candidate.fullName },
          })
        }
        return
      // Other statuses (pending_review, flagged_for_review, grouped,
      // assessment_booked) are either initial/intermediate operator-only
      // states or are owned by other services. passed_assessment is fired
      // by recordOutcomes (which has assessment date + range name context).
      default:
        return
    }
  }

  // Single source of truth for the validation + write. Always runs against a
  // transaction client so history + status update commit together.
  private async runTransition(
    tx: Tx,
    tenantId: string,
    candidateId: string,
    toStatus: RecruitmentCandidateStatus,
    userId: string,
    notes: string | undefined
  ): Promise<RecruitmentCandidate> {
    const candidate = await tx.recruitmentCandidate.findFirst({
      where: { id: candidateId, tenantId },
    })
    if (!candidate) {
      throw new NotFoundError('RecruitmentCandidate', candidateId)
    }

    const fromStatus = candidate.status

    if (fromStatus === toStatus) {
      throw new BadRequestError(`Cannot transition: candidate is already in '${fromStatus}' status`)
    }

    if (isTerminal(fromStatus)) {
      throw new BadRequestError(`Cannot transition: candidate is in '${fromStatus}' status (terminal)`)
    }

    const allowed = ALLOWED_TRANSITIONS[fromStatus]
    if (!allowed.includes(toStatus)) {
      throw new BadRequestError(
        `Cannot transition: '${fromStatus}' → '${toStatus}' is not allowed. ` +
          `Valid transitions: ${allowed.length > 0 ? allowed.join(', ') : '(none)'}`
      )
    }

    const now = new Date()

    await tx.recruitmentStatusHistory.create({
      data: {
        tenantId,
        candidateId,
        fromStatus,
        toStatus,
        changedBy: userId,
        changedAt: now,
        notes: notes ?? null,
      },
    })

    const updated = await tx.recruitmentCandidate.update({
      where: { id: candidateId },
      data: {
        status: toStatus,
        statusChangedAt: now,
        statusChangedBy: userId,
      },
    })

    logger.info(
      {
        tenantId,
        candidateId,
        fromStatus,
        toStatus,
        userId,
      },
      'Recruitment candidate status transitioned'
    )

    return updated
  }
}

export const recruitmentStateService = new RecruitmentStateService()
