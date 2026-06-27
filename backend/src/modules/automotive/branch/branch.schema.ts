import { z } from 'zod'
import type { PaginationMeta } from '../../../utils/pagination.js'

// Business hours schema
const businessHoursSchema = z
  .object({
    monday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
    tuesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
    wednesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
    thursday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
    friday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
    saturday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
    sunday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
  })
  .optional()

// Create schema
export const createBranchSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(20)
    .regex(/^[A-Z0-9-]+$/, 'Code must be uppercase letters, numbers, and hyphens only'),
  description: z.string().max(500).optional().nullable(),

  // Location
  address: z.string().max(200).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  province: z.string().max(100).optional().nullable(),
  postalCode: z.string().max(20).optional().nullable(),
  country: z.string().length(2).default('ZA'),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),

  // Contact
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email().max(100).optional().nullable(),
  supportEmail: z.string().email().max(100).optional().nullable(),
  billingEmail: z.string().email().max(100).optional().nullable(),

  // Business
  brands: z.array(z.string().max(50)).default([]),
  businessHours: businessHoursSchema,
  timezone: z.string().max(50).default('Africa/Johannesburg'),

  // Management
  managerId: z.string().uuid().optional().nullable(),

  // Status
  isActive: z.boolean().default(true),

  // Settings
  settings: z.record(z.unknown()).default({}),
})

// Update schema - all fields optional
export const updateBranchSchema = createBranchSchema.partial()

// List query schema
export const listBranchQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(100).optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  city: z.string().optional(),
  sortBy: z.enum(['name', 'code', 'city', 'createdAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})

// Response schema
export const branchResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string(),
  code: z.string(),
  description: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  province: z.string().nullable(),
  postalCode: z.string().nullable(),
  country: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  supportEmail: z.string().nullable(),
  billingEmail: z.string().nullable(),
  brands: z.array(z.string()),
  businessHours: z.record(z.unknown()),
  timezone: z.string().nullable(),
  managerId: z.string().uuid().nullable(),
  manager: z
    .object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      email: z.string(),
    })
    .nullable()
    .optional(),
  isActive: z.boolean(),
  settings: z.record(z.unknown()),
  staffCount: z.number().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

// Export types
export type CreateBranchInput = z.infer<typeof createBranchSchema>
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>
export type ListBranchQuery = z.infer<typeof listBranchQuerySchema>
export type BranchResponse = z.infer<typeof branchResponseSchema>

export interface ListBranchResponse {
  items: BranchResponse[]
  pagination: PaginationMeta
}
