/**
 * Document Web Preview
 *
 * Preview of the hosted quote/invoice web page.
 * Simulates how the public-facing page will look when clients view it.
 *
 * @module components/documents/preview/DocumentWebPreview
 */

import { CheckCircle, Clock, AlertCircle, Download, CreditCard } from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/utils/format'
import type { DocumentType, DocumentPreviewData, DocumentBranding, PreviewTenantData } from '../types'
import { DEFAULT_BRANDING } from '../types'

interface DocumentWebPreviewProps {
  /** Document type */
  type: DocumentType

  /** Preview data */
  data: DocumentPreviewData

  /** Branding configuration */
  branding?: DocumentBranding

  /** Tenant data */
  tenant?: PreviewTenantData

  /** Additional CSS classes */
  className?: string
}

const PLACEHOLDER_TENANT: PreviewTenantData = {
  companyName: 'Your Company',
  address: '123 Main Street, City',
  website: 'www.example.com',
}

function formatPreviewDate(dateString?: string): string {
  if (!dateString) return '--'
  try {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    return '--'
  }
}

function getStatusInfo(type: DocumentType, data: DocumentPreviewData) {
  if (type === 'quote') {
    // Check if expired
    if (data.validUntil) {
      const validDate = new Date(data.validUntil)
      if (validDate < new Date()) {
        return { label: 'Expired', color: 'text-red-600', bgColor: 'bg-red-50', icon: AlertCircle }
      }
    }
    return { label: 'Pending', color: 'text-amber-600', bgColor: 'bg-amber-50', icon: Clock }
  }

  // Invoice - simplified status
  return { label: 'Due', color: 'text-blue-600', bgColor: 'bg-blue-50', icon: Clock }
}

export function DocumentWebPreview({ type, data, branding = {}, tenant = {}, className }: DocumentWebPreviewProps) {
  const mergedBranding = { ...DEFAULT_BRANDING, ...branding }
  const mergedTenant = { ...PLACEHOLDER_TENANT, ...tenant }
  const primaryColor = mergedBranding.primaryColor || '#1f8a4c'
  const companyName = mergedBranding.companyNameOverride || mergedTenant.companyName
  const isQuote = type === 'quote'
  const status = getStatusInfo(type, data)
  const StatusIcon = status.icon

  return (
    <div className={cn('w-full max-w-[360px] overflow-hidden rounded-lg border bg-white shadow-sm', className)}>
      {/* Browser chrome mockup */}
      <div className="flex items-center gap-1.5 border-b bg-gray-100 px-3 py-2">
        <div className="flex gap-1">
          <div className="h-2 w-2 rounded-full bg-red-400" />
          <div className="h-2 w-2 rounded-full bg-yellow-400" />
          <div className="h-2 w-2 rounded-full bg-green-400" />
        </div>
        <div className="ml-2 flex-1 rounded bg-white px-2 py-0.5 text-[7px] text-gray-400">
          pay.zorah.io/{type}/{data.documentNumber || 'xxxxx'}
        </div>
      </div>

      {/* Page content */}
      <div className="p-3">
        {/* Header with logo/company */}
        <div className="mb-3 flex items-start justify-between">
          <div className="flex items-center gap-2">
            {mergedBranding.logo ? (
              <img src={mergedBranding.logo} alt="" className="h-5 w-auto object-contain" />
            ) : (
              <div className="text-[10px] font-semibold" style={{ color: primaryColor }}>
                {companyName}
              </div>
            )}
          </div>
          <div
            className={cn('flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px]', status.bgColor, status.color)}
          >
            <StatusIcon className="h-2.5 w-2.5" />
            {status.label}
          </div>
        </div>

        {/* Document title */}
        <div className="mb-3">
          <div className="text-[11px] font-semibold text-gray-900">
            {isQuote ? 'Quote' : 'Invoice'} {data.documentNumber || '#XXXX'}
          </div>
          <div className="text-[8px] text-gray-500">
            {isQuote ? 'Valid until' : 'Due'}: {formatPreviewDate(isQuote ? data.validUntil : data.dueDate)}
          </div>
        </div>

        {/* Amount highlight */}
        <div className="mb-3 rounded-lg bg-gray-50 p-2 text-center">
          <div className="text-[8px] text-gray-500">Amount {isQuote ? '' : 'Due'}</div>
          <div className="text-[14px] font-bold" style={{ color: primaryColor }}>
            {formatCurrency(data.total, data.currency)}
          </div>
        </div>

        {/* Line items preview (condensed) */}
        <div className="mb-3 space-y-1">
          <div className="text-[8px] font-medium text-gray-600">Items</div>
          {data.lineItems.slice(0, 2).map((item, i) => (
            <div key={i} className="flex justify-between text-[7px] text-gray-500">
              <span className="truncate max-w-[60%]">{item.description || 'Item'}</span>
              <span>{formatCurrency(item.unitPrice * item.quantity, data.currency)}</span>
            </div>
          ))}
          {data.lineItems.length > 2 && (
            <div className="text-[7px] text-gray-400">+{data.lineItems.length - 2} more items</div>
          )}
          {data.lineItems.length === 0 && <div className="text-[7px] text-gray-400">No items</div>}
        </div>

        {/* Action buttons (mockup) */}
        <div className="space-y-1.5">
          {isQuote ? (
            <>
              <div
                className="flex items-center justify-center gap-1 rounded py-1.5 text-[9px] font-medium text-white"
                style={{ backgroundColor: primaryColor }}
              >
                <CheckCircle className="h-3 w-3" />
                Accept Quote
              </div>
              <div className="flex items-center justify-center gap-1 rounded border py-1.5 text-[9px] font-medium text-gray-600">
                <Download className="h-3 w-3" />
                Download PDF
              </div>
            </>
          ) : (
            <>
              <div
                className="flex items-center justify-center gap-1 rounded py-1.5 text-[9px] font-medium text-white"
                style={{ backgroundColor: primaryColor }}
              >
                <CreditCard className="h-3 w-3" />
                Pay Now
              </div>
              <div className="flex items-center justify-center gap-1 rounded border py-1.5 text-[9px] font-medium text-gray-600">
                <Download className="h-3 w-3" />
                Download PDF
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="mt-3 border-t pt-2 text-center">
          <div className="text-[7px] text-gray-400">Powered by Zorah</div>
        </div>
      </div>
    </div>
  )
}

export default DocumentWebPreview
