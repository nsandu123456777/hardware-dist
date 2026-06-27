/**
 * Type definitions for quote-related components.
 *
 * @module components/quotes/types
 */

// Re-export branding types from centralized location
export type { QuoteBranding, DocumentBranding } from '@/types/branding'
export { DEFAULT_BRANDING } from '@/types/branding'

/**
 * PDF layout styles matching backend pdf.service.ts
 */
export type PDFLayout = 'standard' | 'modern' | 'minimal'

/**
 * Content configuration for quote templates
 */
export interface QuoteContent {
  /** Default terms and conditions */
  terms?: string
  /** Default notes */
  notes?: string
  /** Default validity period in days */
  validityDays?: number
  /** Default currency code */
  currency?: string
  /** Default tax rate percentage */
  taxRate?: number
  /** Default discount percentage */
  discount?: number
  /** Payment instructions */
  paymentInstructions?: string
}

/**
 * Line item structure for preview
 */
export interface PreviewLineItem {
  /** Item description */
  description: string
  /** Quantity */
  quantity: number
  /** Unit price */
  unitPrice: number
  /** Discount percentage (optional) */
  discount?: number
  /** Tax rate percentage (optional, defaults to template/content taxRate) */
  taxRate?: number
}

/**
 * Tenant data for preview (subset of full Tenant interface)
 * Used to display real company information instead of placeholders
 */
export interface PreviewTenantData {
  /** Company/organization name */
  companyName?: string | null
  /** Physical address */
  address?: string | null
  /** Website URL */
  website?: string | null
  /** Company phone */
  phone?: string | null
  /** Logo URL (fallback if not set in branding) */
  logo?: string | null
}

// Import QuoteBranding for use in props interface
import type { QuoteBranding } from '@/types/branding'

/**
 * Props for the QuotePDFPreview component
 */
export interface QuotePDFPreviewProps {
  /** PDF layout style */
  layout: PDFLayout
  /** Branding configuration */
  branding?: QuoteBranding
  /** Content configuration */
  content?: QuoteContent
  /** Line items to display */
  lineItems?: PreviewLineItem[]
  /** Tenant data for real company info (optional, uses placeholders if not provided) */
  tenant?: PreviewTenantData
  /** Additional CSS classes */
  className?: string
}

/**
 * Default content values
 */
export const DEFAULT_CONTENT: Required<QuoteContent> = {
  terms: '',
  notes: '',
  validityDays: 30,
  currency: 'ZAR',
  taxRate: 15,
  discount: 0,
  paymentInstructions: '',
}

/**
 * Placeholder tenant data used when real tenant data is not provided.
 * Used by QuotePDFPreview and QuotePreviewModal.
 */
export const PLACEHOLDER_TENANT: Required<PreviewTenantData> = {
  companyName: 'Your Company',
  address: '123 Business Street, City, 0000',
  website: 'www.yourcompany.com',
  phone: '+27 11 000 0000',
  logo: null,
}

/**
 * PDF layout configuration with labels and descriptions.
 * Used by QuoteTemplates and QuoteTemplateBuilder for display.
 */
export const PDF_LAYOUT_CONFIG: Record<PDFLayout, { label: string; description: string }> = {
  standard: { label: 'Standard', description: 'Clean, professional layout' },
  modern: { label: 'Modern', description: 'Contemporary with accent colors' },
  minimal: { label: 'Minimal', description: 'Elegant and understated' },
}

/**
 * PDF layouts as an array for Select components.
 * Derived from PDF_LAYOUT_CONFIG for consistency.
 */
export const PDF_LAYOUTS: { value: PDFLayout; label: string; description: string }[] = (
  Object.entries(PDF_LAYOUT_CONFIG) as [PDFLayout, { label: string; description: string }][]
).map(([value, config]) => ({
  value,
  label: config.label,
  description: config.description,
}))

// ============================================
// Calculation Utilities
// ============================================

/**
 * Calculate subtotal from line items (after line-level discounts, before tax).
 * Shared utility used by QuotePDFPreview and QuotePreviewModal.
 */
export function calculateSubtotal(items: PreviewLineItem[]): number {
  return items.reduce((sum, item) => {
    const itemTotal = item.quantity * item.unitPrice
    const discountAmount = item.discount ? itemTotal * (item.discount / 100) : 0
    return sum + (itemTotal - discountAmount)
  }, 0)
}

/**
 * Calculate total discount amount from line items.
 * Shared utility used by QuotePDFPreview and QuotePreviewModal.
 */
export function calculateTotalDiscount(items: PreviewLineItem[]): number {
  return items.reduce((sum, item) => {
    const itemTotal = item.quantity * item.unitPrice
    return sum + (item.discount ? itemTotal * (item.discount / 100) : 0)
  }, 0)
}
