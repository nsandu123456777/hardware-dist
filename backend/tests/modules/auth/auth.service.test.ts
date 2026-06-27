/**
 * Auth Service Unit Tests
 *
 * Tests authentication service business logic with mocked Prisma client.
 * For integration tests with real database, see auth.routes.test.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'
import bcrypt from 'bcrypt'

// Mock the config imports
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

vi.mock('../../../src/config/env.js', () => ({
  env: {
    JWT_SECRET: 'test-secret',
    JWT_EXPIRES_IN: '15m',
    REFRESH_TOKEN_EXPIRES_IN: '7d',
    REDIS_URL: undefined, // Optional for tests
    NODE_ENV: 'test',
  },
}))

// Mock Redis utilities
vi.mock('../../../src/utils/redis.js', () => ({
  getRedis: vi.fn().mockReturnValue(null), // No Redis in tests
}))

// Mock email service
vi.mock('../../../src/modules/email/system-email.service.js', () => ({
  systemEmailService: {
    sendPasswordReset: vi.fn().mockResolvedValue({ success: true, messageId: 'test-id' }),
  },
}))

// Mock tenant provisioning service
vi.mock('../../../src/modules/tenants/tenant.provisioning.service.js', () => ({
  tenantProvisioningService: {
    provisionTenant: vi.fn().mockResolvedValue({ success: true }),
  },
}))

// Mock security service (2FA and login history)
vi.mock('../../../src/modules/settings/security.service.js', () => ({
  getTwoFactorStatus: vi.fn().mockResolvedValue({ isEnabled: false, isSetup: false, recoveryCodesRemaining: 0 }),
  recordLoginAttempt: vi.fn().mockResolvedValue(undefined),
  recordLogin: vi.fn().mockResolvedValue(undefined),
}))

// Import after mocking
import { AuthService } from '../../../src/modules/auth/auth.service.js'
import { prisma } from '../../../src/config/index.js'
import type { FastifyInstance } from 'fastify'

const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('AuthService', () => {
  let authService: AuthService
  let mockApp: FastifyInstance

  beforeEach(() => {
    mockReset(prismaMock)
    vi.clearAllMocks()

    // Mock Fastify app with JWT sign method
    mockApp = {
      jwt: {
        sign: vi.fn().mockReturnValue('mock-jwt-token'),
      },
    } as unknown as FastifyInstance

    authService = new AuthService(mockApp)
  })

  describe('register', () => {
    it('creates user with hashed password and tenant', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        firstName: 'Test',
        lastName: 'User',
        avatar: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        preferences: {},
      }

      const mockTenant = {
        id: 'tenant-1',
        name: 'Test Company',
        slug: 'test-company',
        type: 'client',
        isActive: true,
        companyName: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        branding: null,
        settings: null,
      }

      const mockRole = {
        id: 'role-1',
        name: 'Owner',
        description: 'Full access',
        isSystem: true,
        permissions: {},
        tenantId: 'tenant-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      // Mock user does not exist
      prismaMock.user.findUnique.mockResolvedValue(null)
      prismaMock.tenant.findUnique.mockResolvedValue(null)

      // Mock transaction
      prismaMock.$transaction.mockImplementation(async (callback: any) => {
        const txMock = {
          tenant: { create: vi.fn().mockResolvedValue(mockTenant) },
          role: { create: vi.fn().mockResolvedValue(mockRole) },
          user: { create: vi.fn().mockResolvedValue(mockUser) },
          tenantUser: { create: vi.fn().mockResolvedValue({}) },
          pipeline: { create: vi.fn().mockResolvedValue({}) },
        }
        return callback(txMock)
      })

      // Mock refresh token creation
      prismaMock.refreshToken.create.mockResolvedValue({
        id: 'token-1',
        token: 'refresh-token',
        userId: mockUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        revokedAt: null,
        createdAt: new Date(),
      })

      const result = await authService.register({
        email: 'test@example.com',
        password: 'SecurePass123!',
        firstName: 'Test',
        lastName: 'User',
        tenantName: 'Test Company',
      })

      expect(result.user.email).toBe('test@example.com')
      expect(result.tenant.name).toBe('Test Company')
      expect(result.tokens.accessToken).toBeDefined()
      expect(result.tokens.refreshToken).toBeDefined()
    })

    it('rejects duplicate email', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'existing-user',
        email: 'test@example.com',
        passwordHash: 'hash',
        firstName: 'Existing',
        lastName: 'User',
        avatar: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        preferences: {},
      })

      await expect(
        authService.register({
          email: 'test@example.com',
          password: 'SecurePass123!',
          firstName: 'Test',
          lastName: 'User',
          tenantName: 'Test Company',
        })
      ).rejects.toThrow('Email already registered')
    })

    it('rejects duplicate tenant slug', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null)
      prismaMock.tenant.findUnique.mockResolvedValue({
        id: 'existing-tenant',
        name: 'Existing Company',
        slug: 'test-company',
        type: 'client',
        isActive: true,
        companyName: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        branding: null,
        settings: null,
      })

      await expect(
        authService.register({
          email: 'test@example.com',
          password: 'SecurePass123!',
          firstName: 'Test',
          lastName: 'User',
          tenantName: 'Different Name',
          tenantSlug: 'test-company',
        })
      ).rejects.toThrow('Tenant slug already taken')
    })
  })

  describe('login', () => {
    it('returns tokens on valid credentials', async () => {
      const hashedPassword = await bcrypt.hash('SecurePass123!', 10)

      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: hashedPassword,
        firstName: 'Test',
        lastName: 'User',
        avatar: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        preferences: {},
      }

      const mockTenantUser = {
        tenant: {
          id: 'tenant-1',
          name: 'Test Company',
          slug: 'test-company',
          type: 'client',
          isActive: true,
          companyName: null,
        },
        role: {
          id: 'role-1',
          name: 'Owner',
        },
        isOwner: true,
        settings: {},
      }

      prismaMock.user.findUnique.mockResolvedValue(mockUser)
      prismaMock.tenantUser.findMany.mockResolvedValue([mockTenantUser] as any)
      prismaMock.branchStaff.findMany.mockResolvedValue([]) // No branch assignments
      prismaMock.user.update.mockResolvedValue(mockUser)
      prismaMock.refreshToken.create.mockResolvedValue({
        id: 'token-1',
        token: 'refresh-token',
        userId: mockUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        revokedAt: null,
        createdAt: new Date(),
      })

      const result = await authService.login({
        email: 'test@example.com',
        password: 'SecurePass123!',
      })

      expect(result.user.email).toBe('test@example.com')
      expect(result.tokens.accessToken).toBeDefined()
      expect(result.tenants).toHaveLength(1)
    })

    it('rejects invalid password', async () => {
      const hashedPassword = await bcrypt.hash('CorrectPassword', 10)

      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: hashedPassword,
        firstName: 'Test',
        lastName: 'User',
        avatar: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        preferences: {},
      })

      await expect(
        authService.login({
          email: 'test@example.com',
          password: 'WrongPassword',
        })
      ).rejects.toThrow('Invalid email or password')
    })

    it('rejects non-existent user', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null)

      await expect(
        authService.login({
          email: 'nonexistent@example.com',
          password: 'SecurePass123!',
        })
      ).rejects.toThrow('Invalid email or password')
    })

    it('rejects deactivated user', async () => {
      const hashedPassword = await bcrypt.hash('SecurePass123!', 10)

      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: hashedPassword,
        firstName: 'Test',
        lastName: 'User',
        avatar: null,
        isActive: false, // Deactivated
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        preferences: {},
      })

      await expect(
        authService.login({
          email: 'test@example.com',
          password: 'SecurePass123!',
        })
      ).rejects.toThrow('Account is deactivated')
    })
  })

  describe('refresh', () => {
    it('issues new tokens with valid refresh token', async () => {
      const mockToken = {
        id: 'token-1',
        token: 'valid-refresh-token',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        revokedAt: null,
        createdAt: new Date(),
        user: {
          id: 'user-1',
          email: 'test@example.com',
          isActive: true,
        },
      }

      prismaMock.refreshToken.findUnique.mockResolvedValue(mockToken as any)
      prismaMock.refreshToken.update.mockResolvedValue(mockToken)
      prismaMock.refreshToken.create.mockResolvedValue({
        id: 'token-2',
        token: 'new-refresh-token',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        revokedAt: null,
        createdAt: new Date(),
      })

      const result = await authService.refresh('valid-refresh-token')

      expect(result.accessToken).toBeDefined()
      expect(result.refreshToken).toBeDefined()
    })

    it('rejects invalid refresh token', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue(null)

      await expect(authService.refresh('invalid-token')).rejects.toThrow('Invalid refresh token')
    })

    it('rejects revoked refresh token', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'token-1',
        token: 'revoked-token',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        revokedAt: new Date(), // Revoked
        createdAt: new Date(),
        user: {
          id: 'user-1',
          email: 'test@example.com',
          isActive: true,
        },
      } as any)

      await expect(authService.refresh('revoked-token')).rejects.toThrow('Refresh token has been revoked')
    })

    it('rejects expired refresh token', async () => {
      prismaMock.refreshToken.findUnique.mockResolvedValue({
        id: 'token-1',
        token: 'expired-token',
        userId: 'user-1',
        expiresAt: new Date(Date.now() - 1000), // Expired
        revokedAt: null,
        createdAt: new Date(),
        user: {
          id: 'user-1',
          email: 'test@example.com',
          isActive: true,
        },
      } as any)

      await expect(authService.refresh('expired-token')).rejects.toThrow('Refresh token has expired')
    })
  })

  describe('forgotPassword', () => {
    it('creates reset token for existing user', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: 'hash',
        firstName: 'Test',
        lastName: 'User',
        avatar: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        preferences: {},
      }

      prismaMock.user.findUnique.mockResolvedValue(mockUser)
      prismaMock.user.update.mockResolvedValue(mockUser)
      prismaMock.tenantUser.findFirst.mockResolvedValue({
        tenantId: 'tenant-1',
        tenant: { id: 'tenant-1', name: 'Test Company' },
      } as any)

      const result = await authService.forgotPassword('test@example.com')

      expect(result.message).toBe('If an account exists, a reset email will be sent')
      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: expect.objectContaining({
            resetToken: expect.any(String),
            resetTokenExpiry: expect.any(Date),
          }),
        })
      )
    })

    it('silently succeeds for non-existent email', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null)

      const result = await authService.forgotPassword('nonexistent@example.com')

      expect(result.message).toBe('If an account exists, a reset email will be sent')
      expect(prismaMock.user.update).not.toHaveBeenCalled()
    })
  })

  describe('resetPassword', () => {
    it('allows password reset with valid token', async () => {
      const crypto = await import('crypto')
      const resetToken = crypto.randomBytes(32).toString('hex')
      const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex')

      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: 'old-hash',
        firstName: 'Test',
        lastName: 'User',
        avatar: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: resetTokenHash,
        resetTokenExpiry: new Date(Date.now() + 3600000), // 1 hour from now
        preferences: {},
      }

      prismaMock.user.findFirst.mockResolvedValue(mockUser)
      prismaMock.user.update.mockResolvedValue(mockUser)

      const result = await authService.resetPassword(resetToken, 'NewPassword123!')

      expect(result.message).toBe('Password reset successful')
      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: expect.objectContaining({
            passwordHash: expect.any(String),
            resetToken: null,
            resetTokenExpiry: null,
          }),
        })
      )
    })

    it('rejects invalid reset token', async () => {
      prismaMock.user.findFirst.mockResolvedValue(null)

      await expect(authService.resetPassword('invalid-token', 'NewPassword123!')).rejects.toThrow(
        'Invalid or expired reset token'
      )
    })
  })

  describe('me', () => {
    it('returns user and tenants for authenticated user', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        passwordHash: 'hash',
        firstName: 'Test',
        lastName: 'User',
        avatar: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        resetToken: null,
        resetTokenExpiry: null,
        preferences: {},
      }

      const mockTenantUser = {
        tenant: {
          id: 'tenant-1',
          name: 'Test Company',
          slug: 'test-company',
          type: 'client',
          isActive: true,
          companyName: null,
        },
        role: {
          id: 'role-1',
          name: 'Owner',
        },
        isOwner: true,
        settings: {},
      }

      prismaMock.user.findUnique.mockResolvedValue(mockUser)
      prismaMock.tenantUser.findMany.mockResolvedValue([mockTenantUser] as any)
      prismaMock.branchStaff.findMany.mockResolvedValue([]) // No branch assignments

      const result = await authService.me('user-1')

      expect(result.user.email).toBe('test@example.com')
      expect(result.tenants).toHaveLength(1)
    })

    it('throws error for non-existent user', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null)

      await expect(authService.me('non-existent-id')).rejects.toThrow('not found')
    })
  })

  describe('logout', () => {
    it('revokes refresh token', async () => {
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 })

      await authService.logout('valid-refresh-token')

      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { token: 'valid-refresh-token', revokedAt: null },
          data: expect.objectContaining({
            revokedAt: expect.any(Date),
          }),
        })
      )
    })
  })
})
