// Phase 8.3 — atomic job creation orchestrator.
//
// Single transaction that creates:
//   1. Contact (new) OR validates existing client contact
//   2. Deal (in Security Operations pipeline)
//   3. DealContact (primary)
//   4. DealStaffingRequirement[] (one per personnel row)
//   5. ContractorAssignment[] (one per filled slot)
//
// Initial stage is decided by slot-fill ratio:
//   - All slots filled → Confirmed (then checkAutoAdvance fires post-commit)
//   - Any unfilled → Inquiry
//
// Concurrency: conflict detection for each contractor is re-queried INSIDE
// the same transaction so two simultaneous job-create requests for the same
// contractor + window can't both succeed without an override.

import type { FastifyRequest } from 'fastify'
import { differenceInHours } from 'date-fns'
import { prisma } from '../../config/index.js'
import { BadRequestError, NotFoundError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { dealStageService } from '../deal-stage/deal-stage.service.js'
import { priceForRequest, type RateCardLineItem } from '../security-quoting/rate-card.service.js'
import { RATE_CARD } from '../security-quoting/rate-card.config.js'
import type { ContractorRoleValue } from '../security-assignments/security-assignments.schema.js'
import type { CreateJobInput, CreateJobResponse } from './security-jobs.schema.js'

const SECURITY_PIPELINE_NAME = 'Security Operations'
const INQUIRY_STAGE_NAME = 'Inquiry'
const QUOTED_STAGE_NAME = 'Quoted'
const CONFIRMED_STAGE_NAME = 'Confirmed'

function deriveHours(startAt: Date, endAt: Date): number {
  // ceil so a 7h30m shift bills at 8h. Matches the operator mental model.
  return Math.max(1, Math.ceil(differenceInHours(endAt, startAt, { roundingMethod: 'ceil' })))
}

/**
 * Sum priceForRequest across every personnel row. Each role's pricing is
 * independent — only the date window is shared, which means surcharge notes
 * (Sunday, public holiday) may duplicate; dedupe before returning.
 */
function computePricing(input: CreateJobInput): {
  subtotal: number
  vatAmount: number
  total: number
  lineItems: RateCardLineItem[]
  notes: string[]
} {
  const startAt = new Date(input.startAt)
  const endAt = new Date(input.endAt)
  const baseHours = deriveHours(startAt, endAt)

  const allLineItems: RateCardLineItem[] = []
  const noteSet = new Set<string>()
  let subtotal = 0
  let vatAmount = 0

  input.personnel.forEach((req, idx) => {
    const hoursOverride = input.hoursOverride?.[idx]
    const hours = hoursOverride && hoursOverride > 0 ? hoursOverride : baseHours

    const result = priceForRequest({
      roleType: req.role,
      personnelCount: req.count,
      hours,
      startDate: startAt,
      endDate: endAt,
    })

    // Renumber sortOrder per-line so the combined list reads cleanly.
    for (const li of result.lineItems) {
      allLineItems.push({ ...li, sortOrder: allLineItems.length })
    }
    for (const n of result.notes) noteSet.add(n)
    subtotal += result.subtotal
    vatAmount += result.vatAmount
  })

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    vatAmount: Math.round(vatAmount * 100) / 100,
    total: Math.round((subtotal + vatAmount) * 100) / 100,
    lineItems: allLineItems,
    notes: Array.from(noteSet),
  }
}

function splitName(full: string | null | undefined): { firstName: string; lastName: string } {
  const trimmed = (full ?? '').trim()
  if (!trimmed) return { firstName: 'Unknown', lastName: '' }
  const parts = trimmed.split(/\s+/)
  const firstName = parts[0]
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : ''
  return { firstName, lastName }
}

export class SecurityJobsService {
  /**
   * Create a job end-to-end. One transaction, all-or-nothing.
   *
   * Throws:
   *   - 400 BadRequestError on validation failures (unknown client, conflict
   *     without overrideReason, missing stages, no Security pipeline).
   *   - 404 NotFoundError when a referenced contractor doesn't exist for
   *     this tenant.
   */
  async create(request: FastifyRequest, input: CreateJobInput): Promise<CreateJobResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const startAt = new Date(input.startAt)
    const endAt = new Date(input.endAt)

