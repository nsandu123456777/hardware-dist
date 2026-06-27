import { z } from 'zod'
import { SYSTEM_ROLE_NAMES } from '../../constants/permissions.js'

export const createRoleSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100)
    .refine((name) => !SYSTEM_ROLE_NAMES.includes(name as (typeof SYSTEM_ROLE_NAMES)[number]), {
      message: 'Cannot use system role names (Owner, Admin, Manager, User)',
    }),
  description: z.string().max(500).optional(),
  permissions: z.record(z.array(z.string())),
})

export const updateRoleSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .refine((name) => !SYSTEM_ROLE_NAMES.includes(name as (typeof SYSTEM_ROLE_NAMES)[number]), {
      message: 'Cannot use system role names (Owner, Admin, Manager, User)',
    })
    .optional(),
  description: z.string().max(500).optional().nullable(),
  permissions: z.record(z.array(z.string())).optional(),
})

export type CreateRoleInput = z.infer<typeof createRoleSchema>
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>

// Response types
export interface RoleResponse {
  id: string
  name: string
  description: string | null
  permissions: unknown
  isSystem: boolean
  createdAt: Date
  updatedAt: Date
}

export interface RoleDetailResponse extends RoleResponse {
  memberCount: number
}
