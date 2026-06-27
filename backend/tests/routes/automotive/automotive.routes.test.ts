/**
 * Automotive Routes Integration Tests
 *
 * Tests authentication and tenant middleware integration with automotive routes.
 * The automotive module is always available - no feature flag checks.
 */

import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from 'vitest'
import type { FastifyInstance } from 'fastify'
import type { Tenant } from '../../../src/generated/prisma/client.js'
import Fastify from 'fastify'
import jwt from '@fastify/jwt'
import { env } from '../../../src/config/env.js'
import automotiveRoutes from '../../../src/modules/automotive/automotive.routes.js'
import { authenticate } from '../../../src/middleware/authenticate.js'
import { requireTenant } from '../../../src/middleware/requireTenant.js'

// Mock authenticate to set user context
vi.mock('../../../src/middleware/authenticate.js', () => ({
  authenticate: vi.fn(async (request: any, _reply: any) => {
    // Set mock user if auth header present
    if (request.headers.authorization) {
      request.userId = 'user-123'
    }
  }),
}))

// Mock requireTenant to set tenant context
vi.mock('../../../src/middleware/requireTenant.js', () => ({
  requireTenant: vi.fn(async (request: any, _reply: any) => {
    // Tenant set by test via request.tenant
    if (!request.tenant) {
      const error: any = new Error('Tenant context required')
      error.statusCode = 403
      throw error
    }
  }),
  requireOwner: vi.fn(async () => {
    // Allow all in tests
  }),
  requireAdmin: vi.fn(async () => {
    // Allow all in tests
  }),
}))

describe('Automotive Routes (Integration)', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })

    // Register JWT
    await app.register(jwt, { secret: env.JWT_SECRET })

    // Add tenant decorator
    app.decorateRequest('tenant', null)
    app.decorateRequest('userId', null)

    // Track mock tenants by tenant ID
    const mockTenants = new Map<string, Partial<Tenant>>()

    // Expose method to set mock tenant for tests
    ;(app as any).setMockTenant = (tenantId: string, tenant: Partial<Tenant>) => {
      mockTenants.set(tenantId, tenant)
    }

    // Mock tenant context middleware
    app.addHook('preHandler', async (request: any) => {
      const tenantId = request.headers['x-tenant-id']
      if (tenantId && mockTenants.has(tenantId)) {
        request.tenant = mockTenants.get(tenantId)
      }
    })

    // Register automotive routes
    await app.register(automotiveRoutes, { prefix: '/automotive' })

    // Error handler
    app.setErrorHandler((error: any, _request, reply) => {
      const statusCode = error.statusCode || 500
      return reply.status(statusCode).send({
        success: false,
        error: {
          code: error.code || 'ERROR',
          message: error.message,
        },
      })
    })
  }, 60000)

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET /automotive/health', () => {
    it('returns 200 for any authenticated tenant', async () => {
      const mockTenant: Partial<Tenant> = {
        id: 'tenant-1',
        featureFlags: null,
        isActive: true,
      }

      ;(app as any).setMockTenant('tenant-1', mockTenant)

      const response = await app.inject({
        method: 'GET',
        url: '/automotive/health',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-1',
        },
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.status).toBe('ok')
      expect(body.module).toBe('automotive')
    })

    it('returns 200 for tenant with automotive feature flags', async () => {
      const mockTenant: Partial<Tenant> = {
        id: 'tenant-2',
        featureFlags: {
          automotive: {
            enabled: true,
            enabledAt: new Date().toISOString(),
            enabledBy: 'user-123',
            modules: {
              inventory: true,
              service: true,
              tradeIn: true,
              fi: true,
            },
          },
        } as any,
        isActive: true,
      }

      ;(app as any).setMockTenant('tenant-2', mockTenant)

      const response = await app.inject({
        method: 'GET',
        url: '/automotive/health',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-2',
        },
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.status).toBe('ok')
      expect(body.module).toBe('automotive')
    })

    it('returns 403 when tenant context is missing', async () => {
      // Don't set a mock tenant for this request

      const response = await app.inject({
        method: 'GET',
        url: '/automotive/health',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'nonexistent-tenant',
        },
      })

      expect(response.statusCode).toBe(403)
    })
  })

  describe('Middleware stack', () => {
    it('calls authenticate middleware', async () => {
      const mockTenant: Partial<Tenant> = {
        id: 'tenant-3',
        featureFlags: null,
        isActive: true,
      }

      ;(app as any).setMockTenant('tenant-3', mockTenant)

      await app.inject({
        method: 'GET',
        url: '/automotive/health',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-3',
        },
      })

      expect(authenticate).toHaveBeenCalled()
    })

    it('calls requireTenant middleware', async () => {
      const mockTenant: Partial<Tenant> = {
        id: 'tenant-4',
        featureFlags: null,
        isActive: true,
      }

      ;(app as any).setMockTenant('tenant-4', mockTenant)

      await app.inject({
        method: 'GET',
        url: '/automotive/health',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-4',
        },
      })

      expect(requireTenant).toHaveBeenCalled()
    })
  })
})
