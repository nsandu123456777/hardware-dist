import { z } from 'zod'
import type { PaginationMeta } from '../../../utils/pagination.js'

// Assign user to branch - now requires positionId instead of branchRole
export const assignBranchStaffSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  positionId: z.string().uuid('Invalid position ID'),
  isPrimary: z.boolean().default(false),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional().nullable(),
})

// Bulk assign users - requires positionId
export const bulkAssignBranchStaffSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1, 'At least one user required'),
  positionId: z.string().uuid('Invalid position ID'),
  isPrimary: z.boolean().default(false),
})

// Update assignment - can change position
export const updateBranchStaffSchema = z.object({
  positionId: z.string().uuid('Invalid position ID').optional(),
  isPrimary: z.boolean().optional(),
  endDate: z.string().datetime().optional().nullable(),
})

// List query
export const listBranchStaffQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  isPrimary: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  departmentId: z.string().uuid().optional(),
  search: z.string().max(100).optional(),
  sortBy: z.enum(['userName', 'position', 'startDate', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

// Position response (nested)
export const positionResponseSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  level: z.number(),
  department: z.object({
    id: z.string().uuid(),
    code: z.string(),
    name: z.string(),
  }),
})

// Response schema
export const branchStaffResponseSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  userId: z.string().uuid(),
  isPrimary: z.boolean(),
  positionId: z.string().uuid(),
  position: positionResponseSchema,
  startDate: z.string(),
  endDate: z.string().nullable(),
  assignedBy: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
  user: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    email: z.string(),
    avatar: z.string().nullable(),
  }),
  branch: z
    .object({
      id: z.string(),
      name: z.string(),
      code: z.string(),
    })
    .optional(),
  assignedByUser: z
    .object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
    })
    .optional(),
})

// User's branches response (for listing user's assignments)
export const userBranchesResponseSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  isPrimary: z.boolean(),
  positionId: z.string().uuid(),
  position: positionResponseSchema,
  branch: z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
    city: z.string().nullable(),
    isActive: z.boolean(),
  }),
})

// Department response
export const departmentResponseSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  order: z.number(),
  positions: z.array(
    z.object({
      id: z.string().uuid(),
      code: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      level: z.number(),
      order: z.number(),
    })
  ),
})

// Export types
export type AssignBranchStaffInput = z.infer<typeof assignBranchStaffSchema>
export type BulkAssignBranchStaffInput = z.infer<typeof bulkAssignBranchStaffSchema>
export type UpdateBranchStaffInput = z.infer<typeof updateBranchStaffSchema>
export type ListBranchStaffQuery = z.infer<typeof listBranchStaffQuerySchema>
export type BranchStaffResponse = z.infer<typeof branchStaffResponseSchema>
export type UserBranchesResponse = z.infer<typeof userBranchesResponseSchema>
export type PositionResponse = z.infer<typeof positionResponseSchema>
export type DepartmentResponse = z.infer<typeof departmentResponseSchema>

export interface ListBranchStaffResponse {
  items: BranchStaffResponse[]
  pagination: PaginationMeta
}
