import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { dealStageService } from '../deal-stage/deal-stage.service.js'
import {
  ASSIGNMENT_TRANSITIONS,
  type AssignmentResponse,
  type AssignmentStatusValue,
  type AvailabilityQuery,
  type CalendarQuery,
  type CalendarSummary,
  type CreateAssignmentInput,
  type UpdateAssignmentInput,
} from './security-assignments.schema.js'

// Public IDs use ContractorProfile.id (matches /security/contractors).
// The DB-level FK uses Contact.id. This helper translates.
async function resolveContractor(
  tenantId: string,
  contractorProfileId: string
): Promise<{ contactId: string; profileId: string; firstName: string; lastName: string }> {
  const profile = await prisma.contractorProfile.findFirst({
    where: { id: contractorProfileId, tenantId, deletedAt: null },
    select: {
      id: true,
      contactId: true,
      contact: { select: { firstName: true, lastName: true, deletedAt: true } },
    },
  })
  if (!profile || profile.contact.deletedAt) {
    throw new NotFoundError('Contractor', contractorProfileId)
  }
  return {
    contactId: profile.contactId,
    profileId: profile.id,
    firstName: profile.contact.firstName,
    lastName: profile.contact.lastName,
  }
}

type AssignmentRow = Prisma.ContractorAssignmentGetPayload<{
  include: {
    contractor: {
      select: {
        id: true
        firstName: true
        lastName: true
        contractorProfile: { select: { id: true; psiraGrade: true; active: true } }
      }
    }
    deal: {
      select: {
        id: true
        name: true
        stageId: true
        branchId: true
        stage: { select: { name: true; color: true } }
        branch: { select: { name: true } }
      }
    }
    firearmAllocation: {
      select: {
        id: true
        returnedAt: true
        isOverride: true
        firearm: { select: { id: true; make: true; model: true; serialNumber: true } }
      }
    }
  }
}>

function toResponse(row: AssignmentRow): AssignmentResponse {
  const alloc = row.firearmAllocation && row.firearmAllocation.returnedAt === null ? row.firearmAllocation : null
  const profile = row.contractor.contractorProfile
  return {
    id: row.id,
    tenantId: row.tenantId,
    dealId: row.dealId,
    // Return ContractorProfile.id externally — the DB has Contact.id on the
    // FK but every API surface speaks ContractorProfile.id.
    contractorId: profile?.id ?? row.contractorId,
    role: row.role,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    status: row.status,
    notes: row.notes,
    isOverride: row.isOverride,
    overrideReason: row.overrideReason,
    slotIndex: row.slotIndex,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    contractor: profile
      ? {
          id: profile.id,
          contactId: row.contractor.id,
          firstName: row.contractor.firstName,
          lastName: row.contractor.lastName,
          psiraGrade: profile.psiraGrade,
          active: profile.active,
        }
      : null,
    deal: row.deal
      ? {
          id: row.deal.id,
          name: row.deal.name,
          stageId: row.deal.stageId,
          stageName: row.deal.stage.name,
          stageColor: row.deal.stage.color ?? null,
          branchId: row.deal.branchId,
          branchName: row.deal.branch?.name ?? null,
        }
      : null,
    firearm: alloc
      ? {
          allocationId: alloc.id,
          firearmId: alloc.firearm.id,
          make: alloc.firearm.make,
          model: alloc.firearm.model,
          serialNumber: alloc.firearm.serialNumber,
          isOverride: alloc.isOverride,
        }
      : null,
  }
}

const assignmentInclude = {
  contractor: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      contractorProfile: { select: { id: true, psiraGrade: true, active: true } },
    },
  },
  deal: {
    select: {
      id: true,
      name: true,
      stageId: true,
      branchId: true,
      stage: { select: { name: true, color: true } },
      branch: { select: { name: true } },
    },
  },
  firearmAllocation: {
    select: {
      id: true,
      returnedAt: true,
      isOverride: true,
      firearm: { select: { id: true, make: true, model: true, serialNumber: true } },
    },
  },
} as const

