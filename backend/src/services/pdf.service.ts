/**
 * PDF Generation Service
 *
 * Generates professional PDF documents for quotes using pdfkit.
 * Follows the established service patterns in the codebase.
 *
 * Features:
 * - Multiple layout styles (standard, modern, minimal)
 * - Company branding support (logo, colors, custom text)
 * - Template branding overrides
 * - Proper currency formatting for ZAR
 * - Line items with automatic totals
 * - Terms and conditions section
 *
 * Usage:
 *   import { generateQuotePDF } from '../services/pdf.service.js';
 *   const pdfBuffer = await generateQuotePDF({ quote, tenant, template });
 */

import PDFDocument from 'pdfkit'
import { logger } from '../utils/logger.js'
import { PDF_FONTS, DEFAULT_PDF_FONT, getFontPaths, isValidFont, type PDFFont } from '../config/pdf-fonts.js'

// ============================================
// Logo Fetching
// ============================================

/** Cache for fetched logo buffers to avoid re-fetching during a single PDF generation */
const logoCache = new Map<string, Buffer | null>()

/**
 * Fetch a logo image from URL and return as Buffer for pdfkit.
 * Returns null if fetch fails (PDF will render without logo).
 *
 * @param url - Logo URL (typically from Supabase storage)
 * @param timeoutMs - Request timeout in milliseconds (default: 5000)
 * @returns Buffer containing image data, or null if unavailable
 */
async function fetchLogoBuffer(url: string | null | undefined, timeoutMs = 5000): Promise<Buffer | null> {
  if (!url) return null

  // Check cache first
  if (logoCache.has(url)) {
    return logoCache.get(url) || null
  }

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'image/*',
      },
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      logger.warn({ url, status: response.status }, 'Failed to fetch logo for PDF')
      logoCache.set(url, null)
      return null
    }

    const contentType = response.headers.get('content-type') || ''
    if (!contentType.startsWith('image/')) {
      logger.warn({ url, contentType }, 'Logo URL did not return an image')
      logoCache.set(url, null)
      return null
    }

    const arrayBuffer = await response.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Validate minimum size (avoid empty/corrupt images)
    if (buffer.length < 100) {
      logger.warn({ url, size: buffer.length }, 'Logo image too small, likely corrupt')
      logoCache.set(url, null)
      return null
    }

    logoCache.set(url, buffer)
    return buffer
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      logger.warn({ url }, 'Logo fetch timed out')
    } else {
      logger.warn({ url, error: error instanceof Error ? error.message : 'Unknown error' }, 'Error fetching logo')
    }
    logoCache.set(url, null)
    return null
  }
}

/**
 * Clear the logo cache. Called at the start of PDF generation
 * to ensure fresh data for each request.
 */
function clearLogoCache(): void {
  logoCache.clear()
}

// ============================================
// Types
// ============================================

/**
 * PDF Layout style
 */
export type PDFLayout = 'standard' | 'modern' | 'minimal'

/**
 * Template branding overrides
 */
export interface TemplateBranding {
  logo?: string | null
  primaryColor?: string | null
  accentColor?: string | null
  fontFamily?: PDFFont
  companyNameOverride?: string | null
  headerText?: string | null
  footerText?: string | null
  showPageNumbers?: boolean
  showCompanyAddress?: boolean
  showWebsite?: boolean
}

/**
 * Template data for PDF customization
 */
export interface PDFTemplateData {
  pdfLayout: PDFLayout
  branding: TemplateBranding
  paymentInstructions?: string | null
}

/**
 * Line item data for PDF generation
 */
export interface PDFLineItem {
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  total: number
  product?: {
    name: string
    sku: string | null
  } | null
}

/**
 * Quote data for PDF generation
 */
export interface PDFQuoteData {
  id: string
  quoteNumber: string
  status: string
  validUntil: Date | null
  subtotal: number
  taxAmount: number
  discount: number
  total: number
  currency: string
  terms: string | null
  notes: string | null
  createdAt: Date
  deal?: { id: string; name: string } | null
  company?: { id: string; name: string } | null
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  } | null
  lineItems: PDFLineItem[]
}

/**
 * Tenant/company branding data for PDF header
 */
export interface PDFTenantData {
  companyName: string | null
  name: string
  physicalAddress: string | null
  website: string | null
  branding?: {
    logo?: string | null
    primaryColor?: string | null
  }
}

/**
 * Invoice data for PDF generation
 */
export interface PDFInvoiceData {
  id: string
  invoiceNumber: string
  status: string
  issueDate: Date
  dueDate: Date
  subtotal: number
  taxAmount: number
  discount: number
  total: number
  amountPaid: number
  amountDue: number
  currency: string
  terms: string | null
  notes: string | null
  paymentInstructions: string | null
  createdAt: Date
  company?: { id: string; name: string } | null
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  lineItems: PDFLineItem[]
}

/**
 * Result of PDF generation
 */
export interface GeneratePDFResult {
  buffer: Buffer
  filename: string
  contentType: 'application/pdf'
  size: number
}

// ============================================
// Constants
// ============================================

const COLORS = {
  primary: '#1f8a4c', // Zorah green - can be overridden by tenant branding
  black: '#000000',
  darkGray: '#333333',
  gray: '#666666',
  lightGray: '#999999',
  border: '#e5e5e5',
  white: '#ffffff',
}

/**
 * Font names registered in the document.
 * These are populated by registerFonts() based on template settings.
 */
let FONTS = {
  regular: 'Helvetica',
  bold: 'Helvetica-Bold',
}

/**
 * Register custom fonts for a PDF document based on template branding.
 * Falls back to built-in Helvetica if font not found or on error.
 *
 * @param doc - PDFKit document instance
 * @param template - Template data with branding settings
 */
function registerFonts(doc: InstanceType<typeof PDFDocument>, template?: PDFTemplateData): void {
  const fontFamily = template?.branding?.fontFamily || DEFAULT_PDF_FONT

  // Validate font family
  if (!isValidFont(fontFamily)) {
    logger.warn({ fontFamily }, 'Invalid font family, falling back to Helvetica')
    FONTS = { regular: 'Helvetica', bold: 'Helvetica-Bold' }
    return
  }

  try {
    const fontPaths = getFontPaths(fontFamily)

    // Check if paths are built-in fonts (Helvetica fallback)
    if (fontPaths.regular === 'Helvetica') {
      FONTS = { regular: 'Helvetica', bold: 'Helvetica-Bold' }
      return
    }

    // Register the fonts with PDFKit
    const fontConfig = PDF_FONTS[fontFamily]
    if (fontConfig) {
      // Register regular weight
      doc.registerFont(`${fontFamily}-Regular`, fontConfig.weights.Regular.path)

      // Register bold weight
      doc.registerFont(`${fontFamily}-Bold`, fontConfig.weights.Bold.path)

      // Update FONTS to use registered names
      FONTS = {
        regular: `${fontFamily}-Regular`,
        bold: `${fontFamily}-Bold`,
      }

      logger.debug({ fontFamily }, 'Custom fonts registered for PDF')
    }
  } catch (error) {
    logger.warn(
      { fontFamily, error: error instanceof Error ? error.message : 'Unknown' },
      'Failed to register custom fonts, falling back to Helvetica'
    )
    FONTS = { regular: 'Helvetica', bold: 'Helvetica-Bold' }
  }
}

const MARGINS = {
  left: 50,
  right: 50,
  top: 50,
  bottom: 50,
}

const PAGE = {
  width: 595.28, // A4 width in points
  height: 841.89, // A4 height in points
  contentWidth: 595.28 - 100, // width - left margin - right margin
}

// ============================================
// Table Layout System
// ============================================

/**
 * Column alignment options for table cells
 */
type ColumnAlign = 'left' | 'center' | 'right'

