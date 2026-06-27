// staffing.service.ts — CRUD for DealStaffingRequirement.
//
// Phase 8.1. Owned by deal-stage module because staffing is the input that
// drives auto-advance via dealStageService.checkAutoAdvance().

import { z } from 'zod'
import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { contractorRoleSchema } from '../security-assignments/security-assignments.schema.js'

export const slotDetailSchema = z.object({
  slotIndex: z.number().int().min(0),
  startAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid ISO datetime' }),
  endAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid ISO datetime' }),
  notes: z.string().max(500).optional(),
})
export type SlotDetail = z.infer<typeof slotDetailSchema>

export const createStaffingRequirementSchema = z.object({
  role: contractorRoleSchema,
  requiredCount: z.number().int().min(1).max(100),
  notes: z.string().max(2000).optional().nullable(),
  slotDetails: z.array(slotDetailSchema).optional(),
})
export type CreateStaffingRequirementInput = z.infer<typeof createStaffingRequirementSchema>

export const updateStaffingRequirementSchema = z.object({
  role: contractorRoleSchema.optional(),
  requiredCount: z.number().int().min(1).max(100).optional(),
  notes: z.string().max(2000).optional().nullable(),
  slotDetails: z.array(slotDetailSchema).optional().nullable(),
})
export type UpdateStaffingRequirementInput = z.infer<typeof updateStaffingRequirementSchema>

export interface StaffingRequirementResponse {
  id: string
  tenantId: string
  dealId: string
  role: string
  requiredCount: number
  notes: string | null
  slotDetails: SlotDetail[] | null
  createdAt: string
  updatedAt: string
}

function toResponse(row: {
  id: string
  tenantId: string
  dealId: string
  role: string
  requiredCount: number
  notes: string | null
  slotDetails: unknown
  createdAt: Date
  updatedAt: Date
}): StaffingRequirementResponse {
  return {
    id: row.id,
    tenantId: row.tenantId,
    dealId: row.dealId,
    role: row.role,
    requiredCount: row.requiredCount,
    notes: row.notes,
    slotDetails: Array.isArray(row.slotDetails) ? (row.slotDetails as SlotDetail[]) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export class StaffingService {
  async create(
    tenantId: string,
    dealId: string,
    userId: string,
    data: CreateStaffingRequirementInput
  ): Promise<StaffingRequirementResponse> {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
      select: { id: true },
    })
    if (!deal) throw new NotFoundError('Deal', dealId)

    if (data.slotDetails && data.slotDetails.length !== data.requiredCount) {
      throw new BadRequestError(
        `slotDetails length (${data.slotDetails.length}) must equal requiredCount (${data.requiredCount})`
      )
    }

    const row = await prisma.dealStaffingRequirement.create({
      data: {
        tenantId,
        dealId,
        role: data.role,
        requiredCount: data.requiredCount,
        notes: data.notes ?? null,
        slotDetails: data.slotDetails ?? undefined,
        createdBy: userId,
      },
    })
    return toResponse(row)
  }

  async listForDeal(tenantId: string, dealId: string): Promise<StaffingRequirementResponse[]> {
    const rows = await prisma.dealStaffingRequirement.findMany({
      where: { tenantId, dealId },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map(toResponse)
  }

  async update(
    tenantId: string,
    id: string,
    data: UpdateStaffingRequirementInput
  ): Promise<StaffingRequirementResponse> {
    const existing = await prisma.dealStaffingRequirement.findFirst({
      where: { id, tenantId },
    })
    if (!existing) throw new NotFoundError('StaffingRequirement', id)

    const nextRequiredCount = data.requiredCount ?? existing.requiredCount
    const nextSlotDetails = data.slotDetails ?? existing.slotDetails
    if (
      nextSlotDetails &&
      Array.isArray(nextSlotDetails) &&
      nextSlotDetails.length !== nextRequiredCount
    ) {
      throw new BadRequestError(
        `slotDetails length (${nextSlotDetails.length}) must equal requiredCount (${nextRequiredCount})`
      )
    }

    const row = await prisma.dealStaffingRequirement.update({
      where: { id },
      data: {
        role: data.role,
        requiredCount: data.requiredCount,
        notes: data.notes === null ? null : data.notes,
        slotDetails: data.slotDetails === null ? undefined : data.slotDetails,
      },
    })
    return toResponse(row)
  }

  async delete(tenantId: string, id: string): Promise<void> {
    const existing = await prisma.dealStaffingRequirement.findFirst({
      where: { id, tenantId },
      select: { id: true },
    })
    if (!existing) throw new NotFoundError('StaffingRequirement', id)
    await prisma.dealStaffingRequirement.delete({ where: { id } })
  }
}

export const staffingService = new StaffingService()
