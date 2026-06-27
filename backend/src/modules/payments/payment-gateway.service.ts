import type { PaymentProvider, PaymentUrlResult } from './payment-gateway.interface.js'
import { PayfastProvider } from './providers/payfast/payfast.provider.js'
import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'

/**
 * Payment Gateway Service
 *
 * Central orchestrator for all payment gateway operations.
 * Manages multiple payment providers (PayFast, future native partner, etc.)
 */
class PaymentGatewayService {
  /**
   * Get payment URL for an invoice
   *
   * @param tenantId - Tenant ID
   * @param invoiceId - Invoice ID
   * @returns Payment URL and provider name, or null if no gateway configured
   */
  async getPaymentUrl(tenantId: string, invoiceId: string): Promise<PaymentUrlResult | null> {
    logger.debug({ tenantId, invoiceId }, 'Getting payment URL for invoice')

    // Get active payment provider
    const provider = await this.getProvider(tenantId)
    if (!provider) {
      logger.debug({ tenantId }, 'No payment gateway configured')
      return null
    }

    // Get invoice details with recipient tokens
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId,
      },
      include: {
        contact: true,
        tenant: true,
        recipients: {
          where: { type: 'to' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    })

    if (!invoice) {
      throw new NotFoundError('Invoice not found')
    }

    // Validate invoice is payable
    if (invoice.status === 'paid') {
      throw new BadRequestError('Invoice is already paid')
    }

    if (invoice.status === 'cancelled') {
      throw new BadRequestError('Invoice is cancelled')
    }

    if (invoice.status === 'draft') {
      throw new BadRequestError('Invoice must be finalized before payment')
    }

    // Validate contact exists
    if (!invoice.contact) {
      throw new BadRequestError('Invoice has no contact associated')
    }

    // Calculate balance due
    const totalAmount = Number(invoice.total)
    const paidAmount = Number(invoice.amountPaid)
    const balanceDue = Number(invoice.amountDue)

    if (balanceDue <= 0) {
      throw new BadRequestError('Invoice has no balance due')
    }

    // Build payment parameters
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:5173'
    const apiBaseUrl = process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 4000}`

    const customerEmail = invoice.contact.email || invoice.billingEmail
    const customerName = `${invoice.contact.firstName} ${invoice.contact.lastName}`

    // Get token for return URLs (prefer recipient token, fallback to public token)
    const token = invoice.recipients?.[0]?.token || invoice.publicToken || ''

    const paymentUrl = await provider.createPaymentUrl({
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      amount: balanceDue,
      currency: invoice.currency,
      customerEmail,
      customerName,
      itemDescription: `Invoice ${invoice.invoiceNumber} from ${invoice.tenant.name}`,
      returnUrl: `${baseUrl}/payment/success?token=${token}&invoice=${invoice.invoiceNumber}`,
      cancelUrl: `${baseUrl}/payment/cancel?token=${token}&invoice=${invoice.invoiceNumber}`,
      notifyUrl: `${apiBaseUrl}/webhooks/${provider.name}/itn`,
    })

    logger.info(
      {
        tenantId,
        invoiceId,
        invoiceNumber: invoice.invoiceNumber,
        provider: provider.name,
        amount: balanceDue,
      },
      'Payment URL created'
    )

    return paymentUrl
  }

  /**
   * Check if tenant has a payment gateway configured
   *
   * @param tenantId - Tenant ID
   * @returns True if gateway is configured and enabled
   */
  async hasPaymentGateway(tenantId: string): Promise<boolean> {
    const provider = await this.getProvider(tenantId)
    return provider !== null
  }

  /**
   * Get active payment provider for tenant
   *
   * @param tenantId - Tenant ID
   * @returns Payment provider instance or null
   */
  async getProvider(tenantId: string): Promise<PaymentProvider | null> {
    // Get tenant billing settings
    const settings = await prisma.tenantBillingSettings.findUnique({
      where: { tenantId },
    })

    if (!settings) {
      return null
    }

    // Check PayFast first
    if (settings.payfastEnabled && settings.payfastMerchantId && settings.payfastMerchantKey) {
      return new PayfastProvider({
        merchantId: settings.payfastMerchantId,
        merchantKey: settings.payfastMerchantKey,
        passphrase: settings.payfastPassphrase || undefined,
        sandbox: settings.payfastSandbox,
      })
    }

    // Check native payment partner (future)
    if (settings.nativePaymentEnabled) {
      // TODO: Return native provider when implemented
      logger.debug({ tenantId }, 'Native payment partner not yet implemented')
    }

    return null
  }

  /**
   * Handle webhook from payment provider
   *
   * @param providerName - Provider name ('payfast', 'native')
   * @param tenantId - Tenant ID
   * @param payload - Webhook payload
   * @param headers - HTTP headers
   */
  async handleWebhook(
    providerName: string,
    tenantId: string,
    payload: unknown,
    headers: Record<string, string>
  ): Promise<void> {
    logger.info({ providerName, tenantId }, 'Handling payment webhook')

    // Get provider instance
    const provider = await this.getProvider(tenantId)
    if (!provider || provider.name !== providerName) {
      logger.warn({ providerName, tenantId }, 'Payment provider not configured or mismatch')
      throw new BadRequestError('Payment provider not configured')
    }

    // Verify webhook signature
    const signature = headers['signature'] || (payload as any)?.signature || ''
    const isValid = await provider.verifyWebhook(payload, signature)

    if (!isValid) {
      logger.error({ providerName, tenantId }, 'Invalid webhook signature')
      throw new BadRequestError('Invalid webhook signature')
    }

    // Process webhook
    const result = await provider.processWebhook(payload)

    if (!result.success) {
      logger.error({ providerName, tenantId, error: result.error }, 'Webhook processing failed')
      throw new BadRequestError(result.error || 'Webhook processing failed')
    }

    if (!result.invoiceId || !result.transactionId) {
      logger.error({ providerName, tenantId }, 'Webhook missing invoice or transaction ID')
      throw new BadRequestError('Invalid webhook data')
    }

    logger.info(
      {
        providerName,
        tenantId,
        invoiceId: result.invoiceId,
        transactionId: result.transactionId,
        status: result.status,
      },
      'Webhook processing complete'
    )

    // Webhook processing complete - actual payment recording happens in webhook handler
    // This service just validates and processes the webhook structure
  }

  /**
   * Test connection for tenant's payment gateway
   *
   * @param tenantId - Tenant ID
   * @returns Test result
   */
  async testConnection(tenantId: string) {
    const provider = await this.getProvider(tenantId)

    if (!provider) {
      return {
        success: false,
        error: 'No payment gateway configured',
      }
    }

    return await provider.testConnection()
  }
}

// Export singleton instance
export const paymentGatewayService = new PaymentGatewayService()
