/**
 * Unified Branding Type System
 *
 * This module provides a single source of truth for all branding-related types
 * across the application. Previously, branding types were duplicated across
 * 6+ files with inconsistent field names and nullability.
 *
 * Architecture:
 * - BaseBranding: Core fields shared by all contexts (colors, logo)
 * - DocumentBranding: For PDFs like quotes/invoices (adds header/footer, display options)
 * - PublicBranding: Minimal set for public-facing pages
 *
 * Note: Email branding is defined separately in types/email-template.ts because
 * it uses `logoUrl` instead of `logo` for backward compatibility.
 *
 * @module types/branding
 */

// ============================================
// Font Types
// ============================================

/**
 * Available PDF font families.
 * Curated library of professionally-vetted fonts for PDF generation.
 * All fonts are licensed under SIL OFL 1.1 for commercial use.
 */
export const PDF_FONT_FAMILIES = [
  'Inter',
  'Open Sans',
  'Roboto',
  'Lato',
  'Libre Baskerville',
  'Merriweather',
  'Source Serif Pro',
  'Oswald',
] as const

export type PDFFont = (typeof PDF_FONT_FAMILIES)[number]

/**
 * Default font for new templates
 */
export const DEFAULT_PDF_FONT: PDFFont = 'Inter'

/**
 * Font category for UI grouping
 */
export type FontCategory = 'sans-serif' | 'serif' | 'display'

/**
 * Font metadata for UI display
 */
export interface FontInfo {
  name: PDFFont
  category: FontCategory
  description: string
}

/**
 * Font registry for UI display
 */
export const PDF_FONTS: FontInfo[] = [
  { name: 'Inter', category: 'sans-serif', description: 'Modern, highly legible sans-serif' },
  { name: 'Open Sans', category: 'sans-serif', description: 'Professional, humanist sans-serif' },
  { name: 'Roboto', category: 'sans-serif', description: 'Clean, geometric sans-serif' },
  { name: 'Lato', category: 'sans-serif', description: 'Friendly, corporate sans-serif' },
  { name: 'Libre Baskerville', category: 'serif', description: 'Traditional, authoritative serif' },
  { name: 'Merriweather', category: 'serif', description: 'Readable, balanced serif' },
  { name: 'Source Serif Pro', category: 'serif', description: 'Editorial, elegant serif' },
  { name: 'Oswald', category: 'display', description: 'Bold, condensed display font' },
]

/**
 * Get fonts grouped by category for UI display
 */
export function getFontsByCategory(): Record<FontCategory, FontInfo[]> {
  return {
    'sans-serif': PDF_FONTS.filter((f) => f.category === 'sans-serif'),
    serif: PDF_FONTS.filter((f) => f.category === 'serif'),
    display: PDF_FONTS.filter((f) => f.category === 'display'),
  }
}

// ============================================
// Base Types
// ============================================

/**
 * Core branding fields shared across all contexts.
 * These are the fundamental visual identity elements.
 */
export interface BaseBranding {
  /** Primary brand color (hex, e.g., "#1f8a4c") */
  primaryColor?: string | null
  /** Secondary/accent brand color (hex) */
  accentColor?: string | null
  /** Company logo URL */
  logo?: string | null
}

// ============================================
// Document Branding (Quotes, Invoices)
// ============================================

/**
 * Branding configuration for document templates (quotes, invoices, proposals).
 * Extends base branding with document-specific options like headers, footers,
 * and display toggles for company information.
 */
export interface DocumentBranding extends BaseBranding {
  /** Font family for PDF generation */
  fontFamily?: PDFFont
  /** Custom header text displayed at top of document */
  headerText?: string | null
  /** Custom footer text displayed at bottom of document */
  footerText?: string | null
  /** Override the tenant's company name for this template */
  companyNameOverride?: string | null
  /** Show page numbers in document footer */
  showPageNumbers?: boolean
  /** Show company address in document header */
  showCompanyAddress?: boolean
  /** Show company website in document header */
  showWebsite?: boolean
}

/**
 * Alias for backward compatibility with existing quote components.
 * New code should use DocumentBranding directly.
 */
export type QuoteBranding = DocumentBranding

/**
 * Alias for backward compatibility with existing template hooks.
 * New code should use DocumentBranding directly.
 */
export type TemplateBranding = DocumentBranding

/**
 * Alias for API types compatibility.
 * New code should use DocumentBranding directly.
 */
export type QuoteTemplateBranding = DocumentBranding

// ============================================
// Public Page Branding
// ============================================

/**
 * Minimal branding for public-facing pages (booking pages, public quotes).
 * Only includes the essential visual elements needed for brand consistency.
 * Uses BaseBranding directly since no additional fields are needed.
 */
export type PublicBranding = BaseBranding

/**
 * Alias for backward compatibility with test drive booking.
 * New code should use PublicBranding directly.
 */
export type PublicTestDriveBranding = PublicBranding

/**
 * Alias for backward compatibility with tenant booking page.
 * New code should use PublicBranding directly.
 */
export type TenantBranding = PublicBranding

// ============================================
// Default Values
// ============================================

/**
 * Default branding values used when no branding is configured.
 * Uses empty strings for text fields (easier to check than null in templates)
 */
export const DEFAULT_BRANDING: DocumentBranding = {
  primaryColor: '#1f8a4c',
  accentColor: '#10b981',
  logo: '',
  fontFamily: DEFAULT_PDF_FONT,
  headerText: '',
  footerText: '',
  companyNameOverride: '',
  showPageNumbers: true,
  showCompanyAddress: true,
  showWebsite: true,
}

// Note: DEFAULT_EMAIL_BRANDING is defined in components/email-templates/types.ts
// to avoid circular dependencies, since email templates use logoUrl (not logo)
