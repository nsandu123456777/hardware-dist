import type { FastifyRequest, FastifyReply } from 'fastify'
import { prisma } from '../config/index.js'
import { DIRECTOR_POSITION_LEVEL } from '../modules/automotive/constants.js'
import type { BranchPositionInfo } from '../types/index.js'
import {
  getCachedTenantById,
  getCachedTenantBySlug,
  getCachedTenantByDomain,
  cacheTenant,
  getCachedUserAccess,
  cacheUserAccess,
  type CachedUserAccess,
} from '../utils/middleware-cache.js'

// List of known root domains for subdomain extraction
const ROOT_DOMAINS = ['zorahcrm.com', 'zorahcrm.co.za', 'localhost']

/**
 * Extract subdomain from host header
 */
function extractSubdomain(host: string | undefined): string | null {
  if (!host) return null

  // Remove port
  const hostname = host.split(':')[0]

  for (const root of ROOT_DOMAINS) {
    if (hostname.endsWith(root)) {
      const subdomain = hostname.replace(`.${root}`, '').replace(root, '')
      return subdomain || null
    }
  }

  // If hostname doesn't match known roots, it might be a custom domain
  return null
}

/**
 * Tenant Context Middleware
 *
 * Resolves tenant from multiple sources in priority order:
 * 1. X-Tenant-ID or X-Tenant-Slug header (requires auth)
 * 2. Subdomain (e.g., acme.zorahcrm.com)
 * 3. Custom domain lookup
 *
 * Uses caching to reduce database round-trips (critical for high-latency
 * connections like South Africa -> Frankfurt Supabase).
 */
export async function tenantContext(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  // 1. Check X-Tenant-ID or X-Tenant-Slug header
  const tenantIdHeader = request.headers['x-tenant-id'] as string | undefined
  const tenantSlugHeader = request.headers['x-tenant-slug'] as string | undefined

  if (tenantIdHeader || tenantSlugHeader) {
    // User must be authenticated to use header override
    // Note: At this point, user might not be set yet if authenticate runs after
    // We'll verify access later in the authenticate middleware

    let tenant = null

    if (tenantIdHeader) {
      // Try cache first
      tenant = await getCachedTenantById(tenantIdHeader)
      if (!tenant) {
        // Cache miss - fetch from database
        tenant = await prisma.tenant.findUnique({
          where: { id: tenantIdHeader },
        })
        if (tenant) {
          // Cache for future requests
          await cacheTenant(tenant)
        }
      }
    } else if (tenantSlugHeader) {
      // Try cache first
      tenant = await getCachedTenantBySlug(tenantSlugHeader)
      if (!tenant) {
        // Cache miss - fetch from database
        tenant = await prisma.tenant.findUnique({
          where: { slug: tenantSlugHeader },
        })
        if (tenant) {
          await cacheTenant(tenant)
        }
      }
    }

    if (tenant) {
      request.tenant = tenant
      request.tenantId = tenant.id
      return
    }
  }

  // 2. Check subdomain
  const host = request.headers.host
  const subdomain = extractSubdomain(host)

  if (subdomain && subdomain !== 'www' && subdomain !== 'api') {
    // Try cache first
    let tenant = await getCachedTenantBySlug(subdomain)
    if (!tenant) {
      // Cache miss - fetch from database
      tenant = await prisma.tenant.findUnique({
        where: { slug: subdomain },
      })
      if (tenant) {
        await cacheTenant(tenant)
      }
    }

    if (tenant) {
      request.tenant = tenant
      request.tenantId = tenant.id
      return
    }
  }

  // 3. Check custom domain
  if (host) {
    const hostname = host.split(':')[0] // Remove port

    // Skip localhost and known domains
    const isKnownDomain = ROOT_DOMAINS.some((root) => hostname.endsWith(root))

    if (!isKnownDomain) {
      // Try cache first
      let tenant = await getCachedTenantByDomain(hostname)
      if (!tenant) {
        // Cache miss - fetch from database
        tenant = await prisma.tenant.findUnique({
          where: { customDomain: hostname },
        })
        if (tenant) {
          await cacheTenant(tenant)
        }
      }

      if (tenant) {
        request.tenant = tenant
        request.tenantId = tenant.id
        return
      }
    }
  }

  // No tenant context found - this is OK for some routes
  request.tenant = null
}

/**
 * Verify that the authenticated user has access to the tenant
 * Called from authenticate middleware after user is verified
 *
 * Returns TenantUserContext with:
 * - Basic info (id, roleId, isOwner, role)
 * - Corporate access flags (isCorporate, effectiveCorporate)
 * - Branch assignments with position info (primaryBranchId, branchIds, branchPositions)
 * - Position level info (maxPositionLevel)
 *
 * Uses caching to reduce database round-trips.
 */
export async function verifyTenantAccess(userId: string, tenantId: string): Promise<CachedUserAccess | null> {
  // Try cache first
  const cached = await getCachedUserAccess(tenantId, userId)
  if (cached) {
    return cached
  }

  // Cache miss - fetch from database
  // Use Promise.all to parallelize the two queries
  const [tenantUser, branchAssignments] = await Promise.all([
    prisma.tenantUser.findUnique({
      where: {
        tenantId_userId: {
          tenantId,
          userId,
        },
      },
      include: {
        role: true,
      },
    }),
    prisma.branchStaff.findMany({
      where: {
        userId,
        branch: {
          tenantId,
          deletedAt: null,
        },
      },
      select: {
        branchId: true,
        isPrimary: true,
        positionId: true,
        position: {
          select: {
            id: true,
            code: true,
            name: true,
            level: true,
            departmentId: true,
            department: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
          },
        },
      },
    }),
  ])

  if (!tenantUser) {
    return null
  }

  const primaryAssignment = branchAssignments.find((a) => a.isPrimary)

  // Build branch positions array
  const branchPositions: BranchPositionInfo[] = branchAssignments.map((a) => ({
    branchId: a.branchId,
    positionId: a.position.id,
    positionCode: a.position.code,
    positionName: a.position.name,
    positionLevel: a.position.level,
    departmentId: a.position.department.id,
    departmentCode: a.position.department.code,
    departmentName: a.position.department.name,
    isPrimary: a.isPrimary,
  }))

  // Calculate max position level across all assignments
  const maxPositionLevel = branchPositions.length > 0 ? Math.max(...branchPositions.map((p) => p.positionLevel)) : null

  // Compute effective corporate access:
  // - Explicit owner flag
  // - Explicit isCorporate flag
  // - Director-level position (level >= 3)
  const effectiveCorporate =
    tenantUser.isOwner ||
    tenantUser.isCorporate ||
    (maxPositionLevel !== null && maxPositionLevel >= DIRECTOR_POSITION_LEVEL)

  const result: CachedUserAccess = {
    id: tenantUser.id,
    roleId: tenantUser.roleId,
    isOwner: tenantUser.isOwner,
    isCorporate: tenantUser.isCorporate,
    effectiveCorporate,
    primaryBranchId: primaryAssignment?.branchId ?? null,
    branchIds: branchAssignments.map((a) => a.branchId),
    maxPositionLevel,
    branchPositions,
    role: {
      id: tenantUser.role.id,
      name: tenantUser.role.name,
      permissions: tenantUser.role.permissions,
    },
  }

  // Cache for future requests
  await cacheUserAccess(tenantId, userId, result)

  return result
}
