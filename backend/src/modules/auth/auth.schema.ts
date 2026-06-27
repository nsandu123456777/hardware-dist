import { z } from 'zod'

// Slug validation: lowercase, alphanumeric with hyphens, no leading/trailing hyphens
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  tenantName: z.string().min(1, 'Tenant name is required').max(200),
  tenantSlug: z.string().regex(slugRegex, 'Slug must be lowercase, alphanumeric with hyphens only').max(100).optional(),
})

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  twoFactorCode: z.string().length(6, '2FA code must be 6 digits').optional(), // 6-digit TOTP code
})

export const refreshSchema = z.object({
  refreshToken: z.string().optional(),
})

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

export const updateProfileSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100).optional(),
  lastName: z.string().min(1, 'Last name is required').max(100).optional(),
  avatar: z.string().url('Avatar must be a valid URL').nullable().optional(),
})

export const avatarUploadUrlSchema = z.object({
  filename: z.string().min(1, 'Filename is required'),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif'], {
    errorMap: () => ({ message: 'Avatar must be JPEG, PNG, WebP, or GIF' }),
  }),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
})

/**
 * User preferences schema
 * Theme: 'light' | 'dark' | 'system' - Controls UI theme
 */
export const updatePreferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
})

/**
 * Tenant-specific user settings schema
 * These settings are per-user, per-tenant (stored in TenantUser.settings)
 */
export const updateTenantSettingsSchema = z.object({
  defaultPipelineId: z.string().uuid().nullable().optional(),
})

// Infer types from schemas
export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type RefreshInput = z.infer<typeof refreshSchema>
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type AvatarUploadUrlInput = z.infer<typeof avatarUploadUrlSchema>
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>
export type UpdateTenantSettingsInput = z.infer<typeof updateTenantSettingsSchema>

// Response types
export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

/**
 * User preferences stored in the database
 */
export interface UserPreferences {
  theme?: 'light' | 'dark' | 'system'
}

/**
 * Per-tenant user settings (stored in TenantUser.settings)
 */
export interface TenantUserSettings {
  defaultPipelineId?: string | null
}

export interface UserResponse {
  id: string
  email: string
  firstName: string
  lastName: string
  avatar: string | null
  isActive: boolean
  lastLoginAt: Date | null
  createdAt: Date
  preferences: UserPreferences
}

export interface TenantResponse {
  id: string
  name: string
  slug: string
  type: string
  isActive: boolean
  companyName: string | null
  featureFlags: unknown
}

/**
 * Branch position info for TenantMembership
 * Represents user's position at a specific branch
 */
export interface BranchPositionResponse {
  branchId: string
  positionId: string
  positionCode: string
  positionName: string
  positionLevel: number
  departmentId: string
  departmentCode: string
  departmentName: string
  isPrimary: boolean
}

export interface TenantMembership {
  tenant: TenantResponse
  role: {
    id: string
    name: string
  }
  isOwner: boolean
  isCorporate: boolean // Explicit corporate flag on TenantUser
  effectiveCorporate: boolean // Computed: isOwner || isCorporate || director-level position
  primaryBranchId: string | null // Primary branch from BranchStaff
  branchIds: string[] // All assigned branch IDs
  maxPositionLevel: number | null // Highest position level across branch assignments
  branchPositions: BranchPositionResponse[] // Position info for each branch assignment
  settings: TenantUserSettings
}

export interface RegisterResponse {
  user: UserResponse
  tenant: TenantResponse
  accessToken: string
  refreshToken: string
}

export interface LoginResponse {
  user: UserResponse
  tenants: TenantMembership[]
  accessToken: string
  refreshToken: string
}

export interface MeResponse {
  user: UserResponse
  tenants: TenantMembership[]
}
