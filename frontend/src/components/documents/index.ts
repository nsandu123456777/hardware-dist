/**
 * Document Components
 *
 * Shared components for building and previewing quotes and invoices.
 *
 * @module components/documents
 */

// Status icons (existing)
export { QUOTE_STATUS_ICONS, INVOICE_STATUS_ICONS } from './statusIcons'

// Builder components
export { DocumentBuilderLayout, TemplateSelector, LineItemsWithSummary } from './builder'

// Preview components
export { DocumentPreviewPanel, DocumentPDFPreview, DocumentWebPreview, PreviewTabs } from './preview'

// Types
export type {
  DocumentType,
  PreviewTab,
  PDFLayout,
  PreviewLineItem,
  PreviewTenantData,
  PreviewClientData,
  DocumentPreviewData,
  DocumentBranding,
  DocumentBuilderLayoutProps,
  DocumentPreviewPanelProps,
  LineItemsWithSummaryProps,
  TemplateSelectorProps,
  PreviewTabsProps,
  UseDocumentPreviewOptions,
  UseDocumentPreviewReturn,
} from './types'

// Constants
export { DEFAULT_BRANDING, DEFAULT_PREVIEW_DATA, PREVIEW_DEBOUNCE_MS } from './types'