/**
 * Definition for a single table column using proportional widths.
 * Width ratios across all columns must sum to 1.0 for proper layout.
 */
interface TableColumnDef {
  /** Unique identifier for the column */
  key: string
  /** Header text displayed in the table header row */
  header: string
  /** Proportional width (0.0 to 1.0). All columns must sum to 1.0 */
  widthRatio: number
  /** Text alignment within the column */
  align: ColumnAlign
  /** Left padding in points (default: 0) */
  paddingLeft?: number
  /** Right padding in points (default: 0) */
  paddingRight?: number
}

/**
 * Computed column with absolute positions in points.
 * Result of applying column definitions to actual page dimensions.
 */
interface ComputedTableColumn {
  key: string
  header: string
  /** Absolute x position in points from page left edge */
  x: number
  /** Absolute width in points */
  width: number
  /** Content area x position (x + paddingLeft) */
  contentX: number
  /** Content area width (width - paddingLeft - paddingRight) */
  contentWidth: number
  /** Text alignment for this column */
  align: ColumnAlign
}

/**
 * Quote line items table column configuration.
 *
 * Column ratios must sum to exactly 1.0 to fill the available width.
 *
 * Width distribution rationale:
 * - description (0.34): Primary content, needs space for product names
 * - qty (0.08): Small numbers (typically 1-999)
 * - unitPrice (0.16): Currency values up to R100,000,000.00
 * - discount (0.10): Usually smaller amounts or "-"
 * - tax (0.10): Percentage display (0-100%)
 * - total (0.22): Currency values, slightly more prominent as final column
 *
 * Total: 0.34 + 0.08 + 0.16 + 0.10 + 0.10 + 0.22 = 1.00
 */
const QUOTE_TABLE_COLUMNS: readonly TableColumnDef[] = [
  {
    key: 'description',
    header: 'DESCRIPTION',
    widthRatio: 0.34,
    align: 'left',
    paddingLeft: 8,
    paddingRight: 8,
  },
  {
    key: 'qty',
    header: 'QTY',
    widthRatio: 0.08,
    align: 'center',
  },
  {
    key: 'unitPrice',
    header: 'UNIT PRICE',
    widthRatio: 0.16,
    align: 'right',
  },
  {
    key: 'discount',
    header: 'DISC.',
    widthRatio: 0.1,
    align: 'right',
  },
  {
    key: 'tax',
    header: 'TAX %',
    widthRatio: 0.1,
    align: 'right',
  },
  {
    key: 'total',
    header: 'TOTAL',
    widthRatio: 0.22,
    align: 'right',
  },
] as const

/**
 * Table rendering configuration
 */
const TABLE_CONFIG = {
  headerHeight: 24,
  rowHeight: 28,
  headerFontSize: 9,
  contentFontSize: 9,
  headerBgColor: COLORS.border,
  altRowBgColor: '#fafafa',
} as const

/**
 * Computes absolute column positions from proportional width definitions.
 *
 * This is a pure function that validates input and calculates exact pixel
 * positions for each column based on the available width.
 *
 * @param columns - Array of column definitions with proportional widths
 * @param startX - Starting x position for the table (usually left margin)
 * @param totalWidth - Total available width for all columns
 * @returns Array of computed columns with absolute positions
 * @throws Error if column ratios don't sum to approximately 1.0
 *
 * @example
 * const computed = computeTableColumns(QUOTE_TABLE_COLUMNS, 50, 495.28);
 * // Returns columns with absolute x positions and widths
 */
function computeTableColumns(
  columns: readonly TableColumnDef[],
  startX: number,
  totalWidth: number
): ComputedTableColumn[] {
  // Validate that ratios sum to 1.0 (with small tolerance for floating point)
  const ratioSum = columns.reduce((sum, col) => sum + col.widthRatio, 0)
  const TOLERANCE = 0.001

  if (Math.abs(ratioSum - 1.0) > TOLERANCE) {
    throw new Error(
      `Table column ratios must sum to 1.0, got ${ratioSum.toFixed(4)}. ` + `Check QUOTE_TABLE_COLUMNS configuration.`
    )
  }

  let currentX = startX

  return columns.map((col) => {
    const width = totalWidth * col.widthRatio
    const paddingLeft = col.paddingLeft ?? 0
    const paddingRight = col.paddingRight ?? 0

    const computed: ComputedTableColumn = {
      key: col.key,
      header: col.header,
      x: currentX,
      width,
      contentX: currentX + paddingLeft,
      contentWidth: width - paddingLeft - paddingRight,
      align: col.align,
    }

    currentX += width
    return computed
  })
}

/**
 * Finds a computed column by its key.
 *
 * @param columns - Array of computed columns
 * @param key - Column key to find
 * @returns The computed column
 * @throws Error if column key is not found
 */
function getColumn(columns: ComputedTableColumn[], key: string): ComputedTableColumn {
  const column = columns.find((col) => col.key === key)
  if (!column) {
    throw new Error(`Column '${key}' not found in table configuration`)
  }
  return column
}

/**
 * Calculates the total width of the table from computed columns.
 * Used to ensure backgrounds and borders span the full table width.
 *
 * @param columns - Array of computed columns
 * @returns Total table width in points
 */
function getTableWidth(columns: ComputedTableColumn[]): number {
  if (columns.length === 0) return 0
  const firstCol = columns[0]
  const lastCol = columns[columns.length - 1]
  return lastCol.x + lastCol.width - firstCol.x
}

// ============================================
// Helper Functions
// ============================================

/**
 * Format a number as currency (ZAR)
 */
