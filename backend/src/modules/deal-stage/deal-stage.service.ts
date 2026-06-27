// deal-stage.service.ts — generic stage transition orchestrator for Deals.
//
// Phase 8.1. Centralises every stage change so we get:
//   - validation that the transition is allowed by the pipeline's rules
//   - audit log entry (DealStageHistory) on every change
//   - won/lost flagging when the target stage is terminal
//   - auto-advance hooks for downstream automation (e.g. security staffing)
//
// TODO: this service lives in NSA for now because checkAutoAdvance reads
// DealStaffingRequirement (NSA-only). Lift transitionStage into core when the
// staffing strategy is generalised behind an interface.
//
// TODO: transition rules are hardcoded for Security Operations pipeline.
// Make data-driven by adding allowedNextStageIds to PipelineStage upstream.

import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { BadRequestError, NotFoundError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { deriveStaffingRequirements } from './staffing-derivation.js'

// --- Transition rules (hardcoded) ----------------------------------------

// Stage names referenced by the Security Operations pipeline. Match the seed.
const SECURITY_PIPELINE_NAME = 'Security Operations'

const SECURITY_TRANSITIONS: Record<string, string[]> = {
  Inquiry: ['Quoted', 'Cancelled'],
  Quoted: ['Confirmed', 'Cancelled'],
  Confirmed: ['Staffed', 'Cancelled'],
  Staffed: ['In Progress', 'Cancelled'],
  'In Progress': ['Completed', 'Cancelled'],
  Completed: [], // terminal
  Cancelled: [], // terminal
}

// Look up the transition map for a pipeline. Returns null when the pipeline
// has no rules — callers can decide to allow anything (legacy pipelines) or
// reject (strict mode). For now we allow when no rules exist so non-security
// pipelines aren't broken by this service.
function getTransitionRules(pipelineName: string): Record<string, string[]> | null {
  if (pipelineName === SECURITY_PIPELINE_NAME) return SECURITY_TRANSITIONS
  return null
}

// --- Types --------------------------------------------------------------

export interface TransitionStageOptions {
  /** User performing the transition (audit). */
  transitionedBy: string
  /** Optional reason — logged + returned in response. Not persisted (yet). */
  reason?: string
  /** True when triggered by a system rule (auto-advance) rather than a user. */
  isAuto?: boolean
}

export interface TransitionResult {
  dealId: string
  previousStage: { id: string; name: string }
  newStage: { id: string; name: string }
  transitionedAt: Date
  reason: string | null
  isAuto: boolean
}

export interface StaffingByRole {
  required: number
  filled: number
}

export interface StaffingStatus {
  required: number
  filled: number
  byRole: Record<string, StaffingByRole>
  isFullyStaffed: boolean
}

// --- Service ------------------------------------------------------------

export class DealStageService {
  /**
   * Move a deal to a new stage. The ONLY supported path for stage changes —
   * direct prisma.deal.update({ stageId }) is forbidden going forward.
   *
   * Rejects:
   *   - deal not found (404)
   *   - target stage not in deal's pipeline (400)
   *   - transition not allowed by pipeline rules (400)
   */
  async transitionStage(
    tenantId: string,
    dealId: string,
    targetStageId: string,
    options: TransitionStageOptions
  ): Promise<TransitionResult> {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
      include: { pipeline: { include: { stages: true } } },
    })
    if (!deal) throw new NotFoundError('Deal', dealId)

    const fromStage = deal.pipeline.stages.find((s) => s.id === deal.stageId)
    const toStage = deal.pipeline.stages.find((s) => s.id === targetStageId)
    if (!toStage) {
      throw new BadRequestError(
        `Stage ${targetStageId} does not belong to pipeline ${deal.pipelineId}`
      )
    }
    if (!fromStage) {
      // Defensive — should never happen since deal.stageId references this pipeline.
      throw new BadRequestError(`Deal ${dealId} is in an unknown stage`)
    }

    // No-op if already there.
    if (fromStage.id === toStage.id) {
      return {
        dealId,
        previousStage: { id: fromStage.id, name: fromStage.name },
        newStage: { id: toStage.id, name: toStage.name },
        transitionedAt: deal.stageEnteredAt,
        reason: options.reason ?? null,
        isAuto: options.isAuto ?? false,
      }
    }

    // Enforce transition rules when defined.
    const rules = getTransitionRules(deal.pipeline.name)
    if (rules) {
      const allowedFromHere = rules[fromStage.name] ?? []
      if (!allowedFromHere.includes(toStage.name)) {
        throw new BadRequestError(
          `Transition not allowed: ${deal.pipeline.name} pipeline does not permit ${fromStage.name} → ${toStage.name}`
        )
      }
    }

    const duration = Math.floor((Date.now() - deal.stageEnteredAt.getTime()) / 1000)
    const now = new Date()

    const updated = await prisma.$transaction(async (tx) => {
      await tx.dealStageHistory.create({
        data: {
          dealId,
          fromStageId: fromStage.id,
          toStageId: toStage.id,
          movedBy: options.transitionedBy,
          duration,
        },
      })

      return tx.deal.update({
        where: { id: dealId },
        data: {
          stageId: toStage.id,
          stageEnteredAt: now,
          isWon: toStage.isWon ? true : deal.isWon,
          isLost: toStage.isLost ? true : deal.isLost,
          actualCloseDate:
            (toStage.isWon || toStage.isLost) && !deal.actualCloseDate ? now : deal.actualCloseDate,
        },
      })
    })

    logger.info(
      {
        dealId,
        tenantId,
        fromStage: fromStage.name,
        toStage: toStage.name,
        transitionedBy: options.transitionedBy,
        isAuto: options.isAuto ?? false,
        reason: options.reason ?? null,
      },
      'Deal stage transitioned'
    )

    return {
      dealId: updated.id,
      previousStage: { id: fromStage.id, name: fromStage.name },
      newStage: { id: toStage.id, name: toStage.name },
      transitionedAt: now,
      reason: options.reason ?? null,
      isAuto: options.isAuto ?? false,
    }
  }

  /**
   * NSA unified pipeline: advance an existing Job to Confirmed when its quote is
   * converted to an invoice. Links the invoice back to the Job, derives staffing
   * requirements (if none exist yet, so the Confirmed → Staffed auto-advance can
   * fire later), and transitions Quoted → Confirmed.
   *
   * Idempotent and defensive: only acts on Security Operations deals, and only
   * advances when the deal is currently at Quoted. If the operator already moved
   * it past Confirmed we leave the stage alone. Safe to call best-effort — the
   * caller should not let a failure here block the invoice conversion.
   */
  async confirmFromInvoice(
    tenantId: string,
    dealId: string,
    invoiceId: string,
    actorUserId: string,
    lineItems: Array<{ description: string; quantity: Prisma.Decimal | number }>
  ): Promise<void> {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
      include: { pipeline: { include: { stages: true } } },
    })
    if (!deal) return
    if (deal.pipeline.name !== SECURITY_PIPELINE_NAME) return

    const currentStage = deal.pipeline.stages.find((s) => s.id === deal.stageId)
    const confirmedStage = deal.pipeline.stages.find((s) => s.name === 'Confirmed')
    if (!confirmedStage) return

    // Link the invoice back to the Job (R.12 commercial chain).
    if (deal.sourceInvoiceId !== invoiceId) {
      await prisma.deal.update({ where: { id: dealId }, data: { sourceInvoiceId: invoiceId } })
    }

    // Derive staffing requirements once so the operator can staff the job.
    const existingReqs = await prisma.dealStaffingRequirement.count({ where: { tenantId, dealId } })
    if (existingReqs === 0) {
      const staffing = deriveStaffingRequirements(lineItems)
      await prisma.dealStaffingRequirement.createMany({
        data: staffing.map((s) => ({
          tenantId,
          dealId,
          role: s.role,
          requiredCount: s.requiredCount,
          createdBy: actorUserId,
        })),
      })
    }

    // Advance Quoted → Confirmed. Only when currently at Quoted.
    if (currentStage?.name === 'Quoted') {
      await this.transitionStage(tenantId, dealId, confirmedStage.id, {
        transitionedBy: actorUserId,
        reason: 'Quote converted to invoice',
        isAuto: true,
      })
    }
  }

  /**
   * Inspect a deal and auto-advance its stage if the configured rule fires.
   * Security Operations pipeline:
   *   - Confirmed + all required slots filled → Staffed
   *   - Staffed + earliest assignment startAt <= now → In Progress
   *
   * Safe to call after any assignment lifecycle event. Returns the new stage
   * name when a transition occurred; null otherwise. Catches its own errors so
   * the caller's primary operation isn't disrupted by auto-advance issues.
   */
  async checkAutoAdvance(tenantId: string, dealId: string, actorUserId: string): Promise<string | null> {
    try {
      const deal = await prisma.deal.findFirst({
        where: { id: dealId, tenantId, deletedAt: null },
        include: { pipeline: { include: { stages: true } } },
      })
      if (!deal) return null
      if (deal.pipeline.name !== SECURITY_PIPELINE_NAME) return null

      const currentStage = deal.pipeline.stages.find((s) => s.id === deal.stageId)
      if (!currentStage) return null

      if (currentStage.name === 'Confirmed') {
        const status = await this.countFilledSlots(tenantId, dealId)
        if (status.isFullyStaffed && status.required > 0) {
          const staffedStage = deal.pipeline.stages.find((s) => s.name === 'Staffed')
          if (!staffedStage) return null
          await this.transitionStage(tenantId, dealId, staffedStage.id, {
            transitionedBy: actorUserId,
            reason: 'All staffing requirements met',
            isAuto: true,
          })
          return 'Staffed'
        }
      }

      if (currentStage.name === 'Staffed') {
        // Use earliest assignment startAt as the job's start date.
        const earliest = await prisma.contractorAssignment.findFirst({
          where: {
            tenantId,
            dealId,
            status: { in: ['assigned', 'confirmed', 'on_site'] },
          },
          orderBy: { startAt: 'asc' },
          select: { startAt: true },
        })
        if (earliest && earliest.startAt.getTime() <= Date.now()) {
          const inProgressStage = deal.pipeline.stages.find((s) => s.name === 'In Progress')
          if (!inProgressStage) return null
          await this.transitionStage(tenantId, dealId, inProgressStage.id, {
            transitionedBy: actorUserId,
            reason: 'Job start date reached',
            isAuto: true,
          })
          return 'In Progress'
        }
      }

      return null
    } catch (err) {
      logger.error({ err, tenantId, dealId }, 'checkAutoAdvance failed — leaving deal in current stage')
      return null
    }
  }

  /**
   * Compute the staffing fill ratio for a deal. Simple count mode: a requirement
   * is filled when the count of active assignments matching its role reaches
   * requiredCount. Slot-detail mode (slotDetails non-null): filled when a
   * matching assignment exists for each declared slotIndex.
   *
   * Active = ContractorAssignmentStatus in (assigned, confirmed, on_site).
   * Cancelled and completed assignments don't count.
   */
  async countFilledSlots(tenantId: string, dealId: string): Promise<StaffingStatus> {
    const [requirements, assignments] = await Promise.all([
      prisma.dealStaffingRequirement.findMany({
        where: { tenantId, dealId },
      }),
      prisma.contractorAssignment.findMany({
        where: {
          tenantId,
          dealId,
          status: { in: ['assigned', 'confirmed', 'on_site'] },
        },
        select: { id: true, role: true, slotIndex: true },
      }),
    ])

    const byRole: Record<string, StaffingByRole> = {}
    let totalRequired = 0
    let totalFilled = 0

    for (const req of requirements) {
      const matchingAssignments = assignments.filter((a) => a.role === req.role)
      let filled = 0

      if (req.slotDetails && Array.isArray(req.slotDetails)) {
        // Slot-detail mode: each declared slotIndex must have a matching assignment.
        const filledSlotIndices = new Set(
          matchingAssignments
            .filter((a) => a.slotIndex !== null && a.slotIndex !== undefined)
            .map((a) => a.slotIndex)
        )
        const declaredCount = req.slotDetails.length
        for (let i = 0; i < declaredCount; i++) {
          if (filledSlotIndices.has(i)) filled += 1
        }
      } else {
        // Simple count mode: clamp to required so over-staffing doesn't false-positive.
        filled = Math.min(matchingAssignments.length, req.requiredCount)
      }

      byRole[req.role] = {
        required: (byRole[req.role]?.required ?? 0) + req.requiredCount,
        filled: (byRole[req.role]?.filled ?? 0) + filled,
      }
      totalRequired += req.requiredCount
      totalFilled += filled
    }

    return {
      required: totalRequired,
      filled: totalFilled,
      byRole,
      isFullyStaffed: totalRequired > 0 && totalFilled >= totalRequired,
    }
  }
}

export const dealStageService = new DealStageService()
