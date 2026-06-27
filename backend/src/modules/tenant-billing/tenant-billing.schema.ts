import { z } from 'zod'
import type { InvoiceNumberFormat } from '../../generated/prisma/client.js'

// ============================================
// Input Schemas
// ============================================

export const updateTenantBillingSettingsSchema = z.object({
  // Legal/Tax Information
  vatNumber: z.string().max(50).nullish(),
  companyRegistration: z.string().max(100).nullish(),
  taxExempt: z.boolean().optional(),
  defaultTaxRate: z.number().min(0).max(100).optional(), // VAT rate (e.g., 15 for 15%)

  // Primary Bank Account
  bankName: z.string().max(100).nullish(),
  bankAccountName: z.string().max(200).nullish(),
  bankAccountNumber: z.string().max(50).nullish(),
  bankBranchCode: z.string().max(20).nullish(),
  bankSwiftCode: z.string().max(20).nullish(),

  // Invoice Defaults
  defaultPaymentTermsDays: z.number().int().min(0).max(365).optional(),
  defaultInvoiceNotes: z.string().nullish(),
  defaultPaymentInstructions: z.string().nullish(),

  // Invoice Numbering
  invoiceNumberPrefix: z.string().max(20).optional(),
  invoiceNumberFormat: z.enum(['prefix_year_seq', 'prefix_seq', 'year_seq', 'seq_only']).optional(),
  invoiceNumberPadding: z.number().int().min(1).max(10).optional(),
  // Note: nextInvoiceSequence is not directly settable - managed by system

  // Overdue Settings
  overdueReminderEnabled: z.boolean().optional(),
  overdueReminderDays: z.array(z.number().int().min(1).max(365)).max(10).optional(),
})

// ============================================
// PayFast Settings Schemas
// ============================================

export const updatePayfastSettingsSchema = z.object({
  payfastEnabled: z.boolean().optional(),
  payfastMerchantId: z.string().max(100).nullish(),
  payfastMerchantKey: z.string().max(100).nullish(),
  payfastPassphrase: z.string().max(100).nullish(),
  payfastSandbox: z.boolean().optional(),
  payfastWebhookSecret: z.string().max(100).nullish(),
})

export type UpdatePayfastSettingsInput = z.infer<typeof updatePayfastSettingsSchema>

export type UpdateTenantBillingSettingsInput = z.infer<typeof updateTenantBillingSettingsSchema>

// ============================================
// Response Types
// ============================================

export interface TenantBillingSettingsResponse {
  id: string
  tenantId: string

  // Legal/Tax Information
  vatNumber: string | null
  companyRegistration: string | null
  taxExempt: boolean
  defaultTaxRate: number

  // Primary Bank Account
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  bankBranchCode: string | null
  bankSwiftCode: string | null

  // Invoice Defaults
  defaultPaymentTermsDays: number
  defaultInvoiceNotes: string | null
  defaultPaymentInstructions: string | null

  // Invoice Numbering
  invoiceNumberPrefix: string
  invoiceNumberFormat: InvoiceNumberFormat
  invoiceNumberPadding: number
  nextInvoiceSequence: number

  // Overdue Settings
  overdueReminderEnabled: boolean
  overdueReminderDays: number[]

  // Audit
  createdAt: Date
  updatedAt: Date
}

// Bank details subset for PDF/display
export interface BankDetails {
  bankName: string
  bankAccountName: string
  bankAccountNumber: string
  bankBranchCode: string
  bankSwiftCode?: string
}

// PayFast settings response (masks sensitive fields)
export interface PayfastSettingsResponse {
  payfastEnabled: boolean
  payfastMerchantId: string | null
  payfastMerchantKey: string | null // Will be masked in service layer
  payfastPassphrase: string | null // Will be masked in service layer
  payfastSandbox: boolean
  payfastWebhookSecret: string | null // Will be masked in service layer
  webhookUrl: string // Computed field
}