function formatCurrency(amount: number, currency: string = 'ZAR'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Format a date for display
 */
function formatDate(date: Date | null | undefined): string {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/**
 * Get primary color from template branding, then tenant branding, or default
 */
function getPrimaryColor(tenant: PDFTenantData, template?: PDFTemplateData): string {
  return template?.branding?.primaryColor || tenant.branding?.primaryColor || COLORS.primary
}

/**
 * Get accent color from template branding or derive from primary
 */
function getAccentColor(tenant: PDFTenantData, template?: PDFTemplateData): string {
  return template?.branding?.accentColor || getPrimaryColor(tenant, template)
}

/**
 * Get company display name (template override > tenant)
 */
function getCompanyName(tenant: PDFTenantData, template?: PDFTemplateData): string {
  return template?.branding?.companyNameOverride || tenant.companyName || tenant.name || 'Your Company'
}

/**
 * Determine if we should show page numbers
 */
function shouldShowPageNumbers(template?: PDFTemplateData): boolean {
  return template?.branding?.showPageNumbers !== false
}

/**
 * Determine if we should show company address
 */
function shouldShowAddress(template?: PDFTemplateData): boolean {
  return template?.branding?.showCompanyAddress !== false
}

/**
 * Determine if we should show website
 */
function shouldShowWebsite(template?: PDFTemplateData): boolean {
  return template?.branding?.showWebsite !== false
}

// ============================================
// PDF Generation - Layout Agnostic Helpers
// ============================================

/**
 * Draw custom header text if provided
 */
function drawCustomHeaderText(
  doc: InstanceType<typeof PDFDocument>,
  template: PDFTemplateData | undefined,
  y: number
): number {
  if (template?.branding?.headerText) {
    doc.font(FONTS.regular).fontSize(8).fillColor(COLORS.gray).text(template.branding.headerText, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })
    return y + 16
  }
  return y
}

// ============================================
// STANDARD Layout
// ============================================

/**
 * Draw the quote header - STANDARD layout
 * Clean, professional layout with company info left, quote info right
 */
function drawHeaderStandard(
  doc: InstanceType<typeof PDFDocument>,
  quote: PDFQuoteData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const primaryColor = getPrimaryColor(tenant, template)
  const companyName = getCompanyName(tenant, template)
  let y = MARGINS.top

  // Custom header text if provided
  y = drawCustomHeaderText(doc, template, y)

  // Logo or company name
  if (logoBuffer) {
    try {
      // Render logo on the left (max height 40px to fit with layout)
      doc.image(logoBuffer, MARGINS.left, y, {
        height: 40,
        fit: [150, 40], // Max width 150px, max height 40px
      })
      y += 50 // Space after logo
    } catch (err) {
      // Fallback to text if logo rendering fails
      logger.warn(
        { error: err instanceof Error ? err.message : 'Unknown' },
        'Failed to render logo in PDF, using text fallback'
      )
      doc.font(FONTS.bold).fontSize(24).fillColor(primaryColor).text(companyName, MARGINS.left, y)
      y += 35
    }
  } else {
    // Company name (large, bold)
    doc.font(FONTS.bold).fontSize(24).fillColor(primaryColor).text(companyName, MARGINS.left, y)
    y += 35
  }

  // Company address/website (smaller, gray)
  doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.gray)

  if (shouldShowAddress(template) && tenant.physicalAddress) {
    doc.text(tenant.physicalAddress, MARGINS.left, y)
    y += 12
  }
  if (shouldShowWebsite(template) && tenant.website) {
    doc.text(tenant.website, MARGINS.left, y)
    y += 12
  }

  // Quote title and number (right aligned)
  doc
    .font(FONTS.bold)
    .fontSize(28)
    .fillColor(COLORS.darkGray)
    .text('QUOTE', MARGINS.left, MARGINS.top + (template?.branding?.headerText ? 16 : 0), {
      align: 'right',
      width: PAGE.contentWidth,
    })

  doc
    .font(FONTS.regular)
    .fontSize(11)
    .fillColor(COLORS.gray)
    .text(quote.quoteNumber, MARGINS.left, MARGINS.top + 32 + (template?.branding?.headerText ? 16 : 0), {
      align: 'right',
      width: PAGE.contentWidth,
    })

  // Dates below quote number
  const datesY = MARGINS.top + 50 + (template?.branding?.headerText ? 16 : 0)
  doc.fontSize(9).fillColor(COLORS.gray)

  doc.text(`Issue Date: ${formatDate(quote.createdAt)}`, MARGINS.left, datesY, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  if (quote.validUntil) {
    doc.text(`Valid Until: ${formatDate(quote.validUntil)}`, MARGINS.left, datesY + 14, {
      align: 'right',
      width: PAGE.contentWidth,
    })
  }

  return Math.max(y, datesY + 35) + 20
}

// ============================================
// MODERN Layout
// ============================================

/**
 * Draw the quote header - MODERN layout
 * Contemporary design with colored header band
 */
function drawHeaderModern(
  doc: InstanceType<typeof PDFDocument>,
  quote: PDFQuoteData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const primaryColor = getPrimaryColor(tenant, template)
  const _accentColor = getAccentColor(tenant, template)
  const companyName = getCompanyName(tenant, template)

  // Draw colored header band
  doc.rect(0, 0, PAGE.width, 100).fill(primaryColor)

  // Logo or company name in the header band
  if (logoBuffer) {
    try {
      // Render logo on the left within the header band (white background for visibility)
      doc.image(logoBuffer, MARGINS.left, 25, {
        height: 50,
        fit: [150, 50], // Max width 150px, max height 50px
      })
    } catch (err) {
      // Fallback to text if logo rendering fails
      logger.warn(
        { error: err instanceof Error ? err.message : 'Unknown' },
        'Failed to render logo in modern PDF, using text fallback'
      )
      doc.font(FONTS.bold).fontSize(26).fillColor(COLORS.white).text(companyName, MARGINS.left, 35)
    }
  } else {
    // Company name (white, in the header band)
    doc.font(FONTS.bold).fontSize(26).fillColor(COLORS.white).text(companyName, MARGINS.left, 35)
  }

  // Custom header text in band (below logo/name)
  if (template?.branding?.headerText) {
    doc
      .font(FONTS.regular)
      .fontSize(10)
      .fillColor(COLORS.white)
      .text(template.branding.headerText, MARGINS.left, logoBuffer ? 80 : 65)
  }

  // QUOTE label (right side of band)
  doc.font(FONTS.bold).fontSize(32).fillColor(COLORS.white).text('QUOTE', MARGINS.left, 30, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  // Quote number (right side)
  doc.font(FONTS.regular).fontSize(12).fillColor(COLORS.white).text(quote.quoteNumber, MARGINS.left, 62, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  let y = 120

  // Company details below band
  doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.gray)

  if (shouldShowAddress(template) && tenant.physicalAddress) {
    doc.text(tenant.physicalAddress, MARGINS.left, y)
    y += 12
  }
  if (shouldShowWebsite(template) && tenant.website) {
    doc.text(tenant.website, MARGINS.left, y)
    y += 12
  }

  // Dates on the right
  doc.fontSize(9).fillColor(COLORS.gray)
  doc.text(`Issue Date: ${formatDate(quote.createdAt)}`, MARGINS.left, 120, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  if (quote.validUntil) {
    doc.text(`Valid Until: ${formatDate(quote.validUntil)}`, MARGINS.left, 134, {
      align: 'right',
      width: PAGE.contentWidth,
    })
  }

  return Math.max(y, 155) + 10
}

// ============================================
// MINIMAL Layout
// ============================================

/**
 * Draw the quote header - MINIMAL layout
 * Elegant, understated design with maximum whitespace
 */
function drawHeaderMinimal(
  doc: InstanceType<typeof PDFDocument>,
  quote: PDFQuoteData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const primaryColor = getPrimaryColor(tenant, template)
  const companyName = getCompanyName(tenant, template)
  let y = MARGINS.top + 20

  // Custom header text (centered, subtle)
  if (template?.branding?.headerText) {
    doc
      .font(FONTS.regular)
      .fontSize(8)
      .fillColor(COLORS.lightGray)
      .text(template.branding.headerText, MARGINS.left, MARGINS.top, {
        width: PAGE.contentWidth,
        align: 'center',
      })
  }

  // Logo (centered) or company name (centered, elegant)
  if (logoBuffer) {
    try {
      // For minimal layout, center the logo
      // Calculate center position (logo max height 35px for minimal elegance)
      const logoHeight = 35
      const logoMaxWidth = 120
      doc.image(logoBuffer, PAGE.width / 2 - logoMaxWidth / 2, y, {
        height: logoHeight,
        fit: [logoMaxWidth, logoHeight],
        align: 'center',
      })
      y += logoHeight + 15
    } catch (err) {
      // Fallback to text if logo rendering fails
      logger.warn(
        { error: err instanceof Error ? err.message : 'Unknown' },
        'Failed to render logo in minimal PDF, using text fallback'
      )
      doc.font(FONTS.bold).fontSize(20).fillColor(primaryColor).text(companyName, MARGINS.left, y, {
        width: PAGE.contentWidth,
        align: 'center',
      })
      y += 30
    }
  } else {
    // Company name (centered, elegant)
    doc.font(FONTS.bold).fontSize(20).fillColor(primaryColor).text(companyName, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })
    y += 30
  }

  // Thin accent line
  doc
    .moveTo(PAGE.width / 2 - 50, y)
    .lineTo(PAGE.width / 2 + 50, y)
    .strokeColor(primaryColor)
    .lineWidth(0.5)
    .stroke()

  y += 20

  // Quote info (centered)
  doc.font(FONTS.regular).fontSize(11).fillColor(COLORS.gray).text(`Quote ${quote.quoteNumber}`, MARGINS.left, y, {
    width: PAGE.contentWidth,
    align: 'center',
  })

  y += 18

  // Dates (centered)
  doc.fontSize(9).fillColor(COLORS.lightGray)
  const dateText = quote.validUntil
    ? `${formatDate(quote.createdAt)} — Valid until ${formatDate(quote.validUntil)}`
    : formatDate(quote.createdAt)

  doc.text(dateText, MARGINS.left, y, {
    width: PAGE.contentWidth,
    align: 'center',
  })

  y += 30

  // Company details (centered, small)
  if (shouldShowAddress(template) && tenant.physicalAddress) {
    doc.font(FONTS.regular).fontSize(8).fillColor(COLORS.lightGray).text(tenant.physicalAddress, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })
    y += 12
  }
  if (shouldShowWebsite(template) && tenant.website) {
    doc.text(tenant.website, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })
    y += 12
  }

  return y + 20
}

