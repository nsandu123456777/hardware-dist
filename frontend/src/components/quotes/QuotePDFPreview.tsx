/**
 * Quote PDF Preview Component
 *
 * Renders a miniature preview of how the quote PDF will look.
 * Supports three layout styles: standard, modern, and minimal.
 *
 * Features:
 * - Real tenant data integration (company name, address, website)
 * - Payment instructions display
 * - Discount display in totals
 * - Configurable branding (logo, colors, header/footer text, font)
 * - Line items with quantity and pricing
 *
 * @module components/quotes/QuotePDFPreview
 */

import { cn } from '@/utils/cn'
import { getCurrencySymbol, truncateText } from '@/utils/format'
import { useGoogleFonts, getFontFamilyCSS } from '@/utils/fonts'
import {
  DEFAULT_BRANDING,
  DEFAULT_CONTENT,
  PLACEHOLDER_TENANT,
  calculateSubtotal,
  calculateTotalDiscount,
} from './types'
import type { QuotePDFPreviewProps, QuoteBranding, QuoteContent, PreviewTenantData, PreviewLineItem } from './types'

/**
 * Preview display configuration.
 * These values control how much content is shown in the mini preview.
 */
const PREVIEW_CONFIG = {
  /** Maximum line items to show before collapsing (Standard/Minimal layouts) */
  maxLineItems: 5,
  /** Maximum line items for Modern layout (has less vertical space due to header band) */
  maxLineItemsModern: 4,
} as const

/**
 * Font size tokens for consistent typography across layouts.
 * Using Tailwind-compatible class names where possible.
 */
const FONT_SIZES = {
  /** Smallest text - metadata, hints (6px) */
  xs: '6px',
  /** Small text - addresses, dates, secondary info (7px) */
  sm: '7px',
  /** Base text - line items, labels (8px) */
  base: 'text-[8px]',
  /** Medium text - section headers, important labels (9px) */
  md: 'text-[9px]',
  /** Large text - company name, QUOTE title (10px) */
  lg: 'text-[10px]',
  /** Extra large - emphasized headings (11px) */
  xl: 'text-[11px]',
} as const

/**
 * Text truncation limits for different fields.
 * Balanced to show meaningful content while fitting the mini preview space.
 */
const TRUNCATE_LIMITS = {
  companyName: 35,
  address: 45,
  website: 35,
  headerText: 50,
  footerText: 50,
  terms: 50,
  notes: 50,
  paymentInstructions: 50,
  lineItemDescription: 30,
} as const

/**
 * Logo container dimensions for consistent sizing.
 */
const LOGO_SIZE = {
  width: 'w-16',
  height: 'h-6',
} as const

// ============================================
// Helper Functions
// ============================================

/**
 * Format currency for preview display
 */
function formatPreviewCurrency(amount: number, currency: string): string {
  return `${getCurrencySymbol(currency)}${Math.round(amount).toLocaleString('en-ZA')}`
}

/**
 * Get validity date based on days from now
 */
function getValidityDate(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })
}

/**
 * Resolve company name from branding override or tenant data
 */
function resolveCompanyName(branding: QuoteBranding, tenant: PreviewTenantData): string {
  return branding.companyNameOverride || tenant.companyName || PLACEHOLDER_TENANT.companyName!
}

/**
 * Resolve address from tenant data
 */
function resolveAddress(tenant: PreviewTenantData): string {
  return tenant.address || PLACEHOLDER_TENANT.address!
}

/**
 * Resolve website from tenant data
 */
function resolveWebsite(tenant: PreviewTenantData): string {
  return tenant.website || PLACEHOLDER_TENANT.website!
}

/**
 * Resolve color from nullable value with fallback
 */
function resolveColor(color: string | null | undefined, fallback: string): string {
  return color ?? fallback
}

// ============================================
// Layout Props Interface
// ============================================

interface LayoutProps {
  branding: QuoteBranding
  content: QuoteContent
  lineItems: PreviewLineItem[]
  tenant: PreviewTenantData
}

// ============================================
// Standard Layout
// ============================================

