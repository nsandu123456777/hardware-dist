import { z } from 'zod'

const boolFromQuery = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === true || v === 'true'))

export const createRangeSchema = z.object({
  name: z.string().min(1).max(200),
  contactEmail: z.string().email(),
  contactPhone: z.string().max(50).optional().nullable(),
  capacity: z.number().int().min(1).max(50).optional(),
  notes: z.string().max(2000).optional().nullable(),
  active: z.boolean().optional(),
})
export type CreateRangeInput = z.infer<typeof createRangeSchema>

export const updateRangeSchema = createRangeSchema.partial()
export type UpdateRangeInput = z.infer<typeof updateRangeSchema>

export const listRangesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  active: boolFromQuery,
  sortBy: z.enum(['name', 'lastAssignedAt', 'createdAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})
export type ListRangesQuery = z.infer<typeof listRangesQuerySchema>

export interface RangeResponse {
  id: string
  tenantId: string
  name: string
  contactEmail: string
  contactPhone: string | null
  capacity: number
  active: boolean
  notes: string | null
  lastAssignedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface RangeWithStats extends RangeResponse {
  stats: {
    totalGroupsAssigned: number
    upcomingGroups: number
  }
}