    // Resolve the Security Operations pipeline + required stages up-front so a
    // misconfigured tenant fails fast (before any contact/deal writes).
    const pipeline = await prisma.pipeline.findFirst({
      where: { tenantId, name: SECURITY_PIPELINE_NAME, deletedAt: null },
      include: { stages: true },
    })
    if (!pipeline) {
      throw new BadRequestError(
        `Cannot create job: ${SECURITY_PIPELINE_NAME} pipeline not found for this tenant`
      )
    }
    const stages = Object.fromEntries(pipeline.stages.map((s) => [s.name, s]))
    const inquiryStage = stages[INQUIRY_STAGE_NAME]
    const quotedStage = stages[QUOTED_STAGE_NAME]
    const confirmedStage = stages[CONFIRMED_STAGE_NAME]
    if (!inquiryStage) {
      throw new BadRequestError(`Cannot create job: ${INQUIRY_STAGE_NAME} stage missing from pipeline`)
    }
    if (!quotedStage || !confirmedStage) {
      // Quoted + Confirmed are required because all-slots-filled jobs need to
      // walk Inquiry → Quoted → Confirmed via the rule engine.
      throw new BadRequestError(
        `Cannot create job: ${QUOTED_STAGE_NAME} or ${CONFIRMED_STAGE_NAME} stage missing from pipeline`
      )
    }

    // Pricing preview — computed up-front so we can record Deal.value on the
    // single deal insert below.
    const pricing = computePricing(input)
    const dealValue =
      input.estimatedValue !== undefined && input.estimatedValue !== null
        ? input.estimatedValue
        : pricing.subtotal

    // Determine slot-fill state to drive initial stage placement.
    const slotsRequired = input.personnel.reduce((sum, p) => sum + p.count, 0)
    const slotsFilled = input.assignments.length
    const allFilled = slotsRequired > 0 && slotsFilled === slotsRequired

    // ---- Transaction --------------------------------------------------
    const result = await prisma.$transaction(async (tx) => {
      // 1. Resolve client contact.
      let clientContactId: string
      if (input.clientContactId) {
        const existing = await tx.contact.findFirst({
          where: { id: input.clientContactId, tenantId, deletedAt: null },
          select: { id: true, contactType: true },
        })
        if (!existing) throw new NotFoundError('Client contact', input.clientContactId)
        // Don't reject if contactType !== 'client' — operators sometimes file
        // a client under a different contactType. Just use what they picked.
        clientContactId = existing.id
      } else if (input.inlineClient) {
        const ic = input.inlineClient
        // splitName is only used when lastName isn't provided — operators
        // often type "Sarah Mokoena" in one field.
        const { firstName: splitFirst, lastName: splitLast } =
          ic.lastName ? { firstName: ic.firstName, lastName: ic.lastName } : splitName(ic.firstName)
        const created = await tx.contact.create({
          data: {
            tenantId,
            firstName: splitFirst,
            lastName: splitLast,
            email: ic.email ?? null,
            phone: ic.phone ?? null,
            contactType: 'client',
            lifecycleStage: 'lead',
            ownerId: userId,
            createdBy: userId,
          },
        })
        clientContactId = created.id
      } else {
        // Schema refine catches this, but be defensive.
        throw new BadRequestError('Either clientContactId or inlineClient must be supplied')
      }

      // 2. Insert Deal at the initial stage. We create directly at the target
      //    rather than walking Inquiry → Quoted → Confirmed via transitionStage,
      //    so the audit history (DealStageHistory) reflects only real moves
      //    after creation, not creation itself. Matches the convention used by
      //    deal.service.ts:create.
      const initialStageId = allFilled ? confirmedStage.id : inquiryStage.id
      const deal = await tx.deal.create({
        data: {
          tenantId,
          name: input.title,
          contactId: clientContactId,
          pipelineId: pipeline.id,
          stageId: initialStageId,
          ownerId: userId,
          createdBy: userId,
          value: dealValue,
          currency: RATE_CARD.currency,
          description: input.notes ?? null,
          customFields: { siteLocation: input.siteLocation } as object,
        },
      })

      // 3. Primary contact linkage (matches the precedent set by
      //    quote-request.service.ts:approve).
      await tx.dealContact.create({
        data: { dealId: deal.id, contactId: clientContactId, role: 'primary', isPrimary: true },
      })

      // 4. DealStaffingRequirement[] — one per personnel row.
      const reqRows = await Promise.all(
        input.personnel.map((p) =>
          tx.dealStaffingRequirement.create({
            data: {
              tenantId,
              dealId: deal.id,
              role: p.role,
              requiredCount: p.count,
              createdBy: userId,
            },
            select: { id: true },
          })
        )
      )

      // 5. ContractorAssignment[] — with per-contractor conflict detection
      //    inside the transaction.
      const assignmentRows: { id: string }[] = []
      for (const a of input.assignments) {
        // Resolve ContractorProfile.id → Contact.id (the DB FK).
        const profile = await tx.contractorProfile.findFirst({
          where: { id: a.contractorId, tenantId, deletedAt: null },
          select: {
            id: true,
            contactId: true,
            contact: { select: { firstName: true, lastName: true, deletedAt: true } },
          },
        })
        if (!profile || profile.contact.deletedAt) {
          throw new NotFoundError('Contractor', a.contractorId)
        }

        const conflicts = await tx.contractorAssignment.findMany({
          where: {
            tenantId,
            contractorId: profile.contactId,
            status: { notIn: ['cancelled', 'completed'] },
            AND: [{ startAt: { lt: endAt } }, { endAt: { gt: startAt } }],
          },
          select: { id: true, dealId: true, startAt: true, endAt: true },
        })

        if (conflicts.length > 0 && !a.overrideReason) {
          throw new BadRequestError(
            `Contractor ${profile.contact.firstName} ${profile.contact.lastName} has ${conflicts.length} overlapping assignment(s). Supply overrideReason to acknowledge and proceed.`,
            {
              conflicts: conflicts.map((c) => ({
                assignmentId: c.id,
                dealId: c.dealId,
                startAt: c.startAt.toISOString(),
                endAt: c.endAt.toISOString(),
              })),
              contractorProfileId: profile.id,
              slotIndex: a.slotIndex,
              role: a.role,
            }
          )
        }

        const isOverride = conflicts.length > 0
        const created = await tx.contractorAssignment.create({
          data: {
            tenantId,
            dealId: deal.id,
            contractorId: profile.contactId,
            role: a.role,
            startAt,
            endAt,
            status: 'assigned',
            isOverride,
            overrideReason: isOverride ? (a.overrideReason ?? null) : null,
            slotIndex: a.slotIndex,
            createdBy: userId,
          },
          select: { id: true },
        })
        assignmentRows.push(created)
      }

      return {
        dealId: deal.id,
        initialStageId,
        staffingRequirementIds: reqRows.map((r) => r.id),
        assignmentIds: assignmentRows.map((r) => r.id),
      }
    }) // ---- end transaction -----------------------------------------