function StandardLayout({ branding, content, lineItems, tenant }: LayoutProps) {
  const primaryColor = resolveColor(branding.primaryColor, '#1f8a4c')
  const companyName = resolveCompanyName(branding, tenant)
  const address = resolveAddress(tenant)
  const website = resolveWebsite(tenant)
  const currency = content.currency || DEFAULT_CONTENT.currency
  const subtotal = calculateSubtotal(lineItems)
  const discount = calculateTotalDiscount(lineItems)
  const taxRate = content.taxRate || DEFAULT_CONTENT.taxRate
  const taxAmount = subtotal * (taxRate / 100)
  const total = subtotal + taxAmount
  const showPageNumbers = branding.showPageNumbers !== false

  return (
    <div className={cn('h-full flex flex-col leading-tight', FONT_SIZES.base)}>
      {/* Custom header text */}
      {branding.headerText && (
        <div className="text-gray-400 text-center mb-1" style={{ fontSize: FONT_SIZES.xs }}>
          {truncateText(branding.headerText, TRUNCATE_LIMITS.headerText)}
        </div>
      )}

      {/* Header: Company info + Quote info */}
      <div className="flex justify-between mb-2">
        <div>
          {branding.logo ? (
            <div className={cn(LOGO_SIZE.height, LOGO_SIZE.width, 'mb-0.5 flex items-center')}>
              <img src={branding.logo} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          ) : (
            <div className={cn('font-bold', FONT_SIZES.lg)} style={{ color: primaryColor }}>
              {truncateText(companyName, TRUNCATE_LIMITS.companyName)}
            </div>
          )}
          {branding.showCompanyAddress !== false && (
            <div className="text-gray-400" style={{ fontSize: FONT_SIZES.xs }}>
              {truncateText(address, TRUNCATE_LIMITS.address)}
            </div>
          )}
          {branding.showWebsite !== false && (
            <div className="text-gray-400" style={{ fontSize: FONT_SIZES.xs }}>
              {truncateText(website, TRUNCATE_LIMITS.website)}
            </div>
          )}
        </div>

        <div className="text-right">
          <div className={cn('font-bold text-gray-700', FONT_SIZES.lg)}>QUOTE</div>
          <div className="text-gray-400" style={{ fontSize: FONT_SIZES.xs }}>
            Q-2024-0001
          </div>
          <div className="text-gray-400 mt-0.5" style={{ fontSize: FONT_SIZES.xs }}>
            Valid: {getValidityDate(content.validityDays || 30)}
          </div>
        </div>
      </div>

      {/* Line items table */}
      <div className="flex-1 min-h-0">
        <div
          className="border-t border-b py-0.5 font-bold flex justify-between text-gray-600"
          style={{ borderColor: primaryColor + '30' }}
        >
          <span>Description</span>
          <span>Amount</span>
        </div>
        {lineItems.slice(0, PREVIEW_CONFIG.maxLineItems).map((item, i) => (
          <div key={i} className="py-0.5 flex justify-between border-b border-gray-100">
            <span className="truncate max-w-[55%] text-gray-600">
              {truncateText(item.description || 'Item', TRUNCATE_LIMITS.lineItemDescription)}
            </span>
            <span className="text-gray-700">{formatPreviewCurrency(item.unitPrice * item.quantity, currency)}</span>
          </div>
        ))}
        {lineItems.length > PREVIEW_CONFIG.maxLineItems && (
          <div className="py-0.5 text-gray-400 text-center" style={{ fontSize: FONT_SIZES.xs }}>
            +{lineItems.length - PREVIEW_CONFIG.maxLineItems} more items
          </div>
        )}
        {lineItems.length === 0 && <div className="py-1 text-gray-300 text-center">No default items</div>}
      </div>

      {/* Notes, Terms, Payment Instructions */}
      {(content.terms || content.notes || content.paymentInstructions) && (
        <div className="mt-1 pt-0.5 border-t border-gray-100 space-y-0.5" style={{ fontSize: FONT_SIZES.sm }}>
          {content.notes && (
            <div className="text-gray-400 truncate">Notes: {truncateText(content.notes, TRUNCATE_LIMITS.notes)}</div>
          )}
          {content.paymentInstructions && (
            <div className="text-gray-400 truncate">
              Payment: {truncateText(content.paymentInstructions, TRUNCATE_LIMITS.paymentInstructions)}
            </div>
          )}
          {content.terms && (
            <div className="text-gray-400 truncate">Terms: {truncateText(content.terms, TRUNCATE_LIMITS.terms)}</div>
          )}
        </div>
      )}

      {/* Totals section */}
      <div className="mt-auto pt-1 border-t border-gray-200">
        <div className="flex justify-between text-gray-500" style={{ fontSize: FONT_SIZES.sm }}>
          <span>Subtotal</span>
          <span>{formatPreviewCurrency(subtotal + discount, currency)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-gray-500" style={{ fontSize: FONT_SIZES.sm }}>
            <span>Discount</span>
            <span>-{formatPreviewCurrency(discount, currency)}</span>
          </div>
        )}
        <div className="flex justify-between text-gray-500" style={{ fontSize: FONT_SIZES.sm }}>
          <span>VAT ({taxRate}%)</span>
          <span>{formatPreviewCurrency(taxAmount, currency)}</span>
        </div>
        <div className={cn('flex justify-between font-bold mt-0.5', FONT_SIZES.md)}>
          <span>Total</span>
          <span style={{ color: primaryColor }}>{formatPreviewCurrency(total, currency)}</span>
        </div>
      </div>

      {/* Footer with optional page numbers */}
      {(branding.footerText || showPageNumbers) && (
        <div
          className="mt-1 pt-0.5 border-t text-gray-400 flex justify-between items-center"
          style={{ fontSize: FONT_SIZES.xs }}
        >
          <span className="truncate flex-1">
            {branding.footerText ? truncateText(branding.footerText, TRUNCATE_LIMITS.footerText) : ''}
          </span>
          {showPageNumbers && <span className="text-gray-300 ml-2">1 / 1</span>}
        </div>
      )}
    </div>
  )
}

