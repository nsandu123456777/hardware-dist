/**
 * Quote-related components
 *
 * @module components/quotes
 */

export { FontSelector, type FontSelectorProps } from './FontSelector'
export { QuotePDFPreview } from './QuotePDFPreview'
export { QuotePreviewModal, type QuotePreviewModalProps } from './QuotePreviewModal'
export { QuoteLineItemsTable, type QuoteLineItemsTableProps } from './QuoteLineItemsTable'
export { QuoteClientSection, type QuoteClientSectionProps } from './QuoteClientSection'
export { QuoteNotesTerms, type QuoteNotesTermsProps } from './QuoteNotesTerms'
export { AutomotiveQuoteLineItemsEditor } from './AutomotiveQuoteLineItemsEditor'
export { QuoteSummaryCard, type QuoteSummaryCardProps } from './QuoteSummaryCard'
export {
  PriceBreakdownPopover,
  hasValidBreakdown,
  parseCalculationBreakdown,
  type PriceBreakdownPopoverProps,
  type ValidatedBreakdown,
} from './PriceBreakdownPopover'
export type {
  PDFLayout,
  QuoteBranding,
  QuoteContent,
  PreviewLineItem,
  PreviewTenantData,
  QuotePDFPreviewProps,
} from './types'
export {
  DEFAULT_BRANDING,
  DEFAULT_CONTENT,
  PLACEHOLDER_TENANT,
  PDF_LAYOUT_CONFIG,
  PDF_LAYOUTS,
  calculateSubtotal,
  calculateTotalDiscount,
} from './types'

// Detail page components
export { QuoteHeader, QuoteCustomerCard, QuoteLineItemsDisplay, QuoteNotesDisplay, QuoteDetailsCard } from './detail'
