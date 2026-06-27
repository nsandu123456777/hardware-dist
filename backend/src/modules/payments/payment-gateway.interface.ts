/**
 * Payment Gateway Provider Interface
 *
 * Defines the contract for payment gateway providers (PayFast, future native partner, etc.)
 * This abstraction allows multiple payment providers to be supported seamlessly.
 */

export interface PaymentProvider {
  /** Provider name (e.g., 'payfast', 'native') */
  name: string

  /**
   * Generate payment URL for redirect
   * Creates a hosted payment page URL for the customer
   */
  createPaymentUrl(params: CreatePaymentParams): Promise<PaymentUrlResult>

  /**
   * Verify webhook signature
   * Ensures webhook came from genuine payment provider
   */
  verifyWebhook(payload: unknown, signature: string): Promise<boolean>

  /**
   * Process webhook notification
   * Handles payment status updates from provider
   */
  processWebhook(payload: unknown): Promise<WebhookResult>

  /**
   * Test connection
   * Validates credentials and connectivity
   */
  testConnection(): Promise<TestConnectionResult>

  /**
   * Process refund (optional - for Phase 3C)
   * Initiates a refund for a completed transaction
   */
  processRefund?(transactionId: string, amount: number): Promise<RefundResult>
}

/**
 * Parameters for creating a payment URL
 */
export interface CreatePaymentParams {
  /** Invoice ID from our database */
  invoiceId: string

  /** Human-readable invoice number (e.g., "INV-2026-0001") */
  invoiceNumber: string

  /** Amount in decimal format (e.g., 1250.50) */
  amount: number

  /** Currency code (e.g., "ZAR") */
  currency: string

  /** Customer email address */
  customerEmail: string

  /** Customer full name */
  customerName: string

  /** Description of items (e.g., "Invoice INV-2026-0001 for Services") */
  itemDescription: string

  /** URL to redirect after successful payment */
  returnUrl: string

  /** URL to redirect if payment cancelled */
  cancelUrl: string

  /** Webhook URL for payment notifications (ITN/IPN) */
  notifyUrl: string
}

/**
 * Result of payment URL creation
 */
export interface PaymentUrlResult {
  /** Full URL to redirect customer to */
  url: string

  /** Payment ID/reference for tracking */
  paymentId: string
}

/**
 * Result of webhook processing
 */
export interface WebhookResult {
  /** Whether webhook processing succeeded */
  success: boolean

  /** Invoice ID that was paid (if applicable) */
  invoiceId?: string

  /** External transaction ID from payment provider */
  transactionId?: string

  /** Payment status */
  status: 'completed' | 'failed' | 'pending' | 'cancelled'

  /** Error message if processing failed */
  error?: string

  /** Raw webhook payload for audit trail */
  webhookPayload?: Record<string, unknown>
}

/**
 * Result of connection test
 */
export interface TestConnectionResult {
  /** Whether connection test succeeded */
  success: boolean

  /** Error message if test failed */
  error?: string

  /** Additional details about the test */
  details?: string
}

/**
 * Result of refund processing (Phase 3C)
 */
export interface RefundResult {
  /** Whether refund was successful */
  success: boolean

  /** Refund transaction ID from provider */
  refundId?: string

  /** Error message if refund failed */
  error?: string
}
