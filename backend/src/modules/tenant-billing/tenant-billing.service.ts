import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import type {
  UpdateTenantBillingSettingsInput,
  TenantBillingSettingsResponse,
  BankDetails,
  UpdatePayfastSettingsInput,
  PayfastSettingsResponse,
} from './tenant-billing.schema.js'

/**
 * Convert database record to API response format
 */
function toSettingsResponse(settings: {
  id: string
  tenantId: string
  vatNumber: string | null
  companyRegistration: string | null
  taxExempt: boolean
  defaultTaxRate: { toNumber(): number } | number
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  bankBranchCode: string | null
  bankSwiftCode: string | null
  defaultPaymentTermsDays: number
  defaultInvoiceNotes: string | null
  defaultPaymentInstructions: string | null
  invoiceNumberPrefix: string
  invoiceNumberFormat: string
  invoiceNumberPadding: number
  nextInvoiceSequence: number
  overdueReminderEnabled: boolean
  overdueReminderDays: number[]
  createdAt: Date
  updatedAt: Date
}): TenantBillingSettingsResponse {
  return {
    id: settings.id,
    tenantId: settings.tenantId,
    vatNumber: settings.vatNumber,
    companyRegistration: settings.companyRegistration,
    taxExempt: settings.taxExempt,
    defaultTaxRate:
      typeof settings.defaultTaxRate === 'number' ? settings.defaultTaxRate : settings.defaultTaxRate.toNumber(),
    bankName: settings.bankName,
    bankAccountName: settings.bankAccountName,
    bankAccountNumber: settings.bankAccountNumber,
    bankBranchCode: settings.bankBranchCode,
    bankSwiftCode: settings.bankSwiftCode,
    defaultPaymentTermsDays: settings.defaultPaymentTermsDays,
    defaultInvoiceNotes: settings.defaultInvoiceNotes,
    defaultPaymentInstructions: settings.defaultPaymentInstructions,
    invoiceNumberPrefix: settings.invoiceNumberPrefix,
    invoiceNumberFormat: settings.invoiceNumberFormat as TenantBillingSettingsResponse['invoiceNumberFormat'],
    invoiceNumberPadding: settings.invoiceNumberPadding,
    nextInvoiceSequence: settings.nextInvoiceSequence,
    overdueReminderEnabled: settings.overdueReminderEnabled,
    overdueReminderDays: settings.overdueReminderDays,
    createdAt: settings.createdAt,
    updatedAt: settings.updatedAt,
  }
}

class TenantBillingService {
  /**
   * Get billing settings for current tenant
   * Creates default settings if none exist
   */
  async getSettings(request: FastifyRequest): Promise<TenantBillingSettingsResponse> {
    const tenantId = request.tenant!.id

    let settings = await prisma.tenantBillingSettings.findUnique({
      where: { tenantId },
    })

    // Auto-create default settings if none exist
    if (!settings) {
      settings = await prisma.tenantBillingSettings.create({
        data: { tenantId },
      })
      logger.info({ tenantId }, 'Created default tenant billing settings')
    }

    return toSettingsResponse(settings)
  }

  /**
   * Update billing settings for current tenant
   */
  async updateSettings(
    request: FastifyRequest,
    input: UpdateTenantBillingSettingsInput
  ): Promise<TenantBillingSettingsResponse> {
    const tenantId = request.tenant!.id

    // Upsert settings (create if not exists, update if exists)
    const settings = await prisma.tenantBillingSettings.upsert({
      where: { tenantId },
      create: {
        tenantId,
        ...input,
      },
      update: input,
    })

    logger.info({ tenantId, settingsId: settings.id }, 'Updated tenant billing settings')

    return toSettingsResponse(settings)
  }

  /**
   * Get bank details for PDF generation (if complete)
   * Returns null if bank details are incomplete
   */
  async getBankDetails(tenantId: string): Promise<BankDetails | null> {
    const settings = await prisma.tenantBillingSettings.findUnique({
      where: { tenantId },
      select: {
        bankName: true,
        bankAccountName: true,
        bankAccountNumber: true,
        bankBranchCode: true,
        bankSwiftCode: true,
      },
    })

    if (
      !settings ||
      !settings.bankName ||
      !settings.bankAccountName ||
      !settings.bankAccountNumber ||
      !settings.bankBranchCode
    ) {
      return null
    }

    return {
      bankName: settings.bankName,
      bankAccountName: settings.bankAccountName,
      bankAccountNumber: settings.bankAccountNumber,
      bankBranchCode: settings.bankBranchCode,
      bankSwiftCode: settings.bankSwiftCode ?? undefined,
    }
  }

  /**
   * Generate the next invoice number and increment the sequence
   * Uses atomic operation to prevent duplicates
   */
  async generateInvoiceNumber(tenantId: string): Promise<string> {
    // Atomic increment and fetch
    const settings = await prisma.tenantBillingSettings.update({
      where: { tenantId },
      data: {
        nextInvoiceSequence: { increment: 1 },
      },
      select: {
        invoiceNumberPrefix: true,
        invoiceNumberFormat: true,
        invoiceNumberPadding: true,
        nextInvoiceSequence: true,
      },
    })

    // The sequence we use is the one BEFORE the increment (current - 1)
    const sequence = settings.nextInvoiceSequence - 1
    const paddedSeq = String(sequence).padStart(settings.invoiceNumberPadding, '0')
    const year = new Date().getFullYear()

    switch (settings.invoiceNumberFormat) {
      case 'prefix_year_seq':
        return `${settings.invoiceNumberPrefix}-${year}-${paddedSeq}`
      case 'prefix_seq':
        return `${settings.invoiceNumberPrefix}-${paddedSeq}`
      case 'year_seq':
        return `${year}-${paddedSeq}`
      case 'seq_only':
        return paddedSeq
      default:
        return `${settings.invoiceNumberPrefix}-${year}-${paddedSeq}`
    }
  }