// ============================================
// Modern Layout
// ============================================

function ModernLayout({ branding, content, lineItems, tenant }: LayoutProps) {
  const primaryColor = resolveColor(branding.primaryColor, '#1f8a4c')
  const companyName = resolveCompanyName(branding, tenant)
  const address = resolveAddress(tenant)
  const currency = content.currency || DEFAULT_CONTENT.currency
  const subtotal = calculateSubtotal(lineItems)
  const discount = calculateTotalDiscount(lineItems)
  const taxRate = content.taxRate || DEFAULT_CONTENT.taxRate
  const taxAmount = subtotal * (taxRate / 100)
  const total = subtotal + taxAmount
  const showPageNumbers = branding.showPageNumbers !== false

  return (
    <div className={cn('h-full flex flex-col leading-tight -m-4', FONT_SIZES.base)}>
      {/* Colored header band */}
      <div className="px-3 py-2 text-white" style={{ backgroundColor: primaryColor }}>
        <div className="flex justify-between items-start">
          <div>
            {branding.logo ? (
              <div
                className={cn(LOGO_SIZE.height, LOGO_SIZE.width, 'mb-0.5 flex items-center bg-white/10 rounded p-0.5')}
              >
                <img src={branding.logo} alt="" className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div className={cn('font-bold', FONT_SIZES.lg)}>
                {truncateText(companyName, TRUNCATE_LIMITS.companyName)}
              </div>
            )}
            {branding.headerText && (
              <div className="opacity-80 mt-0.5" style={{ fontSize: FONT_SIZES.xs }}>
                {truncateText(branding.headerText, TRUNCATE_LIMITS.headerText)}
              </div>
            )}
          </div>
          <div className="text-right">
            <div className={cn('font-bold', FONT_SIZES.xl)}>QUOTE</div>
            <div className="opacity-80" style={{ fontSize: FONT_SIZES.xs }}>
              Q-2024-0001
            </div>
          </div>
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 p-3 flex flex-col min-h-0">
        <div className="flex justify-between text-gray-500 mb-2" style={{ fontSize: FONT_SIZES.xs }}>
          {branding.showCompanyAddress !== false && <span>{truncateText(address, TRUNCATE_LIMITS.address)}</span>}
          <span>Valid until: {getValidityDate(content.validityDays || 30)}</span>
        </div>

        {/* Line items */}
        <div className="flex-1 min-h-0">
          <div className="border-t border-b py-0.5 font-bold flex justify-between text-gray-600">
            <span>Description</span>
            <span>Amount</span>
          </div>
          {lineItems.slice(0, PREVIEW_CONFIG.maxLineItemsModern).map((item, i) => (
            <div key={i} className="py-0.5 flex justify-between border-b border-gray-100">
              <span className="truncate max-w-[55%] text-gray-600">
                {truncateText(item.description || 'Item', TRUNCATE_LIMITS.lineItemDescription)}
              </span>
              <span className="text-gray-700">{formatPreviewCurrency(item.unitPrice * item.quantity, currency)}</span>
            </div>
          ))}
          {lineItems.length > PREVIEW_CONFIG.maxLineItemsModern && (
            <div className="py-0.5 text-gray-400 text-center" style={{ fontSize: FONT_SIZES.xs }}>
              +{lineItems.length - PREVIEW_CONFIG.maxLineItemsModern} more items
            </div>
          )}
          {lineItems.length === 0 && <div className="py-1 text-gray-300 text-center">No items</div>}
        </div>

        {/* Notes and payment instructions */}
        {(content.terms || content.paymentInstructions) && (
          <div className="mt-1 space-y-0.5" style={{ fontSize: FONT_SIZES.sm }}>
            {content.paymentInstructions && (
              <div className="text-gray-400 truncate">
                Payment: {truncateText(content.paymentInstructions, TRUNCATE_LIMITS.paymentInstructions)}
              </div>
            )}
            {content.terms && (
              <div className="text-gray-400 truncate">Terms: {truncateText(content.terms, TRUNCATE_LIMITS.terms)}</div>
            )}
          </div>
        )}

        {/* Totals */}
        <div className="mt-auto pt-1 border-t border-gray-200">
          {discount > 0 && (
            <div className="flex justify-between text-gray-500" style={{ fontSize: FONT_SIZES.sm }}>
              <span>Discount</span>
              <span>-{formatPreviewCurrency(discount, currency)}</span>
            </div>
          )}
          <div className={cn('flex justify-between font-bold', FONT_SIZES.md)}>
            <span>Total ({currency})</span>
            <span style={{ color: primaryColor }}>{formatPreviewCurrency(total, currency)}</span>
          </div>
        </div>

        {/* Footer with optional page numbers */}
        {(branding.footerText || showPageNumbers) && (
          <div
            className="mt-1 pt-0.5 border-t text-gray-400 flex justify-between items-center"
            style={{ fontSize: FONT_SIZES.xs }}
          >
            <span className="truncate flex-1">
              {branding.footerText ? truncateText(branding.footerText, TRUNCATE_LIMITS.footerText) : ''}
            </span>
            {showPageNumbers && <span className="text-gray-300 ml-2">1 / 1</span>}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================
// Minimal Layout
// ============================================

function MinimalLayout({ branding, content, lineItems, tenant }: LayoutProps) {
  const primaryColor = resolveColor(branding.primaryColor, '#1f8a4c')
  const accentColor = resolveColor(branding.accentColor ?? branding.primaryColor, '#10b981')
  const companyName = resolveCompanyName(branding, tenant)
  const address = resolveAddress(tenant)
  const website = resolveWebsite(tenant)
  const currency = content.currency || DEFAULT_CONTENT.currency
  const subtotal = calculateSubtotal(lineItems)
  const discount = calculateTotalDiscount(lineItems)
  const taxRate = content.taxRate || DEFAULT_CONTENT.taxRate
  const total = subtotal + subtotal * (taxRate / 100)
  const showPageNumbers = branding.showPageNumbers !== false

  return (
    <div className={cn('h-full flex flex-col leading-tight', FONT_SIZES.base)}>
      {/* Custom header text */}
      {branding.headerText && (
        <div className="text-gray-300 text-center mb-1" style={{ fontSize: FONT_SIZES.xs }}>
          {truncateText(branding.headerText, TRUNCATE_LIMITS.headerText)}
        </div>
      )}

      {/* Centered header */}
      <div className="text-center mb-1">
        {branding.logo ? (
          <div className="flex justify-center mb-1">
            <div className={cn(LOGO_SIZE.height, LOGO_SIZE.width, 'flex items-center justify-center')}>
              <img src={branding.logo} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          </div>
        ) : (
          <div className={cn('font-bold', FONT_SIZES.lg)} style={{ color: primaryColor }}>
            {truncateText(companyName, TRUNCATE_LIMITS.companyName)}
          </div>
        )}

        {/* Accent line */}
        <div className="flex justify-center my-1">
          <div className="w-10 h-px" style={{ backgroundColor: accentColor }} />
        </div>

        <div className="text-gray-500" style={{ fontSize: FONT_SIZES.sm }}>
          Quote Q-2024-0001
        </div>
        <div className="text-gray-400" style={{ fontSize: FONT_SIZES.xs }}>
          Valid until {getValidityDate(content.validityDays || 30)}
        </div>
      </div>

      {/* Company details */}
      {branding.showCompanyAddress !== false && (
        <div className="text-center text-gray-300 mb-1" style={{ fontSize: FONT_SIZES.xs }}>
          {truncateText(address, 30)}
          {branding.showWebsite !== false && ` • ${truncateText(website, 25)}`}
        </div>
      )}

      {/* Line items */}
      <div className="flex-1 min-h-0 mt-1">
        <div className="border-t border-b border-gray-200 py-0.5 font-bold flex justify-between text-gray-600">
          <span>Item</span>
          <span>Amount</span>
        </div>
        {lineItems.slice(0, PREVIEW_CONFIG.maxLineItems).map((item, i) => (
          <div key={i} className="py-0.5 flex justify-between border-b border-gray-100">
            <span className="truncate max-w-[55%] text-gray-500">
              {truncateText(item.description || 'Item', TRUNCATE_LIMITS.lineItemDescription)}
            </span>
            <span className="text-gray-600">{formatPreviewCurrency(item.unitPrice * item.quantity, currency)}</span>
          </div>
        ))}
        {lineItems.length > PREVIEW_CONFIG.maxLineItems && (
          <div className="py-0.5 text-gray-300 text-center" style={{ fontSize: FONT_SIZES.xs }}>
            +{lineItems.length - PREVIEW_CONFIG.maxLineItems} more
          </div>
        )}
        {lineItems.length === 0 && <div className="py-1 text-gray-300 text-center">No items</div>}
      </div>

      {/* Notes and payment instructions */}
      {(content.terms || content.paymentInstructions) && (
        <div className="text-center space-y-0.5" style={{ fontSize: FONT_SIZES.sm }}>
          {content.paymentInstructions && (
            <div className="text-gray-300 truncate">
              {truncateText(content.paymentInstructions, TRUNCATE_LIMITS.paymentInstructions)}
            </div>
          )}
          {content.terms && (
            <div className="text-gray-300 truncate">{truncateText(content.terms, TRUNCATE_LIMITS.terms)}</div>
          )}
        </div>
      )}

      {/* Totals */}
      <div className="mt-auto pt-1 border-t border-gray-200 text-center">
        {discount > 0 && (
          <div className="text-gray-400" style={{ fontSize: FONT_SIZES.sm }}>
            Discount: -{formatPreviewCurrency(discount, currency)}
          </div>
        )}
        <div className="text-gray-400" style={{ fontSize: FONT_SIZES.sm }}>
          Total (incl. {taxRate}% VAT)
        </div>
        <div className={cn('font-bold', FONT_SIZES.lg)} style={{ color: primaryColor }}>
          {formatPreviewCurrency(total, currency)}
        </div>
      </div>

      {/* Footer with optional page numbers */}
      {(branding.footerText || showPageNumbers) && (
        <div
          className="mt-1 pt-0.5 text-gray-300 flex justify-center items-center gap-2"
          style={{ fontSize: FONT_SIZES.xs }}
        >
          {branding.footerText && (
            <span className="truncate">{truncateText(branding.footerText, TRUNCATE_LIMITS.footerText)}</span>
          )}
          {branding.footerText && showPageNumbers && <span>•</span>}
          {showPageNumbers && <span>1 / 1</span>}
        </div>
      )}
    </div>
  )
}

// ============================================
// Layout Component Map
// ============================================

const LAYOUT_COMPONENTS = {
  standard: StandardLayout,
  modern: ModernLayout,
  minimal: MinimalLayout,
} as const

// ============================================
// Main Component
// ============================================

/**
 * QuotePDFPreview - Renders a miniature preview of a quote PDF
 *
 * @param layout - PDF layout style (standard, modern, minimal)
 * @param branding - Branding configuration (logo, colors, header/footer, font)
 * @param content - Content configuration (terms, notes, payment instructions)
 * @param lineItems - Line items to display in the preview
 * @param tenant - Tenant data for real company information
 * @param className - Additional CSS classes
 */
export function QuotePDFPreview({
  layout,
  branding = {},
  content = {},
  lineItems = [],
  tenant = {},
  className,
}: QuotePDFPreviewProps) {
  // Load Google Fonts for preview
  useGoogleFonts()

  const mergedBranding: QuoteBranding = { ...DEFAULT_BRANDING, ...branding }
  const mergedContent: QuoteContent = { ...DEFAULT_CONTENT, ...content }
  const mergedTenant: PreviewTenantData = { ...PLACEHOLDER_TENANT, ...tenant }
  const LayoutComponent = LAYOUT_COMPONENTS[layout] || StandardLayout

  return (
    <div
      className={cn('aspect-[1/1.414] rounded-lg border bg-white p-4 overflow-hidden', className)}
      style={{
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
        fontFamily: getFontFamilyCSS(mergedBranding.fontFamily),
      }}
    >
      <LayoutComponent branding={mergedBranding} content={mergedContent} lineItems={lineItems} tenant={mergedTenant} />
    </div>
  )
}

export default QuotePDFPreview
