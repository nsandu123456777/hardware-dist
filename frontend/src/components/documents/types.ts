/**
 * Document Builder Types
 *
 * Shared types for the document builder components used by both
 * Quote and Invoice builders.
 *
 * @module components/documents/types
 */

import type { ReactNode } from 'react'
import type { QuoteTemplate } from '@/hooks/api/useQuoteTemplates'
import type { PDFFont } from '@/types/branding'

// ============================================
// Document Types
// ============================================

export type DocumentType = 'quote' | 'invoice' | 'template'

export type PreviewTab = 'pdf' | 'web'

export type PDFLayout = 'standard' | 'modern' | 'minimal'

// ============================================
// Preview Data Types
// ============================================

export interface PreviewLineItem {
  description: string
  quantity: number
  unitPrice: number
  discount?: number
  discountAmount?: number
  taxRate?: number
}

export interface PreviewTenantData {
  companyName?: string
  address?: string
  website?: string
  logo?: string
  phone?: string
  email?: string
}

export interface PreviewClientData {
  name?: string
  email?: string
  address?: string
  company?: string
}

export interface DocumentPreviewData {
  // Document info
  documentNumber?: string
  issueDate?: string
  dueDate?: string // invoice
  validUntil?: string // quote

  // Client
  client?: PreviewClientData

  // Line items
  lineItems: PreviewLineItem[]

  // Totals
  subtotal: number
  taxAmount: number
  discountAmount: number
  total: number

  // Content
  notes?: string
  terms?: string
  paymentInstructions?: string

  // Currency
  currency: string
}

// ============================================
// Branding Types
// ============================================

export interface DocumentBranding {
  logo?: string | null
  primaryColor?: string | null
  accentColor?: string | null
  fontFamily?: PDFFont
  headerText?: string | null
  footerText?: string | null
  companyNameOverride?: string | null
  showPageNumbers?: boolean
  showCompanyAddress?: boolean
  showWebsite?: boolean
}

// ============================================
// Component Props Types
// ============================================

export interface DocumentBuilderLayoutProps {
  /** Document type for context */
  documentType: DocumentType

  /** Page title */
  title: string

  /** Page description */
  description?: string

  /** Back navigation handler */
  onBack: () => void

  /** Action buttons (Save, Send, etc.) */
  actions: ReactNode

  /** Template selector component */
  templateSelector?: ReactNode

  /** Preview panel content */
  previewContent: ReactNode

  /** Whether to show preview panel */
  showPreview?: boolean

  /** Handler to toggle preview visibility */
  onTogglePreview?: () => void

  /** Form content */
  children: ReactNode

  /** Whether the form is in a saving state */
  isSaving?: boolean
}

export interface DocumentPreviewPanelProps {
  /** Document type */
  documentType: DocumentType

  /** Preview data */
  previewData: DocumentPreviewData

  /** PDF layout style */
  layout?: PDFLayout

  /** Branding configuration */
  branding?: DocumentBranding

  /** Tenant data */
  tenant?: PreviewTenantData

  /** Active preview tab */
  activeTab?: PreviewTab

  /** Tab change handler */
  onTabChange?: (tab: PreviewTab) => void

  /** Hide preview panel handler */
  onHidePreview?: () => void

  /** Download PDF handler */
  onDownloadPDF?: () => void

  /** Whether PDF download is loading */
  isDownloading?: boolean
}

export interface LineItemsWithSummaryProps {
  /** Line items editor component */
  children: ReactNode

  /** Subtotal before tax */
  subtotal: number

  /** Tax amount */
  taxAmount: number

  /** Discount amount */
  discountAmount: number

  /** Total including tax */
  total: number

  /** Currency code */
  currency?: string

  /** Tax rate percentage for display */
  taxRate?: number

  /** Additional content below totals (notes, terms) */
  additionalContent?: ReactNode
}

export interface TemplateSelectorProps {
  /** Available templates */
  templates: QuoteTemplate[]

  /** Currently selected template ID */
  selectedTemplateId: string | null

  /** Whether templates are loading */
  isLoading?: boolean

  /** Template selection handler */
  onSelectTemplate: (template: QuoteTemplate) => void

  /** Clear template handler */
  onClearTemplate: () => void

  /** Display variant */
  variant?: 'dropdown' | 'button'

  /** Whether selector is disabled */
  disabled?: boolean
}

export interface TemplateAppliedBannerProps {
  /** Applied template */
  template: {
    id: string
    name: string
    description?: string | null
    primaryColor?: string | null
  }

  /** Change template handler */
  onChangeTemplate: () => void

  /** Clear template handler */
  onClearTemplate: () => void
}

export interface PreviewTabsProps {
  /** Active tab */
  activeTab: PreviewTab

  /** Tab change handler */
  onTabChange: (tab: PreviewTab) => void

  /** Document type for labels */
  documentType: DocumentType
}

// ============================================
// Hook Types
// ============================================

export interface UseDocumentPreviewOptions {
  /** Storage key for persistence */
  storageKey?: string

  /** Default preview visibility */
  defaultShowPreview?: boolean
}

export interface UseDocumentPreviewReturn {
  /** Whether preview is visible */
  showPreview: boolean

  /** Toggle preview visibility */
  togglePreview: () => void

  /** Set preview visibility */
  setShowPreview: (show: boolean) => void

  /** Active preview tab */
  activeTab: PreviewTab

  /** Set active tab */
  setActiveTab: (tab: PreviewTab) => void

  /** Whether fullscreen modal is open */
  isFullscreen: boolean

  /** Open fullscreen modal */
  openFullscreen: () => void

  /** Close fullscreen modal */
  closeFullscreen: () => void
}

// ============================================
// Constants
// ============================================

export const DEFAULT_BRANDING: DocumentBranding = {
  primaryColor: '#1f8a4c',
  accentColor: null,
  fontFamily: 'Inter',
  showPageNumbers: true,
  showCompanyAddress: true,
  showWebsite: true,
}

export const DEFAULT_PREVIEW_DATA: DocumentPreviewData = {
  lineItems: [],
  subtotal: 0,
  taxAmount: 0,
  discountAmount: 0,
  total: 0,
  currency: 'ZAR',
}

export const PREVIEW_DEBOUNCE_MS = 300