/**
 * Draw header based on layout style
 */
function drawHeader(
  doc: InstanceType<typeof PDFDocument>,
  quote: PDFQuoteData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const layout = template?.pdfLayout || 'standard'

  switch (layout) {
    case 'modern':
      return drawHeaderModern(doc, quote, tenant, template, logoBuffer)
    case 'minimal':
      return drawHeaderMinimal(doc, quote, tenant, template, logoBuffer)
    case 'standard':
    default:
      return drawHeaderStandard(doc, quote, tenant, template, logoBuffer)
  }
}

/**
 * Draw the client information section
 */
function drawClientInfo(doc: InstanceType<typeof PDFDocument>, quote: PDFQuoteData, startY: number): number {
  let y = startY

  // "Bill To" label
  doc.font(FONTS.bold).fontSize(10).fillColor(COLORS.gray).text('BILL TO', MARGINS.left, y)

  y += 18

  // Company name
  if (quote.company?.name) {
    doc.font(FONTS.bold).fontSize(11).fillColor(COLORS.darkGray).text(quote.company.name, MARGINS.left, y)
    y += 16
  }

  // Contact name
  if (quote.contact) {
    const contactName = `${quote.contact.firstName} ${quote.contact.lastName}`
    doc.font(FONTS.regular).fontSize(10).fillColor(COLORS.darkGray).text(contactName, MARGINS.left, y)
    y += 14

    // Contact email
    if (quote.contact.email) {
      doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.gray).text(quote.contact.email, MARGINS.left, y)
      y += 14
    }
  }

  // Deal reference (if linked)
  if (quote.deal?.name) {
    y += 6
    doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.lightGray).text(`Re: ${quote.deal.name}`, MARGINS.left, y)
    y += 14
  }

  return y + 20
}

/**
 * Format a tax rate for display in the PDF.
 * Shows percentage with appropriate decimal places.
 *
 * @param taxRate - The tax rate as a number (e.g., 15 for 15%)
 * @returns Formatted tax rate string (e.g., "15%", "7.5%")
 */
function formatTaxRate(taxRate: number): string {
  // Show decimals only if needed
  if (taxRate % 1 === 0) {
    return `${taxRate}%`
  }
  return `${taxRate.toFixed(1)}%`
}

/**
 * Draw a single table cell with proper alignment and positioning.
 * Handles text overflow by truncating with ellipsis for left-aligned cells.
 *
 * @param doc - PDFKit document instance
 * @param text - Text content to render
 * @param column - Computed column with position and alignment
 * @param y - Vertical position
 * @param options - Additional rendering options
 */
function drawTableCell(
  doc: InstanceType<typeof PDFDocument>,
  text: string,
  column: ComputedTableColumn,
  y: number,
  options?: { truncate?: boolean }
): void {
  const textOptions: PDFKit.Mixins.TextOptions = {
    width: column.contentWidth,
    align: column.align,
    lineBreak: false,
  }

  // For left-aligned description columns, use content area with padding
  if (column.align === 'left') {
    doc.text(text, column.contentX, y, textOptions)
  } else {
    // For center/right aligned, use full column width for proper alignment
    doc.text(text, column.x, y, { ...textOptions, width: column.width })
  }
}

/**
 * Draw the line items table with dynamically calculated column widths.
 *
 * This function renders the quote line items table with the following features:
 * - Dynamic column widths based on proportional ratios
 * - TAX % column showing per-line tax rates
 * - Alternating row backgrounds for readability
 * - Automatic page breaks for long item lists
 * - Consistent styling across all PDF layouts
 *
 * @param doc - PDFKit document instance
 * @param quote - Quote data including line items
 * @param startY - Starting vertical position
 * @returns Final vertical position after the table
 */
function drawLineItems(doc: InstanceType<typeof PDFDocument>, quote: PDFQuoteData, startY: number): number {
  let y = startY

  // Compute column positions dynamically from ratios
  const columns = computeTableColumns(QUOTE_TABLE_COLUMNS, MARGINS.left, PAGE.contentWidth)
  const tableWidth = getTableWidth(columns)

  // Get individual columns for easy access
  const descCol = getColumn(columns, 'description')
  const qtyCol = getColumn(columns, 'qty')
  const unitPriceCol = getColumn(columns, 'unitPrice')
  const discountCol = getColumn(columns, 'discount')
  const taxCol = getColumn(columns, 'tax')
  const totalCol = getColumn(columns, 'total')

  // Table header background - uses computed table width for exact fit
  doc.rect(MARGINS.left, y, tableWidth, TABLE_CONFIG.headerHeight).fill(TABLE_CONFIG.headerBgColor)

  // Table header text
  doc.font(FONTS.bold).fontSize(TABLE_CONFIG.headerFontSize).fillColor(COLORS.gray)

  const headerY = y + 8

  // Draw headers using computed column positions
  drawTableCell(doc, descCol.header, descCol, headerY)
  drawTableCell(doc, qtyCol.header, qtyCol, headerY)
  drawTableCell(doc, unitPriceCol.header, unitPriceCol, headerY)
  drawTableCell(doc, discountCol.header, discountCol, headerY)
  drawTableCell(doc, taxCol.header, taxCol, headerY)
  drawTableCell(doc, totalCol.header, totalCol, headerY)

  y += TABLE_CONFIG.headerHeight

  // Table rows
  doc.font(FONTS.regular).fontSize(TABLE_CONFIG.contentFontSize).fillColor(COLORS.darkGray)

  for (let i = 0; i < quote.lineItems.length; i++) {
    const item = quote.lineItems[i]

    // Alternate row background - uses computed table width
    if (i % 2 === 1) {
      doc.rect(MARGINS.left, y - 4, tableWidth, TABLE_CONFIG.rowHeight).fill(TABLE_CONFIG.altRowBgColor)
      doc.fillColor(COLORS.darkGray)
    }

    // Description (with product name if available)
    const description = item.product?.name || item.description
    drawTableCell(doc, description, descCol, y, { truncate: true })

    // Quantity
    drawTableCell(doc, item.quantity.toString(), qtyCol, y)

    // Unit price
    drawTableCell(doc, formatCurrency(item.unitPrice, quote.currency), unitPriceCol, y)

    // Discount - show currency amount or dash
    const discountDisplay = item.discount > 0 ? formatCurrency(item.discount, quote.currency) : '-'
    drawTableCell(doc, discountDisplay, discountCol, y)

    // Tax rate - show percentage
    drawTableCell(doc, formatTaxRate(item.taxRate), taxCol, y)

    // Line total (includes tax)
    drawTableCell(doc, formatCurrency(item.total, quote.currency), totalCol, y)

    y += TABLE_CONFIG.rowHeight

    // Check for page break - leave room for totals section (~100px)
    // Using 150px threshold to avoid premature page breaks while ensuring totals fit
    if (y > PAGE.height - 150) {
      doc.addPage()
      y = MARGINS.top
    }
  }

  // Bottom border - uses computed positions for alignment
  doc
    .moveTo(MARGINS.left, y)
    .lineTo(MARGINS.left + tableWidth, y)
    .strokeColor(COLORS.border)
    .stroke()

  return y + 20
}

