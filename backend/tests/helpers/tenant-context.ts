/**
 * Tenant Context Helper
 *
 * Provides utilities for creating test tenants, users, and JWTs.
 */

import { PrismaClient } from '../../src/generated/prisma/client.js'
import { hash } from 'bcrypt'
import jwt from 'jsonwebtoken'
import { env } from '../../src/config/env.js'
import { getPrismaClient } from './test-database.js'

export interface TenantContext {
  tenant: {
    id: string
    slug: string
    name: string
  }
  user: {
    id: string
    email: string
    firstName: string
    lastName: string
  }
  role: {
    id: string
    name: string
  }
  tenantUser: {
    id: string
  }
}

/**
 * Create a test tenant with owner user and admin role
 *
 * Creates:
 * - A tenant with unique slug
 * - An admin role for the tenant
 * - A user with hashed password
 * - A tenantUser relationship making the user the owner
 *
 * Usage:
 * ```ts
 * const context = await createTenantContext('test-tenant');
 * const token = generateTestJWT(context.user.id, context.tenant.id);
 * ```
 */
export async function createTenantContext(
  tenantSlug: string = 'test-tenant',
  prisma?: PrismaClient
): Promise<TenantContext> {
  const client = prisma || getPrismaClient()

  // Create tenant
  const tenant = await client.tenant.create({
    data: {
      slug: tenantSlug,
      name: `Test Tenant ${tenantSlug}`,
      type: 'client',
      isActive: true,
    },
  })

  // Create admin role for tenant
  // Permissions must be arrays matching hasPermission(permissions, resource, action) signature
  const role = await client.role.create({
    data: {
      tenantId: tenant.id,
      name: 'Admin',
      description: 'Administrator role with full permissions',
      permissions: {
        '*': ['*'], // Wildcard grants all permissions (Owner-level access)
      },
      isSystem: false,
    },
  })

  // Create user with hashed password
  const passwordHash = await hash('test-password-123', 10)
  const user = await client.user.create({
    data: {
      email: `test-${tenantSlug}@example.com`,
      firstName: 'Test',
      lastName: 'User',
      passwordHash,
      isActive: true,
    },
  })

  // Create tenant-user relationship (make user owner)
  const tenantUser = await client.tenantUser.create({
    data: {
      tenantId: tenant.id,
      userId: user.id,
      roleId: role.id,
      isOwner: true,
    },
  })

  return {
    tenant: {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
    },
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    role: {
      id: role.id,
      name: role.name,
    },
    tenantUser: {
      id: tenantUser.id,
    },
  }
}

/**
 * Generate a test JWT token for authentication
 *
 * Creates a valid JWT that matches production token format.
 * Token includes userId and tenantId in payload.
 *
 * Usage:
 * ```ts
 * const token = generateTestJWT(userId, tenantId);
 * const response = await app.inject({
 *   method: 'GET',
 *   url: '/contacts',
 *   headers: {
 *     authorization: `Bearer ${token}`
 *   }
 * });
 * ```
 */
export function generateTestJWT(userId: string, tenantId: string): string {
  return jwt.sign(
    {
      userId,
      tenantId,
      type: 'access',
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
    }
  )
}

/**
 * Create multiple tenant contexts for multi-tenant testing
 *
 * Useful for testing tenant isolation.
 *
 * Usage:
 * ```ts
 * const [tenant1, tenant2] = await createMultipleTenantContexts(['tenant-1', 'tenant-2']);
 * ```
 */
export async function createMultipleTenantContexts(
  tenantSlugs: string[],
  prisma?: PrismaClient
): Promise<TenantContext[]> {
  const contexts: TenantContext[] = []

  for (const slug of tenantSlugs) {
    const context = await createTenantContext(slug, prisma)
    contexts.push(context)
  }

  return contexts
}