async function loadDealInTenant(tenantId: string, dealId: string) {
  const deal = await prisma.deal.findFirst({
    where: { id: dealId, tenantId, deletedAt: null },
    select: { id: true },
  })
  if (!deal) throw new NotFoundError('Deal', dealId)
}

// Overlap query — uses the (tenant_id, contractor_id, start_at, end_at)
// composite index added in 20260518141316_add_security_module.
async function findOverlapping(params: {
  tenantId: string
  contactId: string // FK is Contact.id
  startAt: Date
  endAt: Date
  excludeAssignmentId?: string
}): Promise<AssignmentResponse[]> {
  const rows = await prisma.contractorAssignment.findMany({
    where: {
      tenantId: params.tenantId,
      contractorId: params.contactId,
      status: { notIn: ['cancelled', 'completed'] },
      AND: [{ startAt: { lt: params.endAt } }, { endAt: { gt: params.startAt } }],
      ...(params.excludeAssignmentId ? { id: { not: params.excludeAssignmentId } } : {}),
    },
    include: assignmentInclude,
    orderBy: { startAt: 'asc' },
  })
  return rows.map(toResponse)
}

export class SecurityAssignmentsService {
  /** List all assignments for a deal (tenant-scoped). */
  async listByDeal(request: FastifyRequest, dealId: string): Promise<AssignmentResponse[]> {
    const tenantId = request.tenant!.id
    await loadDealInTenant(tenantId, dealId)
    const rows = await prisma.contractorAssignment.findMany({
      where: { tenantId, dealId },
      include: assignmentInclude,
      orderBy: [{ startAt: 'asc' }, { createdAt: 'asc' }],
    })
    return rows.map(toResponse)
  }

