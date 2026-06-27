import type {
  PaymentProvider,
  CreatePaymentParams,
  PaymentUrlResult,
  WebhookResult,
  TestConnectionResult,
} from '../../payment-gateway.interface.js'
import { generateSignature, verifySignature, buildParameterString } from './payfast.signature.js'
import { PAYFAST_URLS, PAYFAST_STATUS, type PayfastStatus } from './payfast.config.js'
import { logger } from '../../../../utils/logger.js'

/**
 * PayFast credentials configuration
 */
export interface PayfastConfig {
  merchantId: string
  merchantKey: string
  passphrase?: string
  sandbox: boolean
}

/**
 * PayFast Payment Provider
 *
 * Implements PayFast payment gateway integration.
 * Supports sandbox and production modes.
 *
 * @see https://developers.payfast.co.za
 */
export class PayfastProvider implements PaymentProvider {
  public readonly name = 'payfast'

  constructor(private config: PayfastConfig) {}

  /**
   * Create payment URL for PayFast hosted payment page
   */
  async createPaymentUrl(params: CreatePaymentParams): Promise<PaymentUrlResult> {
    logger.debug({ invoiceId: params.invoiceId }, 'Creating PayFast payment URL')

    // Extract customer names (may be empty)
    const firstName = this.extractFirstName(params.customerName)
    const lastName = this.extractLastName(params.customerName)

    // Build PayFast payment data
    // Note: Empty values will be filtered out by signature generation
    const paymentData: Record<string, string | number | undefined> = {
      // Merchant details (required)
      merchant_id: this.config.merchantId,
      merchant_key: this.config.merchantKey,

      // Payment details (required)
      amount: params.amount.toFixed(2), // Must be formatted to 2 decimals
      item_name: params.itemDescription,
      item_description: `Payment for ${params.invoiceNumber}`,

      // URLs (required)
      return_url: params.returnUrl,
      cancel_url: params.cancelUrl,
      notify_url: params.notifyUrl,

      // Customer details (optional - only include if non-empty)
      name_first: firstName || undefined,
      name_last: lastName || undefined,
      email_address: params.customerEmail || undefined,

      // Custom fields (for tracking)
      m_payment_id: params.invoiceId, // Our invoice ID
      custom_str1: params.invoiceNumber, // Invoice number for reference
    }

    // Log the data being used for signature generation (for debugging)
    logger.debug(
      {
        paymentData,
        hasPassphrase: !!this.config.passphrase,
        passphraseLength: this.config.passphrase?.length || 0,
      },
      'PayFast payment data before signature'
    )

    // Generate signature (empty values are automatically excluded)
    const signature = generateSignature(paymentData, this.config.passphrase)

    // Build full URL with parameters (empty values are automatically excluded)
    const baseUrl = this.config.sandbox ? PAYFAST_URLS.sandbox : PAYFAST_URLS.production
    const paramString = buildParameterString({ ...paymentData, signature })
    const fullUrl = `${baseUrl}?${paramString}`

    // Log the generated URL for debugging
    logger.info(
      {
        invoiceId: params.invoiceId,
        invoiceNumber: params.invoiceNumber,
        amount: params.amount,
        sandbox: this.config.sandbox,
        signature,
        paramString: paramString.substring(0, 200) + '...', // Truncate for log readability
      },
      'PayFast payment URL created'
    )

    return {
      url: fullUrl,
      paymentId: params.invoiceId, // Use invoice ID as payment reference
    }
  }

  /**
   * Verify webhook signature
   */
  async verifyWebhook(payload: unknown, signature: string): Promise<boolean> {
    if (typeof payload !== 'object' || payload === null) {
      logger.warn('PayFast webhook payload is not an object')
      return false
    }

    const payloadData = payload as Record<string, string | number>

    try {
      const isValid = verifySignature(payloadData, signature, this.config.passphrase)
      logger.debug({ isValid }, 'PayFast webhook signature verification')
      return isValid
    } catch (error) {
      logger.error({ error }, 'Error verifying PayFast webhook signature')
      return false
    }
  }

