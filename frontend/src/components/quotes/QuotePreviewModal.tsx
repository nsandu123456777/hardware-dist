/**
 * Quote Preview Modal Component
 *
 * Displays a full-size preview of the quote PDF in a modal dialog.
 * Supports zoom controls and shows a larger, more detailed preview
 * than the inline QuotePDFPreview component.
 *
 * Features:
 * - Full A4-ratio preview that scales to fit the viewport
 * - Zoom controls (fit, 75%, 100%)
 * - All template fields displayed at readable sizes
 * - Real tenant data integration
 * - Font family preview matching PDF output
 *
 * @module components/quotes/QuotePreviewModal
 */

import { useState, useMemo } from 'react'
import { Maximize2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import { getCurrencySymbol, truncateText } from '@/utils/format'
import { useGoogleFonts, getFontFamilyCSS } from '@/utils/fonts'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import {
  DEFAULT_BRANDING,
  DEFAULT_CONTENT,
  PLACEHOLDER_TENANT,
  calculateSubtotal,
  calculateTotalDiscount,
} from './types'
import type { PDFLayout, QuoteBranding, QuoteContent, PreviewLineItem, PreviewTenantData } from './types'

// ============================================
// Types
// ============================================

export interface QuotePreviewModalProps {
  /** Whether the modal is open */
  open: boolean
  /** Callback when open state changes */
  onOpenChange: (open: boolean) => void
  /** PDF layout style */
  layout: PDFLayout
  /** Branding configuration */
  branding?: QuoteBranding
  /** Content configuration */
  content?: QuoteContent
  /** Line items to display */
  lineItems?: PreviewLineItem[]
  /** Tenant data for real company information */
  tenant?: PreviewTenantData
}

type ZoomLevel = 'fit' | '75' | '100'

// ============================================
// Constants
// ============================================

const ZOOM_OPTIONS: { value: ZoomLevel; label: string }[] = [
  { value: 'fit', label: 'Fit' },
  { value: '75', label: '75%' },
  { value: '100', label: '100%' },
]

// ============================================
// Helper Functions
// ============================================

function formatPreviewCurrency(amount: number, currency: string): string {
  return `${getCurrencySymbol(currency)}${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatPreviewDate(date: Date): string {
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })
}

function getValidityDate(days: number): Date {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date
}

function resolveCompanyName(branding: QuoteBranding, tenant: PreviewTenantData): string {
  return branding.companyNameOverride || tenant.companyName || PLACEHOLDER_TENANT.companyName!
}

function resolveColor(color: string | null | undefined, fallback: string): string {
  return color ?? fallback
}

// ============================================
// Full Preview Renderer
// ============================================

interface FullPreviewProps {
  layout: PDFLayout
  branding: QuoteBranding
  content: QuoteContent
  lineItems: PreviewLineItem[]
  tenant: PreviewTenantData
}

function FullPreviewStandard({ branding, content, lineItems, tenant }: FullPreviewProps) {
  const primaryColor = resolveColor(branding.primaryColor, '#1f8a4c')
  const companyName = resolveCompanyName(branding, tenant)
  const address = tenant.address || PLACEHOLDER_TENANT.address
  const website = tenant.website || PLACEHOLDER_TENANT.website
  const currency = content.currency || DEFAULT_CONTENT.currency
  const subtotal = calculateSubtotal(lineItems)
  const discount = calculateTotalDiscount(lineItems)
  const taxRate = content.taxRate || DEFAULT_CONTENT.taxRate
  const taxAmount = subtotal * (taxRate / 100)
  const total = subtotal + taxAmount
  const validUntil = getValidityDate(content.validityDays || 30)

  return (
    <div className="h-full flex flex-col p-8 text-sm">
      {/* Custom header text */}
      {branding.headerText && <div className="text-gray-400 text-center mb-4 text-xs">{branding.headerText}</div>}

      {/* Header */}
      <div className="flex justify-between mb-8">
        <div>
          {branding.logo ? (
            <div className="h-12 w-32 mb-2 flex items-center">
              <img src={branding.logo} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          ) : (
            <div className="font-bold text-xl mb-2" style={{ color: primaryColor }}>
              {companyName}
            </div>
          )}
          {branding.showCompanyAddress !== false && <div className="text-gray-500 text-xs">{address}</div>}
          {branding.showWebsite !== false && <div className="text-gray-500 text-xs">{website}</div>}
        </div>

        <div className="text-right">
          <div className="font-bold text-2xl text-gray-700">QUOTE</div>
          <div className="text-gray-500 text-sm">Q-2024-0001</div>
          <div className="text-gray-500 text-xs mt-2">
            <div>Issue Date: {formatPreviewDate(new Date())}</div>
            <div>Valid Until: {formatPreviewDate(validUntil)}</div>
          </div>
        </div>
      </div>

      {/* Bill To section */}
      <div className="mb-6">
        <div className="text-xs font-semibold text-gray-500 mb-1">BILL TO</div>
        <div className="font-medium">Customer Name</div>
        <div className="text-gray-500 text-sm">customer@example.com</div>
      </div>

      {/* Line items table */}
      <div className="flex-1 min-h-0 mb-6">
        <div
          className="border-t-2 border-b py-2 font-semibold flex text-xs text-gray-600"
          style={{ borderTopColor: primaryColor }}
        >
          <span className="flex-1">Description</span>
          <span className="w-16 text-center">Qty</span>
          <span className="w-24 text-right">Unit Price</span>
          <span className="w-20 text-right">Disc.</span>
          <span className="w-20 text-right">Tax %</span>
          <span className="w-24 text-right">Total</span>
        </div>
        {lineItems.length > 0 ? (
          lineItems.map((item, i) => {
            const itemTotal = item.quantity * item.unitPrice
            const discAmount = item.discount ? itemTotal * (item.discount / 100) : 0
            const lineTotal = itemTotal - discAmount
            return (
              <div key={i} className="py-2 flex text-sm border-b border-gray-100">
                <span className="flex-1 text-gray-700">{item.description || 'Item'}</span>
                <span className="w-16 text-center text-gray-600">{item.quantity}</span>
                <span className="w-24 text-right text-gray-600">{formatPreviewCurrency(item.unitPrice, currency)}</span>
                <span className="w-20 text-right text-gray-500">{item.discount ? `${item.discount}%` : '-'}</span>
                <span className="w-20 text-right text-gray-500">{taxRate}%</span>
                <span className="w-24 text-right text-gray-700">{formatPreviewCurrency(lineTotal, currency)}</span>
              </div>
            )
          })
        ) : (
          <div className="py-8 text-center text-gray-400">No line items configured</div>
        )}
      </div>

      {/* Notes, Payment Instructions, Terms */}
      {(content.notes || content.paymentInstructions || content.terms) && (
        <div className="mb-6 space-y-3 text-xs">
          {content.notes && (
            <div>
              <div className="font-semibold text-gray-600 mb-1">NOTES</div>
              <div className="text-gray-500">{content.notes}</div>
            </div>
          )}
          {content.paymentInstructions && (
            <div>
              <div className="font-semibold text-gray-600 mb-1">PAYMENT INSTRUCTIONS</div>
              <div className="text-gray-500 whitespace-pre-wrap">{content.paymentInstructions}</div>
            </div>
          )}
          {content.terms && (
            <div>
              <div className="font-semibold text-gray-600 mb-1">TERMS & CONDITIONS</div>
              <div className="text-gray-400 text-[10px]">{content.terms}</div>
            </div>
          )}
        </div>
      )}

      {/* Totals */}
      <div className="mt-auto border-t pt-4">
        <div className="flex justify-end">
          <div className="w-64 space-y-1">
            <div className="flex justify-between text-sm text-gray-600">
              <span>Subtotal</span>
              <span>{formatPreviewCurrency(subtotal + discount, currency)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-sm text-gray-600">
                <span>Discount</span>
                <span>-{formatPreviewCurrency(discount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm text-gray-600">
              <span>VAT ({taxRate}%)</span>
              <span>{formatPreviewCurrency(taxAmount, currency)}</span>
            </div>
            <div className="flex justify-between font-bold text-base pt-2 border-t">
              <span>Total</span>
              <span style={{ color: primaryColor }}>{formatPreviewCurrency(total, currency)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      {branding.footerText && (
        <div className="mt-4 pt-4 border-t text-center text-xs text-gray-400">{branding.footerText}</div>
      )}

      {/* Page number indicator */}
      {branding.showPageNumbers !== false && (
        <div className="mt-2 text-center text-[10px] text-gray-300">Page 1 of 1</div>
      )}
    </div>
  )
}

function FullPreviewModern({ branding, content, lineItems, tenant }: FullPreviewProps) {
  const primaryColor = resolveColor(branding.primaryColor, '#1f8a4c')
  const companyName = resolveCompanyName(branding, tenant)
  const address = tenant.address || PLACEHOLDER_TENANT.address
  const currency = content.currency || DEFAULT_CONTENT.currency
  const subtotal = calculateSubtotal(lineItems)
  const discount = calculateTotalDiscount(lineItems)
  const taxRate = content.taxRate || DEFAULT_CONTENT.taxRate
  const taxAmount = subtotal * (taxRate / 100)
  const total = subtotal + taxAmount
  const validUntil = getValidityDate(content.validityDays || 30)

  return (
    <div className="h-full flex flex-col">
      {/* Colored header band */}
      <div className="px-8 py-6 text-white" style={{ backgroundColor: primaryColor }}>
        <div className="flex justify-between items-start">
          <div>
            {branding.logo ? (
              <div className="h-12 w-32 mb-2 flex items-center bg-white/10 rounded p-1">
                <img src={branding.logo} alt="" className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div className="font-bold text-xl">{companyName}</div>
            )}
            {branding.headerText && <div className="opacity-80 text-sm mt-1">{branding.headerText}</div>}
          </div>
          <div className="text-right">
            <div className="font-bold text-3xl">QUOTE</div>
            <div className="opacity-80 text-sm">Q-2024-0001</div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-8 flex flex-col">
        <div className="flex justify-between text-sm text-gray-500 mb-6">
          {branding.showCompanyAddress !== false && <span>{address}</span>}
          <span>Valid until: {formatPreviewDate(validUntil)}</span>
        </div>

        {/* Bill To */}
        <div className="mb-6">
          <div className="text-xs font-semibold text-gray-500 mb-1">BILL TO</div>
          <div className="font-medium">Customer Name</div>
          <div className="text-gray-500 text-sm">customer@example.com</div>
        </div>

        {/* Line items */}
        <div className="flex-1 min-h-0 mb-6">
          <div className="border-t border-b py-2 font-semibold flex text-xs text-gray-600">
            <span className="flex-1">Description</span>
            <span className="w-16 text-center">Qty</span>
            <span className="w-24 text-right">Unit Price</span>
            <span className="w-24 text-right">Total</span>
          </div>
          {lineItems.length > 0 ? (
            lineItems.map((item, i) => {
              const itemTotal = item.quantity * item.unitPrice
              const discAmount = item.discount ? itemTotal * (item.discount / 100) : 0
              return (
                <div key={i} className="py-2 flex text-sm border-b border-gray-100">
                  <span className="flex-1 text-gray-700">{item.description || 'Item'}</span>
                  <span className="w-16 text-center text-gray-600">{item.quantity}</span>
                  <span className="w-24 text-right text-gray-600">
                    {formatPreviewCurrency(item.unitPrice, currency)}
                  </span>
                  <span className="w-24 text-right text-gray-700">
                    {formatPreviewCurrency(itemTotal - discAmount, currency)}
                  </span>
                </div>
              )
            })
          ) : (
            <div className="py-8 text-center text-gray-400">No line items configured</div>
          )}
        </div>

        {/* Payment instructions */}
        {content.paymentInstructions && (
          <div className="mb-4 text-xs">
            <div className="font-semibold text-gray-600 mb-1">PAYMENT INSTRUCTIONS</div>
            <div className="text-gray-500 whitespace-pre-wrap">{content.paymentInstructions}</div>
          </div>
        )}

        {/* Terms */}
        {content.terms && (
          <div className="mb-4 text-xs">
            <div className="font-semibold text-gray-600 mb-1">TERMS</div>
            <div className="text-gray-400">{content.terms}</div>
          </div>
        )}

        {/* Totals */}
        <div className="mt-auto border-t pt-4">
          <div className="flex justify-end">
            <div className="w-64 space-y-1">
              {discount > 0 && (
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Discount</span>
                  <span>-{formatPreviewCurrency(discount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-lg pt-2">
                <span>Total ({currency})</span>
                <span style={{ color: primaryColor }}>{formatPreviewCurrency(total, currency)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        {branding.footerText && (
          <div className="mt-4 pt-4 border-t text-center text-xs text-gray-400">{branding.footerText}</div>
        )}
      </div>
    </div>
  )
}

function FullPreviewMinimal({ branding, content, lineItems, tenant }: FullPreviewProps) {
  const primaryColor = resolveColor(branding.primaryColor, '#1f8a4c')
  const accentColor = resolveColor(branding.accentColor ?? branding.primaryColor, '#10b981')
  const companyName = resolveCompanyName(branding, tenant)
  const address = tenant.address || PLACEHOLDER_TENANT.address
  const website = tenant.website || PLACEHOLDER_TENANT.website
  const currency = content.currency || DEFAULT_CONTENT.currency
  const subtotal = calculateSubtotal(lineItems)
  const discount = calculateTotalDiscount(lineItems)
  const taxRate = content.taxRate || DEFAULT_CONTENT.taxRate
  const total = subtotal + subtotal * (taxRate / 100)
  const validUntil = getValidityDate(content.validityDays || 30)

  return (
    <div className="h-full flex flex-col p-8 text-sm">
      {/* Custom header text */}
      {branding.headerText && <div className="text-gray-300 text-center mb-4 text-xs">{branding.headerText}</div>}

      {/* Centered header */}
      <div className="text-center mb-8">
        {branding.logo ? (
          <div className="flex justify-center mb-4">
            <div className="h-12 w-32 flex items-center justify-center">
              <img src={branding.logo} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          </div>
        ) : (
          <div className="font-bold text-xl mb-4" style={{ color: primaryColor }}>
            {companyName}
          </div>
        )}

        {/* Accent line */}
        <div className="flex justify-center mb-4">
          <div className="w-16 h-0.5" style={{ backgroundColor: accentColor }} />
        </div>

        <div className="text-gray-600">Quote Q-2024-0001</div>
        <div className="text-gray-400 text-xs mt-1">
          {formatPreviewDate(new Date())} — Valid until {formatPreviewDate(validUntil)}
        </div>
      </div>

      {/* Company details */}
      {branding.showCompanyAddress !== false && (
        <div className="text-center text-gray-400 text-xs mb-6">
          {address}
          {branding.showWebsite !== false && ` • ${website}`}
        </div>
      )}

      {/* Line items */}
      <div className="flex-1 min-h-0 mb-6">
        <div className="border-t border-b border-gray-200 py-2 font-semibold flex text-xs text-gray-600">
          <span className="flex-1">Item</span>
          <span className="w-24 text-right">Amount</span>
        </div>
        {lineItems.length > 0 ? (
          lineItems.map((item, i) => {
            const itemTotal = item.quantity * item.unitPrice
            const discAmount = item.discount ? itemTotal * (item.discount / 100) : 0
            return (
              <div key={i} className="py-2 flex border-b border-gray-100">
                <span className="flex-1 text-gray-600">{item.description || 'Item'}</span>
                <span className="w-24 text-right text-gray-700">
                  {formatPreviewCurrency(itemTotal - discAmount, currency)}
                </span>
              </div>
            )
          })
        ) : (
          <div className="py-8 text-center text-gray-400">No line items configured</div>
        )}
      </div>

      {/* Payment instructions and terms */}
      {(content.paymentInstructions || content.terms) && (
        <div className="text-center mb-6 space-y-2 text-xs">
          {content.paymentInstructions && (
            <div className="text-gray-400">{truncateText(content.paymentInstructions, 100)}</div>
          )}
          {content.terms && <div className="text-gray-300">{truncateText(content.terms, 100)}</div>}
        </div>
      )}

      {/* Totals */}
      <div className="mt-auto border-t pt-4 text-center">
        {discount > 0 && (
          <div className="text-gray-400 text-xs mb-1">Discount: -{formatPreviewCurrency(discount, currency)}</div>
        )}
        <div className="text-gray-500 text-xs">Total (incl. {taxRate}% VAT)</div>
        <div className="font-bold text-xl mt-1" style={{ color: primaryColor }}>
          {formatPreviewCurrency(total, currency)}
        </div>
      </div>

      {/* Footer */}
      {branding.footerText && <div className="mt-4 text-center text-xs text-gray-300">{branding.footerText}</div>}
    </div>
  )
}

const LAYOUT_COMPONENTS = {
  standard: FullPreviewStandard,
  modern: FullPreviewModern,
  minimal: FullPreviewMinimal,
} as const

// ============================================
// Main Component
// ============================================

/**
 * QuotePreviewModal - Displays a full-size preview of a quote PDF
 */
export function QuotePreviewModal({
  open,
  onOpenChange,
  layout,
  branding = {},
  content = {},
  lineItems = [],
  tenant = {},
}: QuotePreviewModalProps) {
  // Load Google Fonts for preview
  useGoogleFonts()

  const [zoom, setZoom] = useState<ZoomLevel>('fit')

  const mergedBranding: QuoteBranding = { ...DEFAULT_BRANDING, ...branding }
  const mergedContent: QuoteContent = { ...DEFAULT_CONTENT, ...content }
  const mergedTenant: PreviewTenantData = { ...PLACEHOLDER_TENANT, ...tenant }

  const LayoutComponent = LAYOUT_COMPONENTS[layout] || LAYOUT_COMPONENTS.standard

  const zoomStyles = useMemo(() => {
    switch (zoom) {
      case '100':
        return { transform: 'scale(1)', width: '595px', height: '842px' }
      case '75':
        return { transform: 'scale(0.75)', width: '595px', height: '842px' }
      case 'fit':
      default:
        return { transform: 'scale(1)', width: '100%', height: '100%' }
    }
  }, [zoom])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center justify-between pr-8">
            <div>
              <DialogTitle className="text-sm font-semibold">Quote Preview</DialogTitle>
              <DialogDescription className="text-xs">
                {layout.charAt(0).toUpperCase() + layout.slice(1)} layout preview
              </DialogDescription>
            </div>
            <div className="flex items-center gap-1">
              {ZOOM_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  variant={zoom === option.value ? 'secondary' : 'ghost'}
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setZoom(option.value)}
                >
                  {option.value === 'fit' ? <Maximize2 className="h-3 w-3 mr-1" /> : null}
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        </DialogHeader>

        {/* Preview area */}
        <div className="flex-1 min-h-0 overflow-auto bg-gray-100 rounded-lg p-4">
          <div
            className={cn(
              'mx-auto bg-white shadow-lg origin-top-left',
              zoom === 'fit' ? 'aspect-[1/1.414] max-h-full' : ''
            )}
            style={{
              ...zoomStyles,
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
              fontFamily: getFontFamilyCSS(mergedBranding.fontFamily),
            }}
          >
            <LayoutComponent
              layout={layout}
              branding={mergedBranding}
              content={mergedContent}
              lineItems={lineItems}
              tenant={mergedTenant}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default QuotePreviewModal
