/**
 * Invoice Routes Tests
 *
 * API endpoint tests for invoice routes
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../helpers/test-database.js'
import { buildTestServer } from '../helpers/test-server.js'
import { createTenantContext, generateTestJWT } from '../helpers/tenant-context.js'
import type { TenantContext } from '../helpers/tenant-context.js'

describe('Invoice Routes', () => {
  let app: FastifyInstance
  let context: TenantContext
  let token: string

  beforeAll(async () => {
    const prisma = await setupTestDatabase()
    app = await buildTestServer({ prisma })
    context = await createTenantContext('tenant-1', prisma)
    token = generateTestJWT(context.user.id, context.tenant.id)
  }, 60000)

  afterAll(async () => {
    await app.close()
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
    const prisma = getPrismaClient()
    context = await createTenantContext('tenant-1', prisma)
    token = generateTestJWT(context.user.id, context.tenant.id)
  })

  // Helper to create test contact
  async function createTestContact() {
    const prisma = getPrismaClient()
    return await prisma.contact.create({
      data: {
        tenantId: context.tenant.id,
        firstName: 'Test',
        lastName: 'Contact',
        email: 'test@example.com',
        ownerId: context.user.id,
        createdBy: context.user.id,
      },
    })
  }

  // Helper to build auth headers with tenant context
  function authHeaders() {
    return {
      authorization: `Bearer ${token}`,
      'x-tenant-id': context.tenant.id,
    }
  }

  describe('POST /invoices', () => {
    it('creates invoice', async () => {
      const contact = await createTestContact()

      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [
            {
              description: 'Service',
              quantity: 1,
              unitPrice: 1000,
              discount: 0,
              taxRate: 15,
            },
          ],
        },
      })

      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body)
      expect(body.success).toBe(true)
      expect(body.data.invoice.invoiceNumber).toBeDefined()
      expect(body.data.invoice.total).toBe(1150) // 1000 + 15% tax
    })

    it('requires authentication', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        payload: {
          contactId: 'test-id',
          currency: 'ZAR',
          lineItems: [],
        },
      })

      expect(response.statusCode).toBe(401)
    })
  })

  describe('GET /invoices/:id', () => {
    it('retrieves invoice', async () => {
      const contact = await createTestContact()

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      const getResponse = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders(),
      })

      expect(getResponse.statusCode).toBe(200)
      const body = JSON.parse(getResponse.body)
      expect(body.data.invoice.id).toBe(invoice.id)
      expect(body.data.invoice.lineItems).toBeDefined()
    })

    it('returns 404 for non-existent invoice', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/invoices/non-existent-id',
        headers: authHeaders(),
      })

      expect(response.statusCode).toBe(404)
    })
  })

  describe('POST /invoices/:id/payments', () => {
    async function createSentInvoice() {
      const contact = await createTestContact()

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 1000, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      // Finalize and send
      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders(),
      })

      const prisma = getPrismaClient()
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: 'sent' },
      })

      return invoice
    }

    it('records payment', async () => {
      const invoice = await createSentInvoice()

      const response = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders(),
        payload: {
          amount: 500,
          paymentMethod: 'bank_transfer',
          reference: 'REF-123',
        },
      })

      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body)
      expect(body.data.payment.amount).toBe(500)
      expect(body.data.payment.paymentMethod).toBe('bank_transfer')
      expect(body.data.payment.reference).toBe('REF-123')
    })

    it('validates payment amount', async () => {
      const invoice = await createSentInvoice()

      const response = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders(),
        payload: {
          amount: -100, // Invalid negative amount
          paymentMethod: 'bank_transfer',
        },
      })

      expect(response.statusCode).toBe(400)
      const body = JSON.parse(response.body)
      expect(body.error.code).toBe('VALIDATION_ERROR')
    })
  })

  describe('GET /invoices/:id/payments', () => {
    it('retrieves payment history', async () => {
      const contact = await createTestContact()

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 1000, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders(),
      })

      const prisma = getPrismaClient()
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: 'sent' },
      })

      // Record two payments - verify both succeed
      const payment1Resp = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders(),
        payload: { amount: 300, paymentMethod: 'bank_transfer' },
      })
      expect(payment1Resp.statusCode).toBe(201)

      const payment2Resp = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders(),
        payload: { amount: 200, paymentMethod: 'card' },
      })
      expect(payment2Resp.statusCode).toBe(201)

      // Get payments
      const response = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders(),
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.data.payments).toHaveLength(2)
      expect(body.data.payments[0].amount).toBeDefined()
      expect(body.data.payments[0].paymentMethod).toBeDefined()
    })
  })

  describe('POST /invoices/:id/finalize', () => {
    it('finalizes draft invoice', async () => {
      const contact = await createTestContact()

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      const response = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders(),
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.data.invoice.finalizedAt).toBeDefined()
      expect(body.data.invoice.finalizedBy).toBe(context.user.id)
    })
  })

  describe('POST /invoices/:id/cancel', () => {
    it('cancels invoice', async () => {
      const contact = await createTestContact()

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      const response = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/cancel`,
        headers: authHeaders(),
      })

      expect(response.statusCode).toBe(200)
      const body = JSON.parse(response.body)
      expect(body.data.invoice.status).toBe('cancelled')
    })
  })

  describe('DELETE /invoices/:id', () => {
    it('deletes draft invoice', async () => {
      const contact = await createTestContact()

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      const response = await app.inject({
        method: 'DELETE',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders(),
      })

      expect(response.statusCode).toBe(200)

      // Verify deleted
      const getResponse = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders(),
      })

      expect(getResponse.statusCode).toBe(404)
    })
  })
})