  /**
   * Process PayFast ITN (Instant Transaction Notification) webhook
   */
  async processWebhook(payload: unknown): Promise<WebhookResult> {
    if (typeof payload !== 'object' || payload === null) {
      return {
        success: false,
        status: 'failed',
        error: 'Invalid webhook payload',
      }
    }

    const data = payload as Record<string, string>

    logger.info({ data }, 'Processing PayFast ITN webhook')

    // Extract payment information
    const paymentStatus = data.payment_status as PayfastStatus
    const invoiceId = data.m_payment_id // Our invoice ID
    const transactionId = data.pf_payment_id // PayFast transaction ID
    const amountGross = parseFloat(data.amount_gross || '0')
    const amountFee = parseFloat(data.amount_fee || '0')
    const amountNet = parseFloat(data.amount_net || '0')

    // Validate required fields
    if (!invoiceId || !transactionId) {
      return {
        success: false,
        status: 'failed',
        error: 'Missing required webhook fields (m_payment_id or pf_payment_id)',
      }
    }

    // Map PayFast status to our status
    let status: WebhookResult['status']
    switch (paymentStatus) {
      case PAYFAST_STATUS.COMPLETE:
        status = 'completed'
        break
      case PAYFAST_STATUS.FAILED:
        status = 'failed'
        break
      case PAYFAST_STATUS.PENDING:
        status = 'pending'
        break
      case PAYFAST_STATUS.CANCELLED:
        status = 'cancelled'
        break
      default:
        status = 'failed'
        logger.warn({ paymentStatus }, 'Unknown PayFast payment status')
    }

    logger.info(
      {
        invoiceId,
        transactionId,
        status,
        amountGross,
        amountNet,
        amountFee,
      },
      'PayFast webhook processed'
    )

    return {
      success: true,
      invoiceId,
      transactionId,
      status,
      webhookPayload: {
        payment_status: paymentStatus,
        amount_gross: amountGross,
        amount_fee: amountFee,
        amount_net: amountNet,
        pf_payment_id: transactionId,
        merchant_id: data.merchant_id,
      },
    }
  }

  /**
   * Test PayFast connection
   *
   * Validates credentials by attempting to generate a signature.
   * Full validation would require making a test payment.
   */
  async testConnection(): Promise<TestConnectionResult> {
    logger.debug('Testing PayFast connection')

    try {
      // Validate that we have required credentials
      if (!this.config.merchantId || !this.config.merchantKey) {
        return {
          success: false,
          error: 'Missing required credentials (Merchant ID or Merchant Key)',
        }
      }

      // Validate merchant ID format (should be numeric)
      if (!/^\d+$/.test(this.config.merchantId)) {
        return {
          success: false,
          error: 'Invalid Merchant ID format (must be numeric)',
        }
      }

      // Test signature generation
      const testData = {
        merchant_id: this.config.merchantId,
        merchant_key: this.config.merchantKey,
        amount: '100.00',
      }

      const signature = generateSignature(testData, this.config.passphrase)

      if (!signature || signature.length !== 32) {
        return {
          success: false,
          error: 'Signature generation failed',
        }
      }

      logger.info({ sandbox: this.config.sandbox }, 'PayFast connection test successful')

      return {
        success: true,
        details: this.config.sandbox
          ? 'Credentials validated (Sandbox mode)'
          : 'Credentials validated (Production mode)',
      }
    } catch (error) {
      logger.error({ error }, 'PayFast connection test failed')
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Extract first name from full name
   */
  private extractFirstName(fullName: string): string {
    const parts = fullName.trim().split(' ')
    return parts[0] || 'Customer'
  }

  /**
   * Extract last name from full name
   */
  private extractLastName(fullName: string): string {
    const parts = fullName.trim().split(' ')
    return parts.length > 1 ? parts.slice(1).join(' ') : 'Customer'
  }
}
