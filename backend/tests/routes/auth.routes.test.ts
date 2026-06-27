/**
 * Auth Routes Validation Tests
 *
 * Tests authentication route validation and error handling via Fastify.inject().
 * Note: Business logic tests are in auth.service.test.ts
 * These tests focus on route-level input validation and HTTP response formatting.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { buildTestServer } from '../helpers/test-server.js'
import type { FastifyInstance } from 'fastify'

describe('Auth Routes (Validation)', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestServer()
  }, 60000)

  afterAll(async () => {
    await app.close()
  })

  describe('POST /auth/register', () => {
    it('returns 400 on invalid email format', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'invalid-email',
          password: 'SecurePass123!',
          firstName: 'Test',
          lastName: 'User',
          tenantName: 'Test Company',
        },
      })

      expect(response.statusCode).toBe(400)
      const body = JSON.parse(response.body)
      expect(body.success).toBe(false)
    })

    it('returns 400 on weak password', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'test@example.com',
          password: '123', // Too weak
          firstName: 'Test',
          lastName: 'User',
          tenantName: 'Test Company',
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('returns 400 on missing required fields', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'test@example.com',
          // Missing password, firstName, lastName, tenantName
        },
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('POST /auth/login', () => {
    it('returns 400 on missing email', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: {
          password: 'SecurePass123!',
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('returns 400 on missing password', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: {
          email: 'logintest@example.com',
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('returns 400 on invalid email format', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: {
          email: 'not-an-email',
          password: 'SecurePass123!',
        },
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('POST /auth/refresh', () => {
    it('returns 400 on missing refresh token', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        payload: {},
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('POST /auth/forgot-password', () => {
    it('returns 400 on invalid email format', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/forgot-password',
        payload: { email: 'invalid-email' },
      })

      expect(response.statusCode).toBe(400)
    })

    it('returns 400 on missing email', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/forgot-password',
        payload: {},
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('POST /auth/reset-password', () => {
    it('returns 400 on weak new password', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: {
          token: 'some-token',
          password: '123', // Too weak
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('returns 400 on missing token', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: {
          password: 'NewPassword123!',
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('returns 400 on missing password', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/reset-password',
        payload: {
          token: 'some-token',
        },
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('GET /auth/me', () => {
    it('returns 401 without authorization header', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/auth/me',
      })

      expect(response.statusCode).toBe(401)
    })

    it('returns 401 with invalid token', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/auth/me',
        headers: {
          authorization: 'Bearer invalid-token',
        },
      })

      expect(response.statusCode).toBe(401)
    })

    it('returns 401 with malformed authorization header', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/auth/me',
        headers: {
          authorization: 'InvalidFormat token',
        },
      })

      expect(response.statusCode).toBe(401)
    })
  })

  describe('POST /auth/logout', () => {
    it('returns 200 even without authentication', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/logout',
      })

      // Logout should gracefully handle missing auth
      expect(response.statusCode).toBe(200)
    })
  })
})