  /**
   * Per-role staffing progress for a deal (e.g. "2 of 6 armed guards") plus
   * whether it can advance to Staffed. Drives the staffing panel on the job.
   */
  async getStaffingStatus(request: FastifyRequest, dealId: string) {
    const tenantId = request.tenant!.id
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
      include: { pipeline: { include: { stages: true } } },
    })
    if (!deal) throw new NotFoundError('Deal', dealId)

    const status = await dealStageService.countFilledSlots(tenantId, dealId)
    const currentStage = deal.pipeline.stages.find((s) => s.id === deal.stageId)
    const staffedStage = deal.pipeline.stages.find((s) => s.name === 'Staffed')
    const stageName = currentStage?.name ?? null

    return {
      dealId,
      stageName,
      required: status.required,
      filled: status.filled,
      isFullyStaffed: status.isFullyStaffed,
      byRole: status.byRole,
      staffedStageId: staffedStage?.id ?? null,
      // The manual "Move to Staffed" button is offered only when the job is at
      // Confirmed and every role requirement is met.
      canAdvanceToStaffed: stageName === 'Confirmed' && status.isFullyStaffed,
    }
  }

  /** Create an assignment. Phase 8.1: rejects on conflict unless an
   * overrideReason is supplied; persists is_override flag accordingly.
   * Triggers checkAutoAdvance after commit so the deal can move
   * Confirmed → Staffed when all slots are filled. */
  async createForDeal(
    request: FastifyRequest,
    dealId: string,
    data: CreateAssignmentInput
  ): Promise<{ assignment: AssignmentResponse; conflicts: AssignmentResponse[] }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    await loadDealInTenant(tenantId, dealId)
    const contractor = await resolveContractor(tenantId, data.contractorId)

    const startAt = new Date(data.startAt)
    const endAt = new Date(data.endAt)

    const conflicts = await findOverlapping({
      tenantId,
      contactId: contractor.contactId,
      startAt,
      endAt,
    })

    // Override enforcement: if conflicts exist and no reason supplied, reject
    // with 400 and surface the conflicts in the error payload so the operator
    // can present a confirm-and-override prompt client-side.
    if (conflicts.length > 0 && !data.overrideReason) {
      throw new BadRequestError(
        `Contractor has ${conflicts.length} overlapping assignment(s) in this window. Supply overrideReason to acknowledge and proceed.`,
        { conflicts }
      )
    }

    const isOverride = conflicts.length > 0
    const row = await prisma.contractorAssignment.create({
      data: {
        tenantId,
        dealId,
        contractorId: contractor.contactId,
        role: data.role,
        startAt,
        endAt,
        status: 'assigned',
        notes: data.notes ?? null,
        isOverride,
        overrideReason: isOverride ? (data.overrideReason ?? null) : null,
        slotIndex: data.slotIndex ?? null,
        createdBy: userId,
      },
      include: assignmentInclude,
    })

    // Fire auto-advance — non-blocking on error (logged in the service).
    void dealStageService.checkAutoAdvance(tenantId, dealId, userId)

    return { assignment: toResponse(row), conflicts }
  }

  /** Fetch a single assignment by id (tenant-scoped). */
  async getById(request: FastifyRequest, id: string): Promise<AssignmentResponse> {
    const tenantId = request.tenant!.id
    const row = await prisma.contractorAssignment.findFirst({
      where: { id, tenantId },
      include: assignmentInclude,
    })
    if (!row) throw new NotFoundError('Assignment', id)
    return toResponse(row)
  }

  /** Update — runs status-transition + conflict checks. */
  async update(
    request: FastifyRequest,
    id: string,
    data: UpdateAssignmentInput
  ): Promise<{ assignment: AssignmentResponse; conflicts: AssignmentResponse[] }> {
    const tenantId = request.tenant!.id

    const existing = await prisma.contractorAssignment.findFirst({
      where: { id, tenantId },
      include: assignmentInclude,
    })
    if (!existing) throw new NotFoundError('Assignment', id)

    // Status state machine
    if (data.status && data.status !== existing.status) {
      const allowed = ASSIGNMENT_TRANSITIONS[existing.status as AssignmentStatusValue]
      if (!allowed.includes(data.status)) {
        throw new BadRequestError(
          `Invalid status transition: ${existing.status} → ${data.status}. Allowed: ${
            allowed.length === 0 ? '(terminal)' : allowed.join(', ')
          }`
        )
      }
    }

    const startAt = data.startAt ? new Date(data.startAt) : existing.startAt
    const endAt = data.endAt ? new Date(data.endAt) : existing.endAt

    // Re-run conflict detection if dates/status changed in a way that affects overlap.
    // (No need to check if the assignment is being moved to a terminal status.)
    const newStatus = data.status ?? existing.status
    let conflicts: AssignmentResponse[] = []
    const datesChanged = data.startAt !== undefined || data.endAt !== undefined
    const isTerminal = newStatus === 'cancelled' || newStatus === 'completed'
    if (datesChanged && !isTerminal) {
      conflicts = await findOverlapping({
        tenantId,
        contactId: existing.contractorId,
        startAt,
        endAt,
        excludeAssignmentId: id,
      })
    }

    // Override enforcement on update — same rule as create: any conflict
    // introduced by the new window requires an explicit overrideReason.
    if (conflicts.length > 0 && !data.overrideReason) {
      throw new BadRequestError(
        `Update would create ${conflicts.length} overlapping assignment(s). Supply overrideReason to acknowledge and proceed.`,
        { conflicts }
      )
    }

    const updateData: Prisma.ContractorAssignmentUpdateInput = {}
    if (data.role !== undefined) updateData.role = data.role
    if (data.status !== undefined) updateData.status = data.status
    if (data.startAt !== undefined) updateData.startAt = startAt
    if (data.endAt !== undefined) updateData.endAt = endAt
    if (data.notes !== undefined) updateData.notes = data.notes
    if (data.slotIndex !== undefined) updateData.slotIndex = data.slotIndex
    if (conflicts.length > 0) {
      updateData.isOverride = true
      updateData.overrideReason = data.overrideReason ?? null
    }

    const row = await prisma.contractorAssignment.update({
      where: { id },
      data: updateData,
      include: assignmentInclude,
    })

    // Auto-advance: status/date/role changes can affect staffing fulfilment
    // (e.g. cancelling an assignment may demote Staffed → Confirmed, though
    // we only auto-promote not auto-demote; this still handles the case
    // where a previously-cancelled assignment gets resurrected).
    const userId = request.user!.userId
    void dealStageService.checkAutoAdvance(tenantId, row.dealId, userId)

    return { assignment: toResponse(row), conflicts }
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const existing = await prisma.contractorAssignment.findFirst({
      where: { id, tenantId },
      select: { id: true, dealId: true },
    })
    if (!existing) throw new NotFoundError('Assignment', id)

    // Hard delete — assignments are operational data and don't carry the
    // same audit weight as Contact. Status='cancelled' is the soft-decision
    // path; DELETE is for genuine mistakes.
    await prisma.contractorAssignment.delete({ where: { id } })

    // Auto-advance: deletion removes a filled slot, but auto-advance only
    // promotes (never demotes) so this is a no-op in practice. Call anyway
    // for symmetry with create/update, in case the rule set grows.
    void dealStageService.checkAutoAdvance(tenantId, existing.dealId, userId).catch((err) => {
      logger.debug({ err, dealId: existing.dealId }, 'checkAutoAdvance after delete failed (non-fatal)')
    })
  }

  /** Conflict-detection helper exposed to the frontend assign dialog. */
  async getContractorAvailability(
    request: FastifyRequest,
    contractorProfileId: string,
    query: AvailabilityQuery
  ): Promise<{ contractorId: string; from: string; to: string; conflicts: AssignmentResponse[] }> {
    const tenantId = request.tenant!.id
    const contractor = await resolveContractor(tenantId, contractorProfileId)
    const from = new Date(query.from)
    const to = new Date(query.to)
    if (from >= to) throw new BadRequestError('`from` must be before `to`')

    const conflicts = await findOverlapping({
      tenantId,
      contactId: contractor.contactId,
      startAt: from,
      endAt: to,
      excludeAssignmentId: query.excludeAssignmentId,
    })
    return {
      contractorId: contractor.profileId,
      from: from.toISOString(),
      to: to.toISOString(),
      conflicts,
    }
  }

  /** Calendar feed — assignments + their parent deals in a date window. */
  async getCalendar(
    request: FastifyRequest,
    query: CalendarQuery
  ): Promise<{ from: string; to: string; assignments: AssignmentResponse[] }> {
    const tenantId = request.tenant!.id
    const from = new Date(query.from)
    const to = new Date(query.to)
    if (from >= to) throw new BadRequestError('`from` must be before `to`')

    const where = await buildCalendarWhere(tenantId, from, to, {
      branchId: query.branchId,
      stageId: query.stageId,
      contractorProfileId: query.contractorId,
    })

    const rows = await prisma.contractorAssignment.findMany({
      where,
      include: assignmentInclude,
      orderBy: [{ startAt: 'asc' }, { createdAt: 'asc' }],
    })

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      assignments: rows.map(toResponse),
    }
  }

  /**
   * Calendar summary — aggregate stats for the date window. Uses the same
   * filters as getCalendar so the summary strip reflects the filtered view.
   *
   * Note on overlap counting: we count distinct unordered pairs of
   * assignments belonging to the SAME contractor whose time windows
   * overlap (status not in cancelled/completed). Each conflicting pair is
   * counted once, not twice. This is the metric most useful to surface in
   * the operations dashboard — "how many double-bookings exist right now"
   * — not "how many assignments are part of any conflict".
   */
  async getCalendarSummary(
    request: FastifyRequest,
    query: CalendarQuery
  ): Promise<CalendarSummary> {
    const tenantId = request.tenant!.id
    const from = new Date(query.from)
    const to = new Date(query.to)
    if (from >= to) throw new BadRequestError('`from` must be before `to`')

    const where = await buildCalendarWhere(tenantId, from, to, {
      branchId: query.branchId,
      stageId: query.stageId,
      contractorProfileId: query.contractorId,
    })

    // Select just enough to compute aggregates + overlaps without pulling
    // the full include tree. Phase 8.4 added isOverride so we can split the
    // overlap count into deliberate (override) vs unexpected pairs.
    const rows = await prisma.contractorAssignment.findMany({
      where,
      select: {
        id: true,
        contractorId: true,
        dealId: true,
        startAt: true,
        endAt: true,
        status: true,
        isOverride: true,
      },
      orderBy: { startAt: 'asc' },
    })

    const totalAssignments = rows.length
    const contractorIds = new Set(rows.map((r) => r.contractorId))
    const dealIds = new Set(rows.map((r) => r.dealId))

    // Group active assignments by contractor for overlap detection.
    const byContractor = new Map<string, typeof rows>()
    for (const r of rows) {
      if (r.status === 'cancelled' || r.status === 'completed') continue
      const arr = byContractor.get(r.contractorId) ?? []
      arr.push(r)
      byContractor.set(r.contractorId, arr)
    }

    // Count overrides among the active rows. Overrides are an
    // assignment-level flag, not a pair-level one — operators want a
    // straight count of "deliberate calls we made".
    let overrideCount = 0
    for (const list of byContractor.values()) {
      for (const r of list) {
        if (r.isOverride) overrideCount += 1
      }
    }

    // Count "unexpected" overlap pairs — pairs where NEITHER side is
    // marked as an override. After Phase 8.3 these shouldn't exist for
    // freshly-created assignments, so any non-zero count is legacy data
    // or a bug worth investigating.
    let unexpectedOverlapCount = 0
    for (const list of byContractor.values()) {
      list.sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          if (list[j].startAt >= list[i].endAt) break
          if (!list[i].isOverride && !list[j].isOverride) {
            unexpectedOverlapCount += 1
          }
        }
      }
    }

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      totalAssignments,
      totalContractorsDeployed: contractorIds.size,
      totalJobs: dealIds.size,
      overrideCount,
      unexpectedOverlapCount,
    }
  }
}

