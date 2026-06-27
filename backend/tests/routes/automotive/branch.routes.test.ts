/**
 * Branch API Integration Tests
 *
 * Tests the Branch routes with mocked dependencies.
 * Validates authentication, permissions, and API responses.
 */

import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from 'vitest'
import type { FastifyInstance } from 'fastify'
import type { Tenant } from '../../../src/generated/prisma/client.js'
import Fastify from 'fastify'
import jwt from '@fastify/jwt'
import { env } from '../../../src/config/env.js'
import branchRoutes from '../../../src/modules/automotive/branch/branch.routes.js'

// Create mock service instance that will be shared
const mockServiceInstance = {
  list: vi.fn(),
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}

// Mock BranchService
vi.mock('../../../src/modules/automotive/branch/branch.service.js', () => ({
  BranchService: class MockBranchService {
    list = mockServiceInstance.list
    getById = mockServiceInstance.getById
    create = mockServiceInstance.create
    update = mockServiceInstance.update
    delete = mockServiceInstance.delete
  },
}))

// Mock authentication
vi.mock('../../../src/middleware/authenticate.js', () => ({
  authenticate: vi.fn(async (request: any) => {
    if (request.headers.authorization) {
      request.userId = 'user-123'
    }
  }),
}))

// Mock requireTenant
vi.mock('../../../src/middleware/requireTenant.js', () => ({
  requireTenant: vi.fn(async (request: any) => {
    if (!request.tenant) {
      const error: any = new Error('Tenant required')
      error.statusCode = 403
      throw error
    }
  }),
}))

// Mock requirePermission
vi.mock('../../../src/middleware/requirePermission.js', () => ({
  requirePermission: (_resource: string, _action: string) => {
    return vi.fn(async () => {
      // Allow all permissions in tests
      return
    })
  },
}))

// Mock requireCorporate - allow all corporate access in tests
vi.mock('../../../src/utils/branchAccess.js', () => ({
  requireCorporate: () => {
    return vi.fn(async () => {
      // Allow corporate access in tests
      return
    })
  },
  canAccessBranch: vi.fn(() => true),
  getBranchFilter: vi.fn(() => ({})),
  buildBranchAccessFilter: vi.fn((request: any, additionalFilters: any) => ({
    tenantId: request.tenant?.id,
    ...additionalFilters,
  })),
  isCorporateUser: vi.fn(() => true),
}))

