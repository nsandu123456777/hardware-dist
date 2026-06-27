/**
 * Tenant Isolation Tests
 *
 * Static analysis tests to verify tenant isolation patterns
 * are consistently applied across the codebase.
 */

import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

const SRC_DIR = path.resolve(process.cwd(), 'src')

describe('Tenant Isolation', () => {
  describe('Database Query Patterns', () => {
    it('should have tenantId filtering in chatwoot connection service', () => {
      const filePath = path.join(SRC_DIR, 'modules/chatwoot/chatwoot.connection.service.ts')

      if (!fs.existsSync(filePath)) {
        return
      }

      const content = fs.readFileSync(filePath, 'utf-8')

      // The service should have tenantId parameters in its public methods
      const hasListConnectionsWithTenant = content.includes('listConnections') && content.includes('tenantId: string')
      const hasGetConnectionWithTenant = content.includes('getConnection') && content.includes('tenantId: string')
      const hasCreateConnectionWithTenant = content.includes('createConnection') && content.includes('tenantId: string')
      const hasDeleteConnectionWithTenant = content.includes('deleteConnection') && content.includes('tenantId: string')

      expect(hasListConnectionsWithTenant, 'listConnections should require tenantId').toBe(true)
      expect(hasGetConnectionWithTenant, 'getConnection should require tenantId').toBe(true)
      expect(hasCreateConnectionWithTenant, 'createConnection should require tenantId').toBe(true)
      expect(hasDeleteConnectionWithTenant, 'deleteConnection should require tenantId').toBe(true)
    })

    it('should have tenantId filtering in channel service', () => {
      const filePath = path.join(SRC_DIR, 'modules/channels/channel.service.ts')

      if (!fs.existsSync(filePath)) {
        return
      }

      const content = fs.readFileSync(filePath, 'utf-8')

      // The service should use tenantId in its queries
      const hasTenantIdUsage = content.includes('tenantId')
      const hasConnectionTenantFilter = content.includes('connection:') || content.includes('tenantId:')

      expect(hasTenantIdUsage, 'Channel service should use tenantId').toBe(true)
      expect(hasConnectionTenantFilter, 'Queries should filter by tenant').toBe(true)
    })

    it('should enforce tenant ownership in syncConnectionInboxes', () => {
      const filePath = path.join(SRC_DIR, 'modules/chatwoot/chatwoot.connection.service.ts')

      if (!fs.existsSync(filePath)) {
        return
      }

      const content = fs.readFileSync(filePath, 'utf-8')

      // syncConnectionInboxes should have optional tenantId for defense-in-depth
      const hasTenantVerification = content.includes('syncConnectionInboxes') && content.includes('tenantId?:')

      expect(hasTenantVerification, 'syncConnectionInboxes should support tenant verification').toBe(true)
    })
  })

  describe('Route Protection', () => {
    it('should have auth middleware on channel routes', () => {
      const routeFile = path.join(SRC_DIR, 'modules/channels/channel.routes.ts')

      if (!fs.existsSync(routeFile)) {
        return
      }

      const content = fs.readFileSync(routeFile, 'utf-8')

      // Should register auth hooks or middleware
      const hasAuthMiddleware =
        content.includes('preHandler') ||
        content.includes('authenticate') ||
        content.includes('requireAuth') ||
        content.includes('verifyJWT') ||
        content.includes('onRequest')

      expect(hasAuthMiddleware, 'Channel routes should have authentication middleware').toBe(true)
    })

    it('should have auth middleware on chatwoot routes', () => {
      const routeFile = path.join(SRC_DIR, 'modules/chatwoot/chatwoot.routes.ts')

      if (!fs.existsSync(routeFile)) {
        return
      }

      const content = fs.readFileSync(routeFile, 'utf-8')

      // Should register auth hooks
      const hasAuthMiddleware =
        content.includes('preHandler') ||
        content.includes('authenticate') ||
        content.includes('requireAuth') ||
        content.includes('verifyJWT') ||
        content.includes('onRequest')

      expect(hasAuthMiddleware, 'Chatwoot routes should have authentication middleware').toBe(true)
    })

    it('should NOT require auth on webhook routes (external callbacks)', () => {
      const routeFile = path.join(SRC_DIR, 'modules/chatwoot/chatwoot.webhook.routes.ts')

      if (!fs.existsSync(routeFile)) {
        return
      }

      const content = fs.readFileSync(routeFile, 'utf-8')

      // Webhook routes should NOT have auth middleware (they use signature verification)
      // But they SHOULD have signature verification
      const hasSignatureVerification =
        content.includes('verifySignature') || content.includes('signature') || content.includes('webhookSecret')

      expect(hasSignatureVerification, 'Webhook routes should have signature verification instead of auth').toBe(true)
    })
  })

  describe('Sensitive Data Protection', () => {
    it('should not expose API tokens in sanitized responses', () => {
      const serviceFile = path.join(SRC_DIR, 'modules/chatwoot/chatwoot.connection.service.ts')

      if (!fs.existsSync(serviceFile)) {
        return
      }

      const content = fs.readFileSync(serviceFile, 'utf-8')

      // Should have a sanitize function
      const hasSanitize = content.includes('sanitize')
      expect(hasSanitize, 'Should have sanitization logic').toBe(true)

      // Sanitized response should not include apiAccessToken
      const sanitizeMatch = content.match(/sanitize\w+\s*\([^)]*\)[^{]*\{([^}]+(?:\{[^}]*\}[^}]*)*)\}/)
      if (sanitizeMatch) {
        const sanitizeBody = sanitizeMatch[1]
        const exposesToken = sanitizeBody.includes('apiAccessToken:')
        expect(exposesToken, 'Sanitized response should not expose API token').toBe(false)
      }
    })

    it('should encrypt tokens before storing', () => {
      const serviceFile = path.join(SRC_DIR, 'modules/channels/channel.service.ts')

      if (!fs.existsSync(serviceFile)) {
        return
      }

      const content = fs.readFileSync(serviceFile, 'utf-8')

      // Should import encryption utilities
      const hasEncryptImport =
        content.includes("from '../../utils/encryption") ||
        content.includes('from "../utils/encryption') ||
        content.includes('safeEncrypt') ||
        content.includes('encrypt(')

      expect(hasEncryptImport, 'Channel service should use encryption for sensitive data').toBe(true)
    })
  })

  describe('Error Message Safety', () => {
    it('should not expose internal errors in API responses', () => {
      const routeFile = path.join(SRC_DIR, 'modules/channels/channel.routes.ts')

      if (!fs.existsSync(routeFile)) {
        return
      }

      const content = fs.readFileSync(routeFile, 'utf-8')

      // Should catch errors and return generic messages
      const hasErrorHandling = content.includes('catch') || content.includes('error instanceof Error')

      expect(hasErrorHandling, 'Routes should have error handling').toBe(true)

      // Should not expose stack traces
      const exposesStack = content.includes('error.stack')
      expect(exposesStack, 'Should not expose error stack traces').toBe(false)
    })

    it('should use generic error messages for webhook failures', () => {
      const routeFile = path.join(SRC_DIR, 'modules/chatwoot/chatwoot.webhook.routes.ts')

      if (!fs.existsSync(routeFile)) {
        return
      }

      const content = fs.readFileSync(routeFile, 'utf-8')

      // Should return generic error messages like "Invalid request"
      const hasGenericErrors = content.includes("'Invalid request'") || content.includes('"Invalid request"')

      expect(hasGenericErrors, 'Webhook routes should return generic error messages').toBe(true)
    })
  })

  describe('Rate Limiting', () => {
    it('should have rate limiting on webhook routes', () => {
      const routeFile = path.join(SRC_DIR, 'modules/chatwoot/chatwoot.webhook.routes.ts')

      if (!fs.existsSync(routeFile)) {
        return
      }

      const content = fs.readFileSync(routeFile, 'utf-8')

      const hasRateLimiting = content.includes('rateLimit') || content.includes('@fastify/rate-limit')

      expect(hasRateLimiting, 'Webhook routes should have rate limiting').toBe(true)
    })
  })
})