/**
 * Totals section configuration
 * Aligned with the table's rightmost columns for visual consistency
 */
const TOTALS_CONFIG = {
  // Total width of the totals box (label + value)
  boxWidth: 220,
  // Width allocated for currency values - wide enough for "ZAR 1,000,000.00"
  valueWidth: 140,
  // Row spacing
  rowHeight: 20,
  // Space before total row
  totalRowSpacing: 24,
  // Font sizes
  labelFontSize: 10,
  totalLabelFontSize: 12,
  totalValueFontSize: 14,
} as const

/**
 * Draw the totals section
 * Aligned with the right edge of the line items table for a clean look
 */
function drawTotals(
  doc: InstanceType<typeof PDFDocument>,
  quote: PDFQuoteData,
  tenant: PDFTenantData,
  startY: number,
  template?: PDFTemplateData
): number {
  let y = startY
  const primaryColor = getPrimaryColor(tenant, template)

  // Position totals box to align with right edge of table
  const rightEdge = PAGE.width - MARGINS.right
  const boxX = rightEdge - TOTALS_CONFIG.boxWidth
  const valueX = rightEdge - TOTALS_CONFIG.valueWidth

  // Subtotal row
  doc
    .font(FONTS.regular)
    .fontSize(TOTALS_CONFIG.labelFontSize)
    .fillColor(COLORS.gray)
    .text('Subtotal', boxX, y, { width: TOTALS_CONFIG.boxWidth - TOTALS_CONFIG.valueWidth, align: 'left' })
  doc.text(formatCurrency(quote.subtotal, quote.currency), valueX, y, {
    width: TOTALS_CONFIG.valueWidth,
    align: 'right',
  })
  y += TOTALS_CONFIG.rowHeight

  // Discount row (if any)
  if (quote.discount > 0) {
    doc
      .font(FONTS.regular)
      .fontSize(TOTALS_CONFIG.labelFontSize)
      .fillColor(COLORS.gray)
      .text('Discount', boxX, y, { width: TOTALS_CONFIG.boxWidth - TOTALS_CONFIG.valueWidth, align: 'left' })
    doc.text(`-${formatCurrency(quote.discount, quote.currency)}`, valueX, y, {
      width: TOTALS_CONFIG.valueWidth,
      align: 'right',
    })
    y += TOTALS_CONFIG.rowHeight
  }

  // VAT row
  doc
    .font(FONTS.regular)
    .fontSize(TOTALS_CONFIG.labelFontSize)
    .fillColor(COLORS.gray)
    .text('VAT (15%)', boxX, y, { width: TOTALS_CONFIG.boxWidth - TOTALS_CONFIG.valueWidth, align: 'left' })
  doc.text(formatCurrency(quote.taxAmount, quote.currency), valueX, y, {
    width: TOTALS_CONFIG.valueWidth,
    align: 'right',
  })
  y += TOTALS_CONFIG.totalRowSpacing

  // Divider line above total
  doc.moveTo(boxX, y).lineTo(rightEdge, y).strokeColor(COLORS.border).lineWidth(0.5).stroke()
  y += 12

  // TOTAL row (larger, bold, colored)
  doc
    .font(FONTS.bold)
    .fontSize(TOTALS_CONFIG.totalLabelFontSize)
    .fillColor(primaryColor)
    .text('TOTAL', boxX, y, { width: TOTALS_CONFIG.boxWidth - TOTALS_CONFIG.valueWidth, align: 'left' })
  doc
    .font(FONTS.bold)
    .fontSize(TOTALS_CONFIG.totalValueFontSize)
    .fillColor(primaryColor)
    .text(formatCurrency(quote.total, quote.currency), valueX, y, {
      width: TOTALS_CONFIG.valueWidth,
      align: 'right',
    })

  return y + 40
}

/**
 * Draw notes, payment instructions, and terms sections
 */
function drawNotesAndTerms(
  doc: InstanceType<typeof PDFDocument>,
  quote: PDFQuoteData,
  startY: number,
  template?: PDFTemplateData
): number {
  let y = startY

  // Notes section
  if (quote.notes) {
    doc.font(FONTS.bold).fontSize(10).fillColor(COLORS.gray).text('NOTES', MARGINS.left, y)
    y += 16

    doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.darkGray).text(quote.notes, MARGINS.left, y, {
      width: PAGE.contentWidth,
      lineGap: 4,
    })

    y += doc.heightOfString(quote.notes, { width: PAGE.contentWidth }) + 24
  }

  // Payment instructions (from template)
  if (template?.paymentInstructions) {
    // Check for page break - only if content won't fit with footer space
    if (y > PAGE.height - 100) {
      doc.addPage()
      y = MARGINS.top
    }

    doc.font(FONTS.bold).fontSize(10).fillColor(COLORS.gray).text('PAYMENT INSTRUCTIONS', MARGINS.left, y)
    y += 16

    doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.darkGray).text(template.paymentInstructions, MARGINS.left, y, {
      width: PAGE.contentWidth,
      lineGap: 4,
    })

    y += doc.heightOfString(template.paymentInstructions, { width: PAGE.contentWidth }) + 24
  }

  // Terms section
  if (quote.terms) {
    // Check for page break - only if content won't fit with footer space
    if (y > PAGE.height - 100) {
      doc.addPage()
      y = MARGINS.top
    }

    doc.font(FONTS.bold).fontSize(10).fillColor(COLORS.gray).text('TERMS & CONDITIONS', MARGINS.left, y)
    y += 16

    doc.font(FONTS.regular).fontSize(8).fillColor(COLORS.lightGray).text(quote.terms, MARGINS.left, y, {
      width: PAGE.contentWidth,
      lineGap: 3,
    })

    y += doc.heightOfString(quote.terms, { width: PAGE.contentWidth }) + 20
  }

  return y
}

/**
 * Draw the footer with page numbers and custom footer text
 */
function drawFooter(doc: InstanceType<typeof PDFDocument>, tenant: PDFTenantData, template?: PDFTemplateData): void {
  const pageCount = doc.bufferedPageRange().count
  const showPageNumbers = shouldShowPageNumbers(template)
  const footerText = template?.branding?.footerText

  for (let i = 0; i < pageCount; i++) {
    doc.switchToPage(i)

    const footerY = PAGE.height - 30

    // Custom footer text
    if (footerText) {
      doc
        .font(FONTS.regular)
        .fontSize(8)
        .fillColor(COLORS.gray)
        .text(footerText, MARGINS.left, footerY - 12, {
          align: 'center',
          width: PAGE.contentWidth,
        })
    }

    // Page number
    if (showPageNumbers) {
      doc
        .font(FONTS.regular)
        .fontSize(8)
        .fillColor(COLORS.lightGray)
        .text(`Page ${i + 1} of ${pageCount}`, MARGINS.left, footerY, {
          align: 'center',
          width: PAGE.contentWidth,
        })
    }
  }
}

// ============================================
// Main Export
// ============================================

/**
 * Generate a PDF document for a quote
 *
 * @param data - Quote, tenant, and optional template data for PDF generation
 * @returns Promise with PDF buffer and metadata
 */
