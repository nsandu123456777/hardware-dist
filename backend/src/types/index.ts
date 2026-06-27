import type { Tenant, ApiKeyScope } from '../generated/prisma/client.js'

// Re-export Prisma types for convenience
export type {
  Tenant,
  User,
  TenantUser,
  Role,
  TenantType,
  RefreshToken,
  ApiKeyScope,
} from '../generated/prisma/client.js'

/**
 * Partial tenant type used by middleware caching.
 * Contains only the fields needed for request context.
 */
export type PartialTenant = Pick<
  Tenant,
  'id' | 'slug' | 'customDomain' | 'name' | 'type' | 'isActive' | 'settings' | 'featureFlags'
>

// JWT payload type
export interface JWTPayload {
  userId: string
  email: string
}

/**
 * Branch position assignment info
 * Represents a user's position at a specific branch
 */
export interface BranchPositionInfo {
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

/**
 * Tenant user context (attached after auth verification)
 * Contains all information needed for access control decisions
 */
export interface TenantUserContext {
  id: string
  roleId: string
  isOwner: boolean
  isCorporate: boolean // Explicit corporate flag on TenantUser
  effectiveCorporate: boolean // Computed: isOwner || isCorporate || maxPositionLevel >= DIRECTOR
  primaryBranchId: string | null // Primary branch assignment from BranchStaff
  branchIds: string[] // All assigned branch IDs
  maxPositionLevel: number | null // Highest position level across all branch assignments
  branchPositions: BranchPositionInfo[] // Position info for each branch assignment
  role: {
    id: string
    name: string
    permissions: unknown
  }
}

// Extend Fastify types
declare module 'fastify' {
  interface FastifyRequest {
    tenant?: PartialTenant | null
    tenantUser?: TenantUserContext
    // Convenience getters populated by middleware
    tenantId?: string
    userId?: string
    // API Key context (populated by API key auth middleware)
    apiKey?: {
      scopes: ApiKeyScope[]
    }
    // Note: rawBody is already declared by fastify-raw-body as string | Buffer
    // We don't need to redeclare it here
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JWTPayload
    user: JWTPayload
  }
}

// Pagination types
export interface PaginationParams {
  page: number
  limit: number
}

export interface PaginatedResult<T> {
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

// Common ID type
export type UUID = string

// Settings types (for JSONB fields)
export interface TenantSettings {
  timezone?: string
  dateFormat?: string
  currency?: string
  language?: string
}

export interface TenantBranding {
  logo?: string
  favicon?: string
  primaryColor?: string
  accentColor?: string
}

export interface FeatureFlags {
  [key: string]: boolean
}

export interface RolePermissions {
  [resource: string]: {
    create?: boolean
    read?: boolean
    update?: boolean
    delete?: boolean
  }
}