  /**
   * Ensure billing settings exist for tenant (used during invoice creation)
   * Creates default settings if none exist
   */
  async ensureSettingsExist(tenantId: string): Promise<void> {
    const exists = await prisma.tenantBillingSettings.findUnique({
      where: { tenantId },
      select: { id: true },
    })

    if (!exists) {
      await prisma.tenantBillingSettings.create({
        data: { tenantId },
      })
      logger.info({ tenantId }, 'Created default tenant billing settings')
    }
  }

  /**
   * Mask sensitive field - show only last 4 characters
   */
  private maskSensitiveField(value: string | null): string | null {
    if (!value) return null
    if (value.length <= 4) return '****'
    return '****' + value.slice(-4)
  }

  /**
   * Get PayFast settings for current tenant (masks sensitive fields)
   */
  async getPayfastSettings(request: FastifyRequest): Promise<PayfastSettingsResponse> {
    const tenantId = request.tenant!.id

    let settings = await prisma.tenantBillingSettings.findUnique({
      where: { tenantId },
      select: {
        payfastEnabled: true,
        payfastMerchantId: true,
        payfastMerchantKey: true,
        payfastPassphrase: true,
        payfastSandbox: true,
        payfastWebhookSecret: true,
      },
    })

    // Auto-create default settings if none exist
    if (!settings) {
      await this.ensureSettingsExist(tenantId)
      settings = {
        payfastEnabled: false,
        payfastMerchantId: null,
        payfastMerchantKey: null,
        payfastPassphrase: null,
        payfastSandbox: true,
        payfastWebhookSecret: null,
      }
    }

    // Construct webhook URL
    // API_BASE_URL should be set in production (e.g., https://api.zorahcrm.com)
    // For local development, defaults to localhost:4000
    const apiBaseUrl = process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 4000}`
    const webhookUrl = `${apiBaseUrl}/webhooks/payfast/itn`

    return {
      payfastEnabled: settings.payfastEnabled,
      payfastMerchantId: settings.payfastMerchantId,
      payfastMerchantKey: this.maskSensitiveField(settings.payfastMerchantKey),
      payfastPassphrase: this.maskSensitiveField(settings.payfastPassphrase),
      payfastSandbox: settings.payfastSandbox,
      payfastWebhookSecret: this.maskSensitiveField(settings.payfastWebhookSecret),
      webhookUrl,
    }
  }

  /**
   * Update PayFast settings for current tenant
   */
  async updatePayfastSettings(request: FastifyRequest, input: UpdatePayfastSettingsInput): Promise<void> {
    const tenantId = request.tenant!.id

    // Ensure settings exist first
    await this.ensureSettingsExist(tenantId)

    // Only update fields that are not masked
    // If a field comes in as masked (starts with ****), skip updating it
    const updateData: Record<string, unknown> = {}

    if (input.payfastEnabled !== undefined) {
      updateData.payfastEnabled = input.payfastEnabled
    }

    if (input.payfastMerchantId !== undefined) {
      updateData.payfastMerchantId = input.payfastMerchantId
    }

    if (input.payfastMerchantKey && !input.payfastMerchantKey.startsWith('****')) {
      updateData.payfastMerchantKey = input.payfastMerchantKey
    }

    if (input.payfastPassphrase && !input.payfastPassphrase.startsWith('****')) {
      updateData.payfastPassphrase = input.payfastPassphrase
    }

    if (input.payfastSandbox !== undefined) {
      updateData.payfastSandbox = input.payfastSandbox
    }

    if (input.payfastWebhookSecret && !input.payfastWebhookSecret.startsWith('****')) {
      updateData.payfastWebhookSecret = input.payfastWebhookSecret
    }

    await prisma.tenantBillingSettings.update({
      where: { tenantId },
      data: updateData,
    })

    logger.info({ tenantId }, 'Updated PayFast settings')
  }

  /**
   * Test PayFast connection
   */
  async testPayfastConnection(request: FastifyRequest): Promise<{ success: boolean; error?: string }> {
    const tenantId = request.tenant!.id

    const settings = await prisma.tenantBillingSettings.findUnique({
      where: { tenantId },
      select: {
        payfastEnabled: true,
        payfastMerchantId: true,
        payfastMerchantKey: true,
      },
    })

    if (!settings || !settings.payfastEnabled) {
      return {
        success: false,
        error: 'PayFast is not enabled',
      }
    }

    if (!settings.payfastMerchantId || !settings.payfastMerchantKey) {
      return {
        success: false,
        error: 'PayFast credentials are incomplete',
      }
    }

    // For now, just validate that credentials exist
    // In a real implementation, you might ping PayFast API to verify
    return {
      success: true,
    }
  }
}

export const tenantBillingService = new TenantBillingService()