    logger.info(
      {
        dealId: result.dealId,
        tenantId,
        slotsRequired,
        slotsFilled,
        allFilled,
        initialStage: allFilled ? CONFIRMED_STAGE_NAME : INQUIRY_STAGE_NAME,
      },
      'Job created'
    )

    // Post-commit: if we landed at Confirmed, checkAutoAdvance may push to
    // Staffed since all slots have active assignments. Awaiting (not void) so
    // the response stage matches the real final stage.
    let finalStageId = result.initialStageId
    let finalStageName = allFilled ? CONFIRMED_STAGE_NAME : INQUIRY_STAGE_NAME
    if (allFilled) {
      try {
        const advanced = await dealStageService.checkAutoAdvance(tenantId, result.dealId, userId)
        if (advanced) {
          finalStageName = advanced
          const stage = pipeline.stages.find((s) => s.name === advanced)
          if (stage) finalStageId = stage.id
        }
      } catch (err) {
        logger.error({ err, dealId: result.dealId }, 'checkAutoAdvance after job creation failed')
      }
    }

    return {
      dealId: result.dealId,
      stageId: finalStageId,
      stageName: finalStageName,
      staffingRequirementIds: result.staffingRequirementIds,
      assignmentIds: result.assignmentIds,
      slotsRequired,
      slotsFilled,
      pricing: {
        subtotal: pricing.subtotal,
        vatAmount: pricing.vatAmount,
        total: pricing.total,
        currency: RATE_CARD.currency,
        lineItems: pricing.lineItems.map((li) => ({
          description: li.description,
          quantity: li.quantity,
          unitPrice: li.unitPrice,
          taxRate: li.taxRate,
        })),
        notes: pricing.notes,
      },
    }
  }
}

// Re-export role values so the routes layer can drive HTTP without a deeper
// dependency on the schema module.
export type { ContractorRoleValue }

export const securityJobsService = new SecurityJobsService()