describe('Branch Routes (Integration)', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })

    // Register JWT
    await app.register(jwt, { secret: env.JWT_SECRET })

    // Decorators
    app.decorateRequest('tenant', null)
    app.decorateRequest('userId', null)

    // Track mock tenants
    const mockTenants = new Map<string, Partial<Tenant>>()

    ;(app as any).setMockTenant = (tenantId: string, tenant: Partial<Tenant>) => {
      mockTenants.set(tenantId, tenant)
    }

    // Mock tenant context
    app.addHook('preHandler', async (request: any) => {
      const tenantId = request.headers['x-tenant-id']
      if (tenantId && mockTenants.has(tenantId)) {
        request.tenant = mockTenants.get(tenantId)
      }
    })

    // Register branch routes
    await app.register(branchRoutes, { prefix: '/branches' })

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

  const automotiveTenant: Partial<Tenant> = {
    id: 'tenant-auto',
    featureFlags: {
      automotive: {
        enabled: true,
        modules: {
          inventory: true,
          service: true,
          tradeIn: true,
          fi: true,
        },
      },
    } as unknown as Tenant['featureFlags'],
    isActive: true,
  }

  describe('POST /branches', () => {
    it('creates branch (201)', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      const mockBranch = {
        id: 'branch-1',
        tenantId: 'tenant-auto',
        name: 'Main Branch',
        code: 'MAIN',
        description: null,
        address: null,
        city: null,
        province: null,
        postalCode: null,
        country: 'ZA',
        latitude: null,
        longitude: null,
        phone: null,
        email: null,
        supportEmail: null,
        billingEmail: null,
        brands: [],
        businessHours: {},
        timezone: 'Africa/Johannesburg',
        managerId: null,
        manager: null,
        isActive: true,
        settings: {},
        staffCount: 0,
        createdAt: '2026-01-21T00:00:00Z',
        updatedAt: '2026-01-21T00:00:00Z',
      }

      mockServiceInstance.create.mockResolvedValue(mockBranch)

      const response = await app.inject({
        method: 'POST',
        url: '/branches',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
        payload: {
          name: 'Main Branch',
          code: 'MAIN',
        },
      })

      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body)
      expect(body.data.branch.name).toBe('Main Branch')
      expect(body.data.branch.code).toBe('MAIN')
    })

    it('validates required fields (400)', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      const response = await app.inject({
        method: 'POST',
        url: '/branches',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
        payload: {
          name: 'Branch without code',
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('rejects duplicate code (409)', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      const conflictError: any = new Error('Branch with code "DUP" already exists')
      conflictError.statusCode = 409
      mockServiceInstance.create.mockRejectedValue(conflictError)

      const response = await app.inject({
        method: 'POST',
        url: '/branches',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
        payload: {
          name: 'Duplicate Branch',
          code: 'DUP',
        },
      })

      expect(response.statusCode).toBe(409)
    })
  })

  describe('GET /branches', () => {
    it('returns list (200)', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      mockServiceInstance.list.mockResolvedValue({
        items: [
          {
            id: 'branch-1',
            name: 'Main Branch',
            code: 'MAIN',
            city: 'Johannesburg',
          },
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          pages: 1,
        },
      })

      const response = await app.inject({
        method: 'GET',
        url: '/branches',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      // Paginated response has data array and pagination meta at root level
      expect(Array.isArray(body.data)).toBe(true)
      expect(body.data).toHaveLength(1)
      expect(body.meta).toBeDefined()
    })

    it('filters work', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      mockServiceInstance.list.mockResolvedValue({
        items: [],
        pagination: { page: 1, limit: 20, total: 0, pages: 0 },
      })

      await app.inject({
        method: 'GET',
        url: '/branches?isActive=true&city=Cape+Town&search=main',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
      })

      expect(mockServiceInstance.list).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          isActive: true,
          city: 'Cape Town',
          search: 'main',
        })
      )
    })
  })

  describe('GET /branches/:id', () => {
    it('returns branch (200)', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      mockServiceInstance.getById.mockResolvedValue({
        id: 'branch-1',
        name: 'Main Branch',
        code: 'MAIN',
      })

      const response = await app.inject({
        method: 'GET',
        url: '/branches/branch-1',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.data.branch.id).toBe('branch-1')
    })

    it('returns 404 for missing', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      const notFoundError: any = new Error('Branch not found')
      notFoundError.statusCode = 404
      mockServiceInstance.getById.mockRejectedValue(notFoundError)

      const response = await app.inject({
        method: 'GET',
        url: '/branches/nonexistent',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
      })

      expect(response.statusCode).toBe(404)
    })
  })

  describe('PATCH /branches/:id', () => {
    it('updates branch (200)', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      mockServiceInstance.update.mockResolvedValue({
        id: 'branch-1',
        name: 'Updated Branch',
        code: 'MAIN',
      })

      const response = await app.inject({
        method: 'PATCH',
        url: '/branches/branch-1',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
        payload: {
          name: 'Updated Branch',
        },
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.data.branch.name).toBe('Updated Branch')
    })
  })

  describe('DELETE /branches/:id', () => {
    it('soft deletes (200)', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      mockServiceInstance.delete.mockResolvedValue(undefined)

      const response = await app.inject({
        method: 'DELETE',
        url: '/branches/branch-1',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.data.deleted).toBe(true)
    })
  })

  describe('Tenant context', () => {
    it('works with valid tenant', async () => {
      ;(app as any).setMockTenant('tenant-auto', automotiveTenant)

      mockServiceInstance.list.mockResolvedValue({
        items: [],
        pagination: { page: 1, limit: 20, total: 0, pages: 0 },
      })

      const response = await app.inject({
        method: 'GET',
        url: '/branches',
        headers: {
          authorization: 'Bearer test-token',
          'x-tenant-id': 'tenant-auto',
        },
      })

      expect(response.statusCode).toBe(200)
    })
  })
})
