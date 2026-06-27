import { z } from 'zod'
import type { PaginationMeta } from '../../utils/pagination.js'

// Firearm lifecycle status. Mirrors the Prisma FirearmStatus enum.
export const FIREARM_STATUSES = ['in_stock', 'allocated', 'in_service', 'decommissioned'] as const
export type FirearmStatus = (typeof FIREARM_STATUSES)[number]

// ============================================
// Input schemas
// ============================================

export const createFirearmSchema = z.object({
  make: z.string().min(1).max(120),
  model: z.string().min(1).max(120),
  serialNumber: z.string().min(1).max(120),
  calibre: z.string().min(1).max(60),
  licenceNumber: z.string().min(1).max(120),
  licenceHolder: z.string().min(1).max(200),
  licenceExpiryAt: z.string().datetime({ offset: true }).or(z.string().date()),
  status: z.enum(FIREARM_STATUSES).optional(),
  storageLocation: z.string().min(1).max(200),
  notes: z.string().max(2000).optional().nullable(),
})

export const updateFirearmSchema = createFirearmSchema.partial()

export const listFirearmsQuerySchema = z.object({
  status: z.enum(FIREARM_STATUSES).optional(),
  search: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})

export const createServiceEventSchema = z.object({
  description: z.string().min(1).max(2000),
})

export const allocateFirearmSchema = z.object({
  firearmId: z.string().uuid(),
  isOverride: z.boolean().optional(),
  overrideReason: z.string().max(2000).optional(),
})

export type AllocateFirearmInput = z.infer<typeof allocateFirearmSchema>

export type CreateFirearmInput = z.infer<typeof createFirearmSchema>
export type UpdateFirearmInput = z.infer<typeof updateFirearmSchema>
export type ListFirearmsQuery = z.infer<typeof listFirearmsQuerySchema>
export type CreateServiceEventInput = z.infer<typeof createServiceEventSchema>

// ============================================
// Response shapes
// ============================================

export interface FirearmAllocationResponse {
  id: string
  firearmId: string
  contractorAssignmentId: string
  dealId: string
  dealName: string | null
  contractorId: string
  contractorName: string | null
  // Holder identity for the permit record: SA ID / person number + PSIRA reg number.
  contractorIdNumber: string | null
  contractorPsiraNumber: string | null
  startAt: string
  endAt: string
  isOverride: boolean
  overrideReason: string | null
  returnedAt: string | null
  active: boolean
  createdAt: string
}

export interface FirearmServiceEventResponse {
  id: string
  firearmId: string
  description: string
  recordedByUserId: string
  recordedByName: string | null
  recordedAt: string
}

export interface FirearmResponse {
  id: string
  make: string
  model: string
  serialNumber: string
  calibre: string
  licenceNumber: string
  licenceHolder: string
  licenceExpiryAt: string
  status: FirearmStatus
  storageLocation: string
  notes: string | null
  createdAt: string
  updatedAt: string
  // Convenience for the list view — the current active allocation, if any
  currentHolderName: string | null
  currentDealId: string | null
}

export interface FirearmDetailResponse extends FirearmResponse {
  allocations: FirearmAllocationResponse[]
  serviceEvents: FirearmServiceEventResponse[]
  currentAllocation: FirearmAllocationResponse | null
}

export interface ListFirearmsResponse {
  items: FirearmResponse[]
  pagination: PaginationMeta
}
