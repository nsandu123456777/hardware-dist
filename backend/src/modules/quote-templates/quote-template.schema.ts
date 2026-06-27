import { z } from 'zod'
import type { PaginationMeta } from '../../utils/pagination.js'
import { PDF_FONT_FAMILIES, DEFAULT_PDF_FONT } from '../../config/pdf-fonts.js'

// PDF layout options
export const pdfLayouts = ['standard', 'modern', 'minimal'] as const
export type PDFLayout = (typeof pdfLayouts)[number]

// ApplicableTo options - determines which document types can use this template
export const applicableToOptions = ['QUOTE', 'INVOICE', 'BOTH'] as const
export type ApplicableTo = (typeof applicableToOptions)[number]

// PDF font options (re-export from config)
export const pdfFonts = PDF_FONT_FAMILIES
export type PDFFont = (typeof pdfFonts)[number]

// Hex color validation
const hexColorSchema = z
  .string()
  .regex(/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/, 'Invalid hex color')
  .optional()
  .nullable()

// Branding schema for template
export const templateBrandingSchema = z.object({
  logo: z.string().url().optional().nullable(),
  primaryColor: hexColorSchema,
  accentColor: hexColorSchema,
  fontFamily: z.enum(pdfFonts).optional().default(DEFAULT_PDF_FONT),
  companyNameOverride: z.string().max(200).optional().nullable(),
  headerText: z.string().max(500).optional().nullable(),
  footerText: z.string().max(500).optional().nullable(),
  showPageNumbers: z.boolean().optional().default(true),
  showCompanyAddress: z.boolean().optional().default(true),
  showWebsite: z.boolean().optional().default(true),
})

export type TemplateBranding = z.infer<typeof templateBrandingSchema>

// Default line item template schema
export const lineItemTemplateSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  description: z.string().min(1, 'Description is required').max(500),
  quantity: z.number().min(0.01).default(1),
  unitPrice: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).max(100).default(0),
  taxRate: z.coerce.number().min(0).max(100).default(15),
})

export type LineItemTemplate = z.infer<typeof lineItemTemplateSchema>

// Create quote template schema
export const createQuoteTemplateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional().nullable(),
  applicableTo: z.enum(applicableToOptions).optional().default('BOTH'),
  isDefault: z.boolean().optional().default(false),
  pdfLayout: z.enum(pdfLayouts).optional().default('standard'),
  branding: templateBrandingSchema.optional().default({}),
  defaultTerms: z.string().max(5000).optional().nullable(),
  defaultNotes: z.string().max(2000).optional().nullable(),
  defaultValidityDays: z.number().int().min(1).max(365).optional().default(30),
  defaultCurrency: z.string().max(3).optional().default('ZAR'),
  defaultTaxRate: z.coerce.number().min(0).max(100).optional().default(15),
  defaultDiscount: z.coerce.number().min(0).optional().default(0),
  defaultLineItems: z.array(lineItemTemplateSchema).optional().default([]),
  paymentInstructions: z.string().max(2000).optional().nullable(),
})

export type CreateQuoteTemplateInput = z.infer<typeof createQuoteTemplateSchema>

// Update quote template schema
export const updateQuoteTemplateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  applicableTo: z.enum(applicableToOptions).optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
  pdfLayout: z.enum(pdfLayouts).optional(),
  branding: templateBrandingSchema.optional(),
  defaultTerms: z.string().max(5000).optional().nullable(),
  defaultNotes: z.string().max(2000).optional().nullable(),
  defaultValidityDays: z.number().int().min(1).max(365).optional(),
  defaultCurrency: z.string().max(3).optional(),
  defaultTaxRate: z.coerce.number().min(0).max(100).optional(),
  defaultDiscount: z.coerce.number().min(0).optional(),
  defaultLineItems: z.array(lineItemTemplateSchema).optional(),
  paymentInstructions: z.string().max(2000).optional().nullable(),
})

export type UpdateQuoteTemplateInput = z.infer<typeof updateQuoteTemplateSchema>

// List query schema
export const listQuoteTemplatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().max(200).optional(),
  isActive: z
    .string()
    .transform((val) => val === 'true')
    .optional(),
  applicableTo: z.enum(applicableToOptions).optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt', 'usageCount']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
})

export type ListQuoteTemplatesQuery = z.infer<typeof listQuoteTemplatesQuerySchema>

// Duplicate template schema
export const duplicateTemplateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
})

export type DuplicateTemplateInput = z.infer<typeof duplicateTemplateSchema>

// Response types
export interface QuoteTemplateResponse {
  id: string
  name: string
  description: string | null
  applicableTo: ApplicableTo
  isDefault: boolean
  isActive: boolean
  pdfLayout: PDFLayout
  branding: TemplateBranding
  defaultTerms: string | null
  defaultNotes: string | null
  defaultValidityDays: number
  defaultCurrency: string
  defaultTaxRate: number
  defaultDiscount: number
  defaultLineItems: LineItemTemplate[]
  paymentInstructions: string | null
  usageCount: number
  createdBy: string
  createdAt: Date
  updatedAt: Date
  creator?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface ListQuoteTemplatesResponse {
  templates: QuoteTemplateResponse[]
  pagination: PaginationMeta
}

// Preview PDF schema - accepts template settings to generate a sample PDF
export const previewPDFSchema = z.object({
  pdfLayout: z.enum(pdfLayouts).optional().default('standard'),
  branding: templateBrandingSchema.optional().default({}),
  defaultTerms: z.string().max(5000).optional().nullable(),
  defaultNotes: z.string().max(2000).optional().nullable(),
  defaultValidityDays: z.number().int().min(1).max(365).optional().default(30),
  defaultCurrency: z.string().max(3).optional().default('ZAR'),
  defaultTaxRate: z.coerce.number().min(0).max(100).optional().default(15),
  defaultDiscount: z.coerce.number().min(0).optional().default(0),
  defaultLineItems: z.array(lineItemTemplateSchema).optional().default([]),
  paymentInstructions: z.string().max(2000).optional().nullable(),
})

export type PreviewPDFInput = z.infer<typeof previewPDFSchema>

// Set default template schema
export const setDefaultTemplateSchema = z.object({
  templateId: z.string().uuid().nullable(),
})

export type SetDefaultTemplateInput = z.infer<typeof setDefaultTemplateSchema>

// Tenant defaults response type
export interface TenantDefaultsResponse {
  quoteDefault: QuoteTemplateResponse | null
  invoiceDefault: QuoteTemplateResponse | null
}