/**
 * Shared where-clause builder for /calendar and /calendar/summary. Handles
 * tenant scope, time-window overlap, and the three optional filters.
 *
 * contractorProfileId translates to the underlying Contact.id (which is
 * what ContractorAssignment.contractorId FKs).
 */
async function buildCalendarWhere(
  tenantId: string,
  from: Date,
  to: Date,
  filters: {
    branchId?: string
    stageId?: string
    /** ContractorProfile.id — translated to Contact.id for the where clause. */
    contractorProfileId?: string
  }
): Promise<Prisma.ContractorAssignmentWhereInput> {
  const where: Prisma.ContractorAssignmentWhereInput = {
    tenantId,
    AND: [{ startAt: { lt: to } }, { endAt: { gt: from } }],
  }

  if (filters.contractorProfileId) {
    const profile = await prisma.contractorProfile.findFirst({
      where: { id: filters.contractorProfileId, tenantId, deletedAt: null },
      select: { contactId: true },
    })
    if (!profile) throw new NotFoundError('Contractor', filters.contractorProfileId)
    where.contractorId = profile.contactId
  }

  const dealFilter: Prisma.DealWhereInput = {}
  if (filters.branchId) dealFilter.branchId = filters.branchId
  if (filters.stageId) dealFilter.stageId = filters.stageId
  if (Object.keys(dealFilter).length > 0) {
    where.deal = { is: dealFilter }
  }

  return where
}