export async function generateQuotePDF(data: {
  quote: PDFQuoteData
  tenant: PDFTenantData
  template?: PDFTemplateData
}): Promise<GeneratePDFResult> {
  const { quote, tenant, template } = data

  logger.info(
    {
      quoteId: quote.id,
      quoteNumber: quote.quoteNumber,
      layout: template?.pdfLayout || 'standard',
      fontFamily: template?.branding?.fontFamily || DEFAULT_PDF_FONT,
      hasLogo: !!template?.branding?.logo,
    },
    'Generating quote PDF'
  )

  // Clear logo cache at start of each generation
  clearLogoCache()

  // Fetch logo before starting PDF generation (if configured)
  // Priority: template branding logo > tenant branding logo
  const logoUrl = template?.branding?.logo || tenant.branding?.logo
  const logoBuffer = await fetchLogoBuffer(logoUrl)

  if (logoUrl && !logoBuffer) {
    logger.warn(
      { quoteId: quote.id, logoUrl },
      'Logo configured but could not be fetched, PDF will render without logo'
    )
  }

  return new Promise((resolve, reject) => {
    try {
      // Create PDF document
      const doc = new PDFDocument({
        size: 'A4',
        margin: MARGINS.top,
        bufferPages: true, // Required for page numbers
        info: {
          Title: `Quote ${quote.quoteNumber}`,
          Author: getCompanyName(tenant, template),
          Subject: `Quote for ${quote.company?.name || quote.contact?.firstName || 'Customer'}`,
          Creator: 'Zorah CRM',
        },
      })

      // Register custom fonts based on template branding
      registerFonts(doc, template)

      // Collect PDF chunks
      const chunks: Buffer[] = []
      doc.on('data', (chunk: Buffer) => chunks.push(chunk))

      doc.on('end', () => {
        const buffer = Buffer.concat(chunks)
        const filename = `quote-${quote.quoteNumber}.pdf`

        logger.info(
          {
            quoteId: quote.id,
            quoteNumber: quote.quoteNumber,
            size: buffer.length,
            layout: template?.pdfLayout || 'standard',
            hadLogo: !!logoBuffer,
          },
          'Quote PDF generated successfully'
        )

        resolve({
          buffer,
          filename,
          contentType: 'application/pdf',
          size: buffer.length,
        })
      })

      doc.on('error', (err: Error) => {
        logger.error({ quoteId: quote.id, error: err.message }, 'Failed to generate quote PDF')
        reject(err)
      })

      // Draw PDF sections with template support
      let y = drawHeader(doc, quote, tenant, template, logoBuffer)
      y = drawClientInfo(doc, quote, y)
      y = drawLineItems(doc, quote, y)
      y = drawTotals(doc, quote, tenant, y, template)
      drawNotesAndTerms(doc, quote, y, template)
      drawFooter(doc, tenant, template)

      // Finalize PDF
      doc.end()
    } catch (error) {
      logger.error(
        {
          quoteId: quote.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to generate quote PDF'
      )
      reject(error)
    }
  })
}

// ============================================
// Invoice PDF Generation
// ============================================

/**
 * Draw the invoice header - STANDARD layout
 * Adapted from quote header with "TAX INVOICE" title for SARS compliance
 */
function drawInvoiceHeaderStandard(
  doc: InstanceType<typeof PDFDocument>,
  invoice: PDFInvoiceData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const primaryColor = getPrimaryColor(tenant, template)
  const companyName = getCompanyName(tenant, template)
  let y = MARGINS.top

  // Custom header text if provided
  y = drawCustomHeaderText(doc, template, y)

  // Logo or company name
  if (logoBuffer) {
    try {
      doc.image(logoBuffer, MARGINS.left, y, {
        height: 40,
        fit: [150, 40],
      })
      y += 50
    } catch (err) {
      logger.warn(
        { error: err instanceof Error ? err.message : 'Unknown' },
        'Failed to render logo in invoice PDF, using text fallback'
      )
      doc.font(FONTS.bold).fontSize(24).fillColor(primaryColor).text(companyName, MARGINS.left, y)
      y += 35
    }
  } else {
    // Company name (large, bold)
    doc.font(FONTS.bold).fontSize(24).fillColor(primaryColor).text(companyName, MARGINS.left, y)
    y += 35
  }

  // Company address/website (smaller, gray)
  doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.gray)

  if (shouldShowAddress(template) && tenant.physicalAddress) {
    doc.text(tenant.physicalAddress, MARGINS.left, y)
    y += 12
  }
  if (shouldShowWebsite(template) && tenant.website) {
    doc.text(tenant.website, MARGINS.left, y)
    y += 12
  }

  // TAX INVOICE title and number (right aligned)
  doc
    .font(FONTS.bold)
    .fontSize(28)
    .fillColor(COLORS.darkGray)
    .text('TAX INVOICE', MARGINS.left, MARGINS.top + (template?.branding?.headerText ? 16 : 0), {
      align: 'right',
      width: PAGE.contentWidth,
    })

  doc
    .font(FONTS.regular)
    .fontSize(11)
    .fillColor(COLORS.gray)
    .text(invoice.invoiceNumber, MARGINS.left, MARGINS.top + 32 + (template?.branding?.headerText ? 16 : 0), {
      align: 'right',
      width: PAGE.contentWidth,
    })

  // Dates below invoice number
  const datesY = MARGINS.top + 50 + (template?.branding?.headerText ? 16 : 0)
  doc.fontSize(9).fillColor(COLORS.gray)

  doc.text(`Issue Date: ${formatDate(invoice.issueDate)}`, MARGINS.left, datesY, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  doc.text(`Due Date: ${formatDate(invoice.dueDate)}`, MARGINS.left, datesY + 14, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  // Payment status badge
  const statusY = datesY + 32
  const statusText =
    invoice.amountDue <= 0
      ? 'PAID'
      : invoice.amountPaid > 0
        ? 'PARTIALLY PAID'
        : new Date() > invoice.dueDate
          ? 'OVERDUE'
          : invoice.status.toUpperCase()
  const statusColor =
    invoice.amountDue <= 0
      ? '#10b981'
      : invoice.amountPaid > 0
        ? '#f59e0b'
        : new Date() > invoice.dueDate
          ? '#ef4444'
          : COLORS.gray

  doc.font(FONTS.bold).fontSize(9).fillColor(statusColor).text(statusText, MARGINS.left, statusY, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  return Math.max(y, statusY + 20) + 20
}

/**
 * Draw the invoice header - MODERN layout
 */
function drawInvoiceHeaderModern(
  doc: InstanceType<typeof PDFDocument>,
  invoice: PDFInvoiceData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const primaryColor = getPrimaryColor(tenant, template)
  const companyName = getCompanyName(tenant, template)

  // Draw colored header band
  doc.rect(0, 0, PAGE.width, 100).fill(primaryColor)

  // Logo or company name in the header band
  if (logoBuffer) {
    try {
      doc.image(logoBuffer, MARGINS.left, 25, {
        height: 50,
        fit: [150, 50],
      })
    } catch (err) {
      logger.warn(
        { error: err instanceof Error ? err.message : 'Unknown' },
        'Failed to render logo in modern invoice PDF, using text fallback'
      )
      doc.font(FONTS.bold).fontSize(26).fillColor(COLORS.white).text(companyName, MARGINS.left, 35)
    }
  } else {
    // Company name (white, in the header band)
    doc.font(FONTS.bold).fontSize(26).fillColor(COLORS.white).text(companyName, MARGINS.left, 35)
  }

  // Custom header text in band
  if (template?.branding?.headerText) {
    doc
      .font(FONTS.regular)
      .fontSize(10)
      .fillColor(COLORS.white)
      .text(template.branding.headerText, MARGINS.left, logoBuffer ? 80 : 65)
  }

  // TAX INVOICE label (right side of band)
  doc.font(FONTS.bold).fontSize(28).fillColor(COLORS.white).text('TAX INVOICE', MARGINS.left, 30, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  // Invoice number (right side)
  doc.font(FONTS.regular).fontSize(12).fillColor(COLORS.white).text(invoice.invoiceNumber, MARGINS.left, 62, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  let y = 120

  // Company details below band
  doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.gray)

  if (shouldShowAddress(template) && tenant.physicalAddress) {
    doc.text(tenant.physicalAddress, MARGINS.left, y)
    y += 12
  }
  if (shouldShowWebsite(template) && tenant.website) {
    doc.text(tenant.website, MARGINS.left, y)
    y += 12
  }

  // Dates on the right
  doc.fontSize(9).fillColor(COLORS.gray)
  doc.text(`Issue Date: ${formatDate(invoice.issueDate)}`, MARGINS.left, 120, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  doc.text(`Due Date: ${formatDate(invoice.dueDate)}`, MARGINS.left, 134, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  // Payment status
  const statusText =
    invoice.amountDue <= 0
      ? 'PAID'
      : invoice.amountPaid > 0
        ? 'PARTIALLY PAID'
        : new Date() > invoice.dueDate
          ? 'OVERDUE'
          : invoice.status.toUpperCase()
  const statusColor =
    invoice.amountDue <= 0
      ? '#10b981'
      : invoice.amountPaid > 0
        ? '#f59e0b'
        : new Date() > invoice.dueDate
          ? '#ef4444'
          : COLORS.gray

  doc.font(FONTS.bold).fontSize(9).fillColor(statusColor).text(statusText, MARGINS.left, 148, {
    align: 'right',
    width: PAGE.contentWidth,
  })

  return Math.max(y, 170) + 10
}

/**
 * Draw the invoice header - MINIMAL layout
 */
function drawInvoiceHeaderMinimal(
  doc: InstanceType<typeof PDFDocument>,
  invoice: PDFInvoiceData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const primaryColor = getPrimaryColor(tenant, template)
  const companyName = getCompanyName(tenant, template)
  let y = MARGINS.top + 20

  // Custom header text (centered, subtle)
  if (template?.branding?.headerText) {
    doc
      .font(FONTS.regular)
      .fontSize(8)
      .fillColor(COLORS.lightGray)
      .text(template.branding.headerText, MARGINS.left, MARGINS.top, {
        width: PAGE.contentWidth,
        align: 'center',
      })
  }

  // Logo (centered) or company name (centered, elegant)
  if (logoBuffer) {
    try {
      const logoHeight = 35
      const logoMaxWidth = 120
      doc.image(logoBuffer, PAGE.width / 2 - logoMaxWidth / 2, y, {
        height: logoHeight,
        fit: [logoMaxWidth, logoHeight],
        align: 'center',
      })
      y += logoHeight + 15
    } catch (err) {
      logger.warn(
        { error: err instanceof Error ? err.message : 'Unknown' },
        'Failed to render logo in minimal invoice PDF, using text fallback'
      )
      doc.font(FONTS.bold).fontSize(20).fillColor(primaryColor).text(companyName, MARGINS.left, y, {
        width: PAGE.contentWidth,
        align: 'center',
      })
      y += 30
    }
  } else {
    // Company name (centered, elegant)
    doc.font(FONTS.bold).fontSize(20).fillColor(primaryColor).text(companyName, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })
    y += 30
  }

  // Thin accent line
  doc
    .moveTo(PAGE.width / 2 - 50, y)
    .lineTo(PAGE.width / 2 + 50, y)
    .strokeColor(primaryColor)
    .lineWidth(0.5)
    .stroke()

  y += 20

  // Invoice info (centered)
  doc
    .font(FONTS.regular)
    .fontSize(11)
    .fillColor(COLORS.gray)
    .text(`Tax Invoice ${invoice.invoiceNumber}`, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })

  y += 18

  // Dates (centered)
  doc.fontSize(9).fillColor(COLORS.lightGray)
  const dateText = `Issue: ${formatDate(invoice.issueDate)} — Due: ${formatDate(invoice.dueDate)}`

  doc.text(dateText, MARGINS.left, y, {
    width: PAGE.contentWidth,
    align: 'center',
  })

  y += 18

  // Payment status
  const statusText =
    invoice.amountDue <= 0
      ? 'PAID'
      : invoice.amountPaid > 0
        ? 'PARTIALLY PAID'
        : new Date() > invoice.dueDate
          ? 'OVERDUE'
          : invoice.status.toUpperCase()
  const statusColor =
    invoice.amountDue <= 0
      ? '#10b981'
      : invoice.amountPaid > 0
        ? '#f59e0b'
        : new Date() > invoice.dueDate
          ? '#ef4444'
          : COLORS.gray

  doc.font(FONTS.bold).fontSize(9).fillColor(statusColor).text(statusText, MARGINS.left, y, {
    width: PAGE.contentWidth,
    align: 'center',
  })

  y += 30

  // Company details (centered, small)
  if (shouldShowAddress(template) && tenant.physicalAddress) {
    doc.font(FONTS.regular).fontSize(8).fillColor(COLORS.lightGray).text(tenant.physicalAddress, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })
    y += 12
  }
  if (shouldShowWebsite(template) && tenant.website) {
    doc.text(tenant.website, MARGINS.left, y, {
      width: PAGE.contentWidth,
      align: 'center',
    })
    y += 12
  }

  return y + 20
}

/**
 * Draw invoice header based on layout style
 */
function drawInvoiceHeader(
  doc: InstanceType<typeof PDFDocument>,
  invoice: PDFInvoiceData,
  tenant: PDFTenantData,
  template?: PDFTemplateData,
  logoBuffer?: Buffer | null
): number {
  const layout = template?.pdfLayout || 'standard'

  switch (layout) {
    case 'modern':
      return drawInvoiceHeaderModern(doc, invoice, tenant, template, logoBuffer)
    case 'minimal':
      return drawInvoiceHeaderMinimal(doc, invoice, tenant, template, logoBuffer)
    case 'standard':
    default:
      return drawInvoiceHeaderStandard(doc, invoice, tenant, template, logoBuffer)
  }
}

/**
 * Draw invoice totals section with payment information
 */
function drawInvoiceTotals(
  doc: InstanceType<typeof PDFDocument>,
  invoice: PDFInvoiceData,
  tenant: PDFTenantData,
  startY: number,
  template?: PDFTemplateData
): number {
  let y = startY
  const primaryColor = getPrimaryColor(tenant, template)

  // Position totals box to align with right edge of table (reuse TOTALS_CONFIG)
  const rightEdge = PAGE.width - MARGINS.right
  const boxX = rightEdge - TOTALS_CONFIG.boxWidth
  const valueX = rightEdge - TOTALS_CONFIG.valueWidth
  const labelWidth = TOTALS_CONFIG.boxWidth - TOTALS_CONFIG.valueWidth

  // Subtotal row
  doc
    .font(FONTS.regular)
    .fontSize(TOTALS_CONFIG.labelFontSize)
    .fillColor(COLORS.gray)
    .text('Subtotal', boxX, y, { width: labelWidth, align: 'left' })
  doc.text(formatCurrency(invoice.subtotal, invoice.currency), valueX, y, {
    width: TOTALS_CONFIG.valueWidth,
    align: 'right',
  })
  y += TOTALS_CONFIG.rowHeight

  // Discount row (if any)
  if (invoice.discount > 0) {
    doc
      .font(FONTS.regular)
      .fontSize(TOTALS_CONFIG.labelFontSize)
      .fillColor(COLORS.gray)
      .text('Discount', boxX, y, { width: labelWidth, align: 'left' })
    doc.text(`-${formatCurrency(invoice.discount, invoice.currency)}`, valueX, y, {
      width: TOTALS_CONFIG.valueWidth,
      align: 'right',
    })
    y += TOTALS_CONFIG.rowHeight
  }

  // VAT row
  doc
    .font(FONTS.regular)
    .fontSize(TOTALS_CONFIG.labelFontSize)
    .fillColor(COLORS.gray)
    .text('VAT (15%)', boxX, y, { width: labelWidth, align: 'left' })
  doc.text(formatCurrency(invoice.taxAmount, invoice.currency), valueX, y, {
    width: TOTALS_CONFIG.valueWidth,
    align: 'right',
  })
  y += TOTALS_CONFIG.totalRowSpacing

  // Divider line above total
  doc.moveTo(boxX, y).lineTo(rightEdge, y).strokeColor(COLORS.border).lineWidth(0.5).stroke()
  y += 12

  // TOTAL row (larger, bold, colored)
  doc
    .font(FONTS.bold)
    .fontSize(TOTALS_CONFIG.totalLabelFontSize)
    .fillColor(primaryColor)
    .text('TOTAL', boxX, y, { width: labelWidth, align: 'left' })
  doc
    .font(FONTS.bold)
    .fontSize(TOTALS_CONFIG.totalValueFontSize)
    .fillColor(primaryColor)
    .text(formatCurrency(invoice.total, invoice.currency), valueX, y, {
      width: TOTALS_CONFIG.valueWidth,
      align: 'right',
    })
  y += TOTALS_CONFIG.totalRowSpacing

  // Amount Paid row (if any)
  if (invoice.amountPaid > 0) {
    doc
      .font(FONTS.regular)
      .fontSize(TOTALS_CONFIG.labelFontSize)
      .fillColor(COLORS.gray)
      .text('Amount Paid', boxX, y, { width: labelWidth, align: 'left' })
    doc.text(`-${formatCurrency(invoice.amountPaid, invoice.currency)}`, valueX, y, {
      width: TOTALS_CONFIG.valueWidth,
      align: 'right',
    })
    y += TOTALS_CONFIG.rowHeight
  }

  // Amount Due row (large, highlighted if overdue)
  const isOverdue = new Date() > invoice.dueDate && invoice.amountDue > 0
  const dueColor = isOverdue ? '#ef4444' : invoice.amountDue > 0 ? primaryColor : '#10b981'

  doc
    .font(FONTS.bold)
    .fontSize(TOTALS_CONFIG.totalLabelFontSize)
    .fillColor(dueColor)
    .text('AMOUNT DUE', boxX, y, { width: labelWidth, align: 'left' })
  doc
    .font(FONTS.bold)
    .fontSize(TOTALS_CONFIG.totalValueFontSize)
    .fillColor(dueColor)
    .text(formatCurrency(invoice.amountDue, invoice.currency), valueX, y, {
      width: TOTALS_CONFIG.valueWidth,
      align: 'right',
    })

  return y + 40
}

/**
 * Draw invoice notes, payment instructions, and terms
 */
function drawInvoiceNotesAndTerms(
  doc: InstanceType<typeof PDFDocument>,
  invoice: PDFInvoiceData,
  startY: number,
  template?: PDFTemplateData
): number {
  let y = startY

  // Notes section
  if (invoice.notes) {
    doc.font(FONTS.bold).fontSize(10).fillColor(COLORS.gray).text('NOTES', MARGINS.left, y)
    y += 16

    doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.darkGray).text(invoice.notes, MARGINS.left, y, {
      width: PAGE.contentWidth,
      lineGap: 4,
    })

    y += doc.heightOfString(invoice.notes, { width: PAGE.contentWidth }) + 24
  }

  // Payment instructions
  if (invoice.paymentInstructions || template?.paymentInstructions) {
    // Check for page break
    if (y > PAGE.height - 100) {
      doc.addPage()
      y = MARGINS.top
    }

    doc.font(FONTS.bold).fontSize(10).fillColor(COLORS.gray).text('PAYMENT INSTRUCTIONS', MARGINS.left, y)
    y += 16

    const instructions = invoice.paymentInstructions || template?.paymentInstructions || ''
    doc.font(FONTS.regular).fontSize(9).fillColor(COLORS.darkGray).text(instructions, MARGINS.left, y, {
      width: PAGE.contentWidth,
      lineGap: 4,
    })

    y += doc.heightOfString(instructions, { width: PAGE.contentWidth }) + 24
  }

  // Terms section
  if (invoice.terms) {
    // Check for page break - only if content won't fit with footer space
    if (y > PAGE.height - 100) {
      doc.addPage()
      y = MARGINS.top
    }

    doc.font(FONTS.bold).fontSize(10).fillColor(COLORS.gray).text('TERMS & CONDITIONS', MARGINS.left, y)
    y += 16

    doc.font(FONTS.regular).fontSize(8).fillColor(COLORS.lightGray).text(invoice.terms, MARGINS.left, y, {
      width: PAGE.contentWidth,
      lineGap: 3,
    })

    y += doc.heightOfString(invoice.terms, { width: PAGE.contentWidth }) + 20
  }

  return y
}

/**
 * Generate a PDF document for an invoice
 *
 * @param data - Invoice, tenant, and optional template data for PDF generation
 * @returns Promise with PDF buffer and metadata
 */
export async function generateInvoicePDF(data: {
  invoice: PDFInvoiceData
  tenant: PDFTenantData
  template?: PDFTemplateData
}): Promise<GeneratePDFResult> {
  const { invoice, tenant, template } = data

  logger.info(
    {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      layout: template?.pdfLayout || 'standard',
      fontFamily: template?.branding?.fontFamily || DEFAULT_PDF_FONT,
      hasLogo: !!template?.branding?.logo,
    },
    'Generating invoice PDF'
  )

  // Clear logo cache at start of each generation
  clearLogoCache()

  // Fetch logo before starting PDF generation (if configured)
  const logoUrl = template?.branding?.logo || tenant.branding?.logo
  const logoBuffer = await fetchLogoBuffer(logoUrl)

  if (logoUrl && !logoBuffer) {
    logger.warn(
      { invoiceId: invoice.id, logoUrl },
      'Logo configured but could not be fetched, PDF will render without logo'
    )
  }

  return new Promise((resolve, reject) => {
    try {
      // Create PDF document
      const doc = new PDFDocument({
        size: 'A4',
        margin: MARGINS.top,
        bufferPages: true, // Required for page numbers
        info: {
          Title: `Tax Invoice ${invoice.invoiceNumber}`,
          Author: getCompanyName(tenant, template),
          Subject: `Tax Invoice for ${invoice.company?.name || invoice.contact?.firstName || 'Customer'}`,
          Creator: 'Zorah CRM',
        },
      })

      // Register custom fonts based on template branding
      registerFonts(doc, template)

      // Collect PDF chunks
      const chunks: Buffer[] = []
      doc.on('data', (chunk: Buffer) => chunks.push(chunk))

      doc.on('end', () => {
        const buffer = Buffer.concat(chunks)
        const filename = `invoice-${invoice.invoiceNumber}.pdf`

        logger.info(
          {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            size: buffer.length,
            layout: template?.pdfLayout || 'standard',
            hadLogo: !!logoBuffer,
          },
          'Invoice PDF generated successfully'
        )

        resolve({
          buffer,
          filename,
          contentType: 'application/pdf',
          size: buffer.length,
        })
      })

      doc.on('error', (err: Error) => {
        logger.error({ invoiceId: invoice.id, error: err.message }, 'Failed to generate invoice PDF')
        reject(err)
      })

      // Draw PDF sections with template support
      // Reuse quote functions where applicable (client info, line items)
      let y = drawInvoiceHeader(doc, invoice, tenant, template, logoBuffer)
      y = drawClientInfo(doc, invoice as unknown as PDFQuoteData, y) // Invoice has same structure for client info
      y = drawLineItems(doc, invoice as unknown as PDFQuoteData, y) // Invoice has same structure for line items
      y = drawInvoiceTotals(doc, invoice, tenant, y, template)
      drawInvoiceNotesAndTerms(doc, invoice, y, template)
      drawFooter(doc, tenant, template)

      // Finalize PDF
      doc.end()
    } catch (error) {
      logger.error(
        {
          invoiceId: invoice.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to generate invoice PDF'
      )
      reject(error)
    }
  })
}
