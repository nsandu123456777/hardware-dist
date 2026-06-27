import { z } from 'zod'

export const updateTenantSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  settings: z.record(z.unknown()).optional(),
  branding: z
    .object({
      logo: z.string().url().optional().nullable(),
      favicon: z.string().url().optional().nullable(),
      primaryColor: z
        .string()
        .regex(/^#[0-9A-Fa-f]{6}$/)
        .optional()
        .nullable(),
      accentColor: z
        .string()
        .regex(/^#[0-9A-Fa-f]{6}$/)
        .optional()
        .nullable(),
    })
    .optional(),
  featureFlags: z.record(z.boolean()).optional(),
  // Organization details
  companyName: z.string().max(200).optional().nullable(),
  physicalAddress: z.string().max(500).optional().nullable(),
  website: z.string().url().optional().nullable().or(z.literal('')),
  industry: z.string().max(100).optional().nullable(),
  companySize: z.string().max(50).optional().nullable(),
  // Contact information
  phone: z.string().max(50).optional().nullable(),
  supportEmail: z.string().email().optional().nullable().or(z.literal('')),
  billingEmail: z.string().email().optional().nullable().or(z.literal('')),
  // Compliance fields
  privacyPolicyUrl: z.string().url().optional().nullable().or(z.literal('')),
  trackingDisclosure: z.string().max(500).optional().nullable(),
  customDomain: z.string().max(200).optional().nullable(),
})

export const inviteUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  roleId: z.string().uuid('Invalid role ID'),
})

export const updateMemberRoleSchema = z.object({
  roleId: z.string().uuid('Invalid role ID'),
})

export type UpdateTenantInput = z.infer<typeof updateTenantSchema>
export type InviteUserInput = z.infer<typeof inviteUserSchema>
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>

// Response types
export interface TenantResponse {
  id: string
  name: string
  slug: string
  type: string
  customDomain: string | null
  isActive: boolean
  settings: unknown
  branding: unknown
  featureFlags: unknown
  // Organization details
  companyName: string | null
  physicalAddress: string | null
  website: string | null
  industry: string | null
  companySize: string | null
  // Contact information
  phone: string | null
  supportEmail: string | null
  billingEmail: string | null
  // Compliance fields
  privacyPolicyUrl: string | null
  trackingDisclosure: string | null
  dataRetentionDays: number
  requireDoubleOptIn: boolean
  // Timestamps
  createdAt: Date
  updatedAt: Date
}

export interface TenantMemberResponse {
  id: string
  user: {
    id: string
    email: string
    firstName: string
    lastName: string
    avatar: string | null
    isActive: boolean
    lastLoginAt: Date | null
  }
  role: {
    id: string
    name: string
  }
  isOwner: boolean
  joinedAt: Date
}

export interface RoleResponse {
  id: string
  name: string
  description: string | null
  isSystem: boolean
}

export interface TenantMembersResponse {
  members: TenantMemberResponse[]
  roles: RoleResponse[]
}

export interface AvailableTenantResponse {
  tenant: {
    id: string
    name: string
    slug: string
    type: string
  }
  role: {
    id: string
    name: string
  }
  isOwner: boolean
}
