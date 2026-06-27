import type { FastifyInstance } from 'fastify'
import { prisma } from '../../config/index.js'
import { Prisma } from '../../generated/prisma/client.js'
import { paymentGatewayService } from './payment-gateway.service.js'
import { isPayfastIP } from './providers/payfast/payfast.config.js'
import { logger } from '../../utils/logger.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { contactFinancialService } from '../contacts/contact-financial.service.js'

/**
 * Payment webhook routes
 *
 * These routes handle payment notifications from external providers.
 * They must be PUBLIC (no authentication) as they're called by payment gateways.
 */
export async function paymentRoutes(fastify: FastifyInstance) {
  /**
   * PayFast ITN (Instant Transaction Notification) webhook
   *
   * Called by PayFast when payment status changes.
   * Must return 200 OK quickly to acknowledge receipt.
   *
   * @see https://developers.payfast.co.za/docs#itn
   */
  fastify.post<{
    Body: Record<string, string>
  }>('/webhooks/payfast/itn', async (request, reply) => {
    const correlationId = request.id
    logger.info({ correlationId }, 'Received PayFast ITN webhook')

    try {
      // Parse form-urlencoded body
      const payload = request.body
      logger.debug({ payload, correlationId }, 'PayFast ITN payload')

      // Get client IP for verification
      const clientIp = request.ip

      // Optional: Verify IP is from PayFast (recommended for production)
      if (!isPayfastIP(clientIp)) {
        logger.warn(
          {
            clientIp,
            correlationId,
            environment: process.env.NODE_ENV,
            merchantId: payload.merchant_id,
          },
          'PayFast ITN from non-whitelisted IP - processing anyway for flexibility (PayFast may add new IPs)'
        )
        // Don't fail - PayFast might add new IPs, and IP check is optional for flexibility
      }

      // Find tenant by merchant_id
      const merchantId = payload.merchant_id
      if (!merchantId) {
        logger.error({ correlationId }, 'Missing merchant_id in PayFast ITN')
        return reply.code(400).send({ error: 'Missing merchant_id' })
      }

      const billingSettings = await prisma.tenantBillingSettings.findFirst({
        where: {
          payfastMerchantId: merchantId,
          payfastEnabled: true,
        },
        include: {
          tenant: true,
        },
      })

      if (!billingSettings) {
        logger.error({ merchantId, correlationId }, 'Tenant not found for PayFast merchant_id')
        return reply.code(404).send({ error: 'Tenant not found' })
      }

      const tenantId = billingSettings.tenantId

      // Get provider to process webhook
      const provider = await paymentGatewayService.getProvider(tenantId)
      if (!provider || provider.name !== 'payfast') {
        logger.error({ tenantId, correlationId }, 'PayFast provider not configured')
        return reply.code(400).send({ error: 'Provider not configured' })
      }

      // Verify signature
      const signature = payload.signature || ''
      const isValid = await provider.verifyWebhook(payload, signature)

      if (!isValid) {
        logger.error({ tenantId, correlationId }, 'Invalid PayFast ITN signature')
        return reply.code(400).send({ error: 'Invalid signature' })
      }

      // Process webhook
      const result = await provider.processWebhook(payload)

      if (!result.success || !result.invoiceId || !result.transactionId) {
        logger.error({ tenantId, error: result.error, correlationId }, 'PayFast webhook processing failed')
        // Still return 200 to acknowledge receipt
        return reply.code(200).send({ status: 'acknowledged' })
      }

      // Check for duplicate transaction (idempotency)
      const existingTransaction = await prisma.paymentTransaction.findFirst({
        where: {
          tenantId,
          externalId: result.transactionId,
        },
      })

      if (existingTransaction) {
        logger.info(
          {
            tenantId,
            invoiceId: result.invoiceId,
            transactionId: result.transactionId,
            externalId: result.transactionId,
            existingStatus: existingTransaction.status,
            existingCreatedAt: existingTransaction.createdAt,
            correlationId,
          },
          'Duplicate PayFast ITN detected - idempotency protection triggered, skipping duplicate processing'
        )
        return reply.code(200).send({ status: 'duplicate' })
      }

      // Handle non-completed payments (failed, cancelled, pending)
      if (result.status !== 'completed') {
        // Log failed and cancelled payments for audit trail
        if (result.status === 'failed' || result.status === 'cancelled') {
          logger.warn(
            {
              tenantId,
              invoiceId: result.invoiceId,
              status: result.status,
              transactionId: result.transactionId,
              correlationId,
            },
            `PayFast payment ${result.status} - recording for audit`
          )

          // Record failed/cancelled transaction for audit trail
          await prisma.paymentTransaction.create({
            data: {
              tenantId,
              invoiceId: result.invoiceId,
              amount: new Prisma.Decimal((result.webhookPayload?.amount_gross as number) || 0),
              currency: payload.currency || 'ZAR',
              paymentMethod: 'payfast',
              reference: `PayFast ${result.transactionId}`,
              status: result.status,
              paidAt: new Date(), // Record timestamp even for failed/cancelled for audit trail
              notes: `Payment ${result.status} via PayFast (${payload.payment_status})`,
              externalId: result.transactionId,
              providerId: 'payfast',
              webhookPayload: result.webhookPayload as any,
              recordedBy: 'system',
            },
          })
        } else {
          // Pending status - just log
          logger.info(
            {
              tenantId,
              invoiceId: result.invoiceId,
              status: result.status,
              correlationId,
            },
            'PayFast payment pending - skipping invoice update'
          )
        }
        return reply.code(200).send({ status: result.status })
      }

      // Get invoice
      const invoice = await prisma.invoice.findFirst({
        where: {
          id: result.invoiceId,
          tenantId,
        },
        include: {
          contact: true,
        },
      })

      if (!invoice) {
        logger.error({ tenantId, invoiceId: result.invoiceId, correlationId }, 'Invoice not found for PayFast payment')
        return reply.code(404).send({ error: 'Invoice not found' })
      }

      // Validate invoice has contact
      if (!invoice.contact) {
        logger.error({ tenantId, invoiceId: result.invoiceId, correlationId }, 'Invoice has no contact for payment')
        return reply.code(400).send({ error: 'Invoice has no contact' })
      }

      // Calculate amounts
      const amountGross = new Prisma.Decimal((result.webhookPayload?.amount_gross as number) || 0)
      const totalAmount = invoice.total
      const paidAmount = invoice.amountPaid
      const newPaidAmount = paidAmount.add(amountGross)
      const newAmountDue = totalAmount.sub(newPaidAmount)

      // Determine new invoice status
      let newStatus: 'paid' | 'partially_paid' = 'paid'
      if (newPaidAmount.lt(totalAmount)) {
        newStatus = 'partially_paid'
      }

      // Create payment transaction
      const transaction = await prisma.paymentTransaction.create({
        data: {
          tenantId,
          invoiceId: invoice.id,
          amount: amountGross,
          currency: invoice.currency,
          paymentMethod: 'payfast',
          reference: `PayFast ${result.transactionId}`,
          status: 'completed',
          paidAt: new Date(),
          notes: `Payment via PayFast (${payload.payment_status})`,
          externalId: result.transactionId,
          providerId: 'payfast',
          webhookPayload: result.webhookPayload as any,
          recordedBy: 'system', // Webhook is automated
        },
      })

      // Update invoice
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          status: newStatus,
          amountPaid: newPaidAmount,
          amountDue: newAmountDue,
          paidAt: newStatus === 'paid' ? new Date() : invoice.paidAt,
        },
      })

      // Update contact financial metrics
      if (invoice.contactId) {
        await contactFinancialService.queueUpdate(invoice.contactId, tenantId)
      }

      // Send notification to tenant
      await notificationDispatcher
        .dispatch({
          tenantId,
          userId: invoice.ownerId,
          type: 'invoice_paid',
          title: 'Invoice Payment Received',
          message: `Payment of ${invoice.currency} ${amountGross.toFixed(2)} received for invoice ${invoice.invoiceNumber} from ${invoice.contact.firstName} ${invoice.contact.lastName}`,
          link: `/invoices/${invoice.id}`,
          metadata: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            contactId: invoice.contactId || undefined,
            contactName: `${invoice.contact.firstName} ${invoice.contact.lastName}`,
            amount: amountGross.toNumber(),
            currency: invoice.currency,
            transactionId: result.transactionId,
            paymentMethod: 'PayFast',
          },
        })
        .catch((error) => {
          logger.error({ error, correlationId }, 'Failed to send payment notification')
        })

      logger.info(
        {
          tenantId,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          transactionId: result.transactionId,
          amount: amountGross.toNumber(),
          newStatus,
          correlationId,
        },
        'PayFast payment processed successfully'
      )

      return reply.code(200).send({ status: 'success' })
    } catch (error) {
      logger.error({ error, correlationId }, 'Error processing PayFast ITN')
      // Return 200 even on error to prevent PayFast retries
      return reply.code(200).send({ status: 'error' })
    }
  })

  /**
   * Health check endpoint for payments module
   */
  fastify.get('/payments/health', async (request, reply) => {
    return reply.code(200).send({ status: 'ok', module: 'payments' })
  })
}
