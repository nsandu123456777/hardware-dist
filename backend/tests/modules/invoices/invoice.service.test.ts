/**
 * Invoice Service Integration Tests
 *
 * Tests for invoice creation, payment recording, tax calculations,
 * status transitions, and multi-tenant isolation via API routes.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database.js'
import { buildTestServer } from '../../helpers/test-server.js'
import { createTenantContext, generateTestJWT } from '../../helpers/tenant-context.js'
import type { TenantContext } from '../../helpers/tenant-context.js'

describe('InvoiceService', () => {
  let app: FastifyInstance
  let context1: TenantContext
  let context2: TenantContext
  let token1: string
  let token2: string

  beforeAll(async () => {
    const prisma = await setupTestDatabase()
    app = await buildTestServer({ prisma })
    context1 = await createTenantContext('tenant-1', prisma)
    context2 = await createTenantContext('tenant-2', prisma)
    token1 = generateTestJWT(context1.user.id, context1.tenant.id)
    token2 = generateTestJWT(context2.user.id, context2.tenant.id)
  }, 60000)

  afterAll(async () => {
    await app.close()
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
    const prisma = getPrismaClient()
    context1 = await createTenantContext('tenant-1', prisma)
    context2 = await createTenantContext('tenant-2', prisma)
    token1 = generateTestJWT(context1.user.id, context1.tenant.id)
    token2 = generateTestJWT(context2.user.id, context2.tenant.id)
  })

  // Helper to build auth headers with tenant context
  function authHeaders1() {
    return {
      authorization: `Bearer ${token1}`,
      'x-tenant-id': context1.tenant.id,
    }
  }

  function authHeaders2() {
    return {
      authorization: `Bearer ${token2}`,
      'x-tenant-id': context2.tenant.id,
    }
  }

  // Helper to create test contact
  async function createTestContact(tenantId: string, userId: string, email: string = 'test@example.com') {
    const prisma = getPrismaClient()
    return await prisma.contact.create({
      data: {
        tenantId,
        firstName: 'Test',
        lastName: 'Contact',
        email,
        ownerId: userId,
        createdBy: userId,
      },
    })
  }

  describe('create', () => {
    it('creates invoice with correct totals', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [
            {
              description: 'Service 1',
              quantity: 2,
              unitPrice: 100,
              discount: 0,
              taxRate: 15,
            },
            {
              description: 'Service 2',
              quantity: 1,
              unitPrice: 500,
              discount: 0,
              taxRate: 15,
            },
          ],
        },
      })

      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body)
      expect(body.data.invoice.subtotal).toBe(700) // (2 * 100) + (1 * 500)
      expect(body.data.invoice.taxAmount).toBe(105) // 15% of 700
      expect(body.data.invoice.total).toBe(805) // 700 + 105
      expect(body.data.invoice.status).toBe('draft')
      expect(body.data.invoice.invoiceNumber).toBeDefined()
    })

    it('copies line items', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [
            {
              description: 'Service 1',
              quantity: 1,
              unitPrice: 100,
              discount: 0,
              taxRate: 15,
            },
          ],
        },
      })

      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body)
      expect(body.data.invoice.lineItems.length).toBeGreaterThan(0)
      expect(body.data.invoice.lineItems[0].description).toBe('Service 1')
    })

    it('generates unique invoice numbers', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const response1 = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const response2 = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const body1 = JSON.parse(response1.body)
      const body2 = JSON.parse(response2.body)
      expect(body1.data.invoice.invoiceNumber).not.toBe(body2.data.invoice.invoiceNumber)
    })

    it('respects tenant isolation', async () => {
      const contact1 = await createTestContact(context1.tenant.id, context1.user.id)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact1.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice1 = JSON.parse(createResponse.body).data.invoice

      // Try to access invoice1 with token2 - should not find it
      const getResponse = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice1.id}`,
        headers: authHeaders2(),
      })

      expect(getResponse.statusCode).toBe(404)
    })
  })

  describe('recordPayment', () => {
    async function createAndFinalizeInvoice(
      tenantId: string,
      userId: string,
      authHeaders: () => Record<string, string>,
      total: number
    ) {
      const contact = await createTestContact(tenantId, userId)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: total, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      // Finalize the invoice
      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders(),
      })

      // Update to sent status (invoices need to be sent before payment can be recorded)
      const prisma = getPrismaClient()
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: 'sent' },
      })

      return invoice
    }

    it('records full payment and marks paid', async () => {
      const invoice = await createAndFinalizeInvoice(context1.tenant.id, context1.user.id, authHeaders1, 1000)

      const response = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders1(),
        payload: {
          amount: 1000,
          paymentMethod: 'bank_transfer',
          reference: 'REF-123',
        },
      })

      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body)
      expect(body.data.payment.amount).toBe(1000)

      // Check invoice status updated
      const getResponse = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders1(),
      })

      const updatedInvoice = JSON.parse(getResponse.body).data.invoice
      expect(updatedInvoice.amountPaid).toBe(1000)
      expect(updatedInvoice.status).toBe('paid')
    })

    it('records partial payment and updates balance', async () => {
      const invoice = await createAndFinalizeInvoice(context1.tenant.id, context1.user.id, authHeaders1, 1000)

      const response = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders1(),
        payload: {
          amount: 500,
          paymentMethod: 'bank_transfer',
        },
      })

      expect(response.statusCode).toBe(201)

      const getResponse = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders1(),
      })

      const updatedInvoice = JSON.parse(getResponse.body).data.invoice
      expect(updatedInvoice.amountPaid).toBe(500)
      expect(updatedInvoice.amountDue).toBe(500)
      expect(updatedInvoice.status).toBe('partially_paid')
    })

    it('handles multiple partial payments', async () => {
      const invoice = await createAndFinalizeInvoice(context1.tenant.id, context1.user.id, authHeaders1, 1000)

      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders1(),
        payload: { amount: 300, paymentMethod: 'bank_transfer' },
      })

      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders1(),
        payload: { amount: 400, paymentMethod: 'bank_transfer' },
      })

      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders1(),
        payload: { amount: 300, paymentMethod: 'bank_transfer' },
      })

      const getResponse = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders1(),
      })

      const updatedInvoice = JSON.parse(getResponse.body).data.invoice
      expect(updatedInvoice.amountPaid).toBe(1000)
      expect(updatedInvoice.status).toBe('paid')
    })

    it('rejects payment on cancelled invoice', async () => {
      const invoice = await createAndFinalizeInvoice(context1.tenant.id, context1.user.id, authHeaders1, 1000)

      // Cancel the invoice
      const cancelResponse = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/cancel`,
        headers: authHeaders1(),
      })
      expect(cancelResponse.statusCode).toBe(200) // Ensure cancel succeeded

      // Try to record payment
      const response = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders1(),
        payload: {
          amount: 100,
          paymentMethod: 'bank_transfer',
        },
      })

      expect(response.statusCode).toBe(400)
      const body = JSON.parse(response.body)
      // Check for error message - handle both wrapped and unwrapped formats
      const errorMessage = body.error?.message || body.message
      expect(errorMessage).toContain('cancelled')
    })
  })

  describe('calculateTax', () => {
    it('calculates tax on line items', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [
            { description: 'Item 1', quantity: 2, unitPrice: 100, discount: 0, taxRate: 15 },
            { description: 'Item 2', quantity: 1, unitPrice: 500, discount: 0, taxRate: 15 },
          ],
        },
      })

      const body = JSON.parse(response.body)
      expect(body.data.invoice.subtotal).toBe(700)
      expect(body.data.invoice.taxAmount).toBe(105) // 15% of 700
      expect(body.data.invoice.total).toBe(805)
    })

    it('applies discount before tax', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Item', quantity: 1, unitPrice: 1000, discount: 10, taxRate: 15 }],
        },
      })

      const body = JSON.parse(response.body)
      // Subtotal: 1000, Discount: 100, After discount: 900
      // Tax: 135 (15% of 900)
      expect(body.data.invoice.subtotal).toBe(1000)
      expect(body.data.invoice.discount).toBe(100)
      expect(body.data.invoice.taxAmount).toBe(135)
      expect(body.data.invoice.total).toBe(1035)
    })

    it('handles zero tax rate', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Item', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const body = JSON.parse(response.body)
      expect(body.data.invoice.taxAmount).toBe(0)
      expect(body.data.invoice.total).toBe(100)
    })

    it('handles mixed tax rates', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const response = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [
            { description: 'Item 1', quantity: 1, unitPrice: 100, discount: 0, taxRate: 15 }, // 15 tax
            { description: 'Item 2', quantity: 1, unitPrice: 100, discount: 0, taxRate: 10 }, // 10 tax
            { description: 'Item 3', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }, // 0 tax
          ],
        },
      })

      const body = JSON.parse(response.body)
      expect(body.data.invoice.subtotal).toBe(300)
      expect(body.data.invoice.taxAmount).toBe(25) // 15 + 10 + 0
      expect(body.data.invoice.total).toBe(325)
    })
  })

  describe('status transitions', () => {
    it('allows draft → finalized', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Item', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      const finalizeResponse = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders1(),
      })

      expect(finalizeResponse.statusCode).toBe(200)
      const body = JSON.parse(finalizeResponse.body)
      expect(body.data.invoice.finalizedAt).toBeDefined()
    })

    it('prevents modification after finalization', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Item', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders1(),
      })

      // Try to update - should fail
      const updateResponse = await app.inject({
        method: 'PATCH',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders1(),
        payload: { notes: 'Updated notes' },
      })

      expect(updateResponse.statusCode).toBe(403)
    })

    it('allows cancellation from sent status', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Item', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders1(),
      })

      // Update to sent
      const prisma = getPrismaClient()
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: 'sent' },
      })

      const cancelResponse = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/cancel`,
        headers: authHeaders1(),
      })

      expect(cancelResponse.statusCode).toBe(200)
      const body = JSON.parse(cancelResponse.body)
      expect(body.data.invoice.status).toBe('cancelled')
    })

    it('prevents cancellation with payments', async () => {
      const invoice = await createAndFinalizeInvoice(context1.tenant.id, context1.user.id, authHeaders1, 1000)

      // Record payment
      const paymentResponse = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/payments`,
        headers: authHeaders1(),
        payload: { amount: 50, paymentMethod: 'bank_transfer' },
      })
      expect(paymentResponse.statusCode).toBe(201) // Ensure payment succeeded

      // Try to cancel - should fail
      const cancelResponse = await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/cancel`,
        headers: authHeaders1(),
      })

      expect(cancelResponse.statusCode).toBe(400)
      const body = JSON.parse(cancelResponse.body)
      // Check for error message - handle both wrapped and unwrapped formats
      const errorMessage = body.error?.message || body.message
      expect(errorMessage).toContain('payments')
    })

    it('allows deletion only for draft invoices', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Item', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      // Delete draft - should work
      const deleteResponse = await app.inject({
        method: 'DELETE',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders1(),
      })

      expect(deleteResponse.statusCode).toBe(200)

      // Verify deleted
      const getResponse = await app.inject({
        method: 'GET',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders1(),
      })

      expect(getResponse.statusCode).toBe(404)
    })

    it('prevents deletion of finalized invoices', async () => {
      const contact = await createTestContact(context1.tenant.id, context1.user.id)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders1(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Item', quantity: 1, unitPrice: 100, discount: 0, taxRate: 0 }],
        },
      })

      const invoice = JSON.parse(createResponse.body).data.invoice

      await app.inject({
        method: 'POST',
        url: `/invoices/${invoice.id}/finalize`,
        headers: authHeaders1(),
      })

      // Try to delete - should fail
      const deleteResponse = await app.inject({
        method: 'DELETE',
        url: `/invoices/${invoice.id}`,
        headers: authHeaders1(),
      })

      expect(deleteResponse.statusCode).toBe(403)
    })

    async function createAndFinalizeInvoice(
      tenantId: string,
      userId: string,
      authHeaders: () => Record<string, string>,
      total: number
    ) {
      const contact = await createTestContact(tenantId, userId)

      const createResponse = await app.inject({
        method: 'POST',
        url: '/invoices',
        headers: authHeaders(),
        payload: {
          contactId: contact.id,
          currency: 'ZAR',
          lineItems: [{ description: 'Service', quantity: 1, unitPrice: total, discount: 0, taxRate: 0 }],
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

      return invoice
    }
  })
})
