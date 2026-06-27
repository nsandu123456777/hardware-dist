/**
 * Public Invoice View Page (Stripe-Inspired Design)
 *
 * This page is accessible without authentication and allows external users
 * to view an invoice that has been shared via a public link.
 *
 * Route: /i/:token
 *
 * Features:
 * - View invoice details without logging in
 * - Download invoice as PDF
 * - Print invoice
 * - Pay online (if PayFast enabled)
 * - View payment status and history
 * - Mobile-responsive design
 * - Loading and error states
 */

import { useParams } from 'react-router-dom'
import {
  FileText,
  Download,
  Printer,
  AlertCircle,
  Loader2,
  CheckCircle,
  XCircle,
  CreditCard,
  Receipt,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { usePublicInvoice, useDownloadPublicInvoicePDF, useInitiatePayment } from '@/hooks/api/usePublicInvoice'
import { cn } from '@/utils/cn'
import type { InvoiceStatus } from '@/types/api'
import { INVOICE_STATUS_CONFIG, PAYMENT_METHOD_LABELS } from '@/types/api'
import { formatCurrency, formatDate } from '@/utils/format'

// Status icon mapping
const statusIcons: Record<InvoiceStatus, React.ElementType> = {
  draft: FileText,
  pending: FileText,
  sent: FileText,
  viewed: FileText,
  paid: CheckCircle,
  partially_paid: CreditCard,
  overdue: AlertCircle,
  cancelled: XCircle,
  written_off: XCircle,
}

export default function PublicInvoicePage() {
  const { token } = useParams<{ token: string }>()
  const { data: invoice, isLoading, error } = usePublicInvoice(token || '')
  const downloadPDFMutation = useDownloadPublicInvoicePDF()
  const initiatePaymentMutation = useInitiatePayment()

  const handleDownloadPDF = async () => {
    if (!invoice || !token) return
    try {
      await downloadPDFMutation.mutateAsync({ token, invoiceNumber: invoice.invoiceNumber })
      toast.success('PDF downloaded')
    } catch {
      toast.error('Failed to download PDF')
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const handlePayNow = async () => {
    if (!token) return
    try {
      const result = await initiatePaymentMutation.mutateAsync(token)
      window.location.href = result.url
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to initiate payment')
    }
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-gray-400 mx-auto" />
          <p className="mt-4 text-gray-600">Loading invoice...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <AlertCircle className="h-16 w-16 text-red-400 mx-auto" />
          <h1 className="mt-6 text-2xl font-bold text-gray-900">Invoice Not Found</h1>
          <p className="mt-3 text-gray-600">
            {error instanceof Error
              ? error.message
              : 'This invoice link is invalid or has expired. Please contact the sender for a new link.'}
          </p>
        </div>
      </div>
    )
  }

  const statusConfig = INVOICE_STATUS_CONFIG[invoice.status] || INVOICE_STATUS_CONFIG.draft
  const StatusIcon = statusIcons[invoice.status] || FileText
  const contactName = invoice.contact ? `${invoice.contact.firstName} ${invoice.contact.lastName}` : null

  const isPaid = invoice.status === 'paid'
  const isPartiallyPaid = invoice.status === 'partially_paid'
  const isOverdue = invoice.status === 'overdue'
  const isCancelled = invoice.status === 'cancelled' || invoice.status === 'written_off'
  const balanceDue = invoice.amountDue
  const canPay = invoice.paymentAvailable && !isPaid && !isCancelled && balanceDue > 0

  // Derive the business name from branch or tenant (vendor's company, not customer's)
  const businessName = invoice.branch?.name || invoice.tenant?.companyName || invoice.tenant?.name || 'Business'

  // Support email: branch overrides tenant
  const supportEmail =
    invoice.branch?.supportEmail ||
    invoice.branch?.email ||
    invoice.tenant?.supportEmail ||
    invoice.tenant?.billingEmail ||
    null

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Colored Header Banner */}
      <div className="bg-primary print:bg-gray-800">
        <div className="max-w-xl mx-auto px-4 py-8 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/20">
              <span className="text-lg font-bold text-white">Z</span>
            </div>
            <span className="text-white font-medium">{businessName}</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-xl mx-auto px-4 -mt-4 pb-12 sm:px-6">
        {/* Primary Invoice Card */}
        <Card className="overflow-hidden shadow-lg">
          <CardContent className="p-6 sm:p-8">
            {/* Invoice Header */}
            <div className="flex items-start justify-between mb-2">
              <p className="text-sm text-muted-foreground">Invoice from {businessName}</p>
              {/* Document thumbnail icon */}
              <div className="hidden sm:flex h-16 w-12 items-center justify-center rounded border border-gray-200 bg-gray-50">
                <div className="space-y-1">
                  <div className="h-1 w-6 bg-gray-300 rounded" />
                  <div className="h-1 w-8 bg-gray-200 rounded" />
                  <div className="h-1 w-5 bg-gray-200 rounded" />
                </div>
              </div>
            </div>

            {/* Large Amount */}
            <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-1">
              {formatCurrency(isPaid ? invoice.total : balanceDue, invoice.currency)}
            </h1>

            {/* Due Date */}
            <p className="text-muted-foreground mb-6">
              {isPaid ? `Paid on ${formatDate(invoice.paidAt)}` : `Due ${formatDate(invoice.dueDate)}`}
            </p>

            <Separator className="my-6" />

            {/* Download Link */}
            <button
              onClick={handleDownloadPDF}
              disabled={downloadPDFMutation.isPending}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 print:hidden"
            >
              {downloadPDFMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download invoice
            </button>

            {/* Key Details */}
            <div className="space-y-4 text-sm">
              <div className="flex">
                <span className="w-20 text-muted-foreground shrink-0">To</span>
                <span className="text-gray-900 font-medium">{contactName || invoice.billingName}</span>
              </div>
              <div className="flex">
                <span className="w-20 text-muted-foreground shrink-0">From</span>
                <span className="text-gray-900 font-medium">{businessName}</span>
              </div>
              {invoice.notes && (
                <div className="flex">
                  <span className="w-20 text-muted-foreground shrink-0">Memo</span>
                  <span className="text-gray-900">{invoice.notes}</span>
                </div>
              )}
            </div>

            {/* Pay Button */}
            {canPay && (
              <Button
                onClick={handlePayNow}
                disabled={initiatePaymentMutation.isPending}
                className="w-full mt-8 h-12 text-base font-medium bg-gray-900 hover:bg-gray-800 text-white rounded-lg"
                size="lg"
              >
                {initiatePaymentMutation.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
                Pay this invoice
              </Button>
            )}

            {/* Status Badge for non-payable states */}
            {(isPaid || isCancelled) && (
              <div className="mt-6 flex items-center justify-center">
                <Badge className={cn('gap-1.5 px-3 py-1.5', statusConfig.bgColor, statusConfig.color)}>
                  <StatusIcon className="h-4 w-4" />
                  {statusConfig.label}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status Cards */}
        {isOverdue && (
          <Card className="mt-4 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-red-900">Payment Overdue</p>
                  <p className="text-sm text-red-700">This invoice was due on {formatDate(invoice.dueDate)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {isPartiallyPaid && (
          <Card className="mt-4 border-amber-200 bg-amber-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100">
                  <CreditCard className="h-4 w-4 text-amber-600" />
                </div>
                <div>
                  <p className="font-medium text-amber-900">Partial Payment Received</p>
                  <p className="text-sm text-amber-700">
                    {formatCurrency(invoice.amountPaid, invoice.currency)} paid &middot;{' '}
                    {formatCurrency(balanceDue, invoice.currency)} remaining
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Line Items Card */}
        <Card className="mt-4">
          <CardContent className="p-6">
            <p className="text-xs text-muted-foreground mb-4">
              Invoice #{invoice.invoiceNumber}
              {invoice.status === 'draft' && '-DRAFT'}
            </p>

            {/* Line Items */}
            <div className="space-y-4">
              {invoice.lineItems.map((item) => (
                <div key={item.id} className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-gray-900">{item.product?.name || item.description}</p>
                    <p className="text-sm text-muted-foreground">Qty {item.quantity}</p>
                  </div>
                  <p className="font-medium text-gray-900">{formatCurrency(item.total, invoice.currency)}</p>
                </div>
              ))}
            </div>

            <Separator className="my-4" />

            {/* Totals */}
            <div className="space-y-2">
              {invoice.discount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <span>-{formatCurrency(invoice.discount, invoice.currency)}</span>
                </div>
              )}
              {invoice.taxAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">VAT</span>
                  <span>{formatCurrency(invoice.taxAmount, invoice.currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold pt-2">
                <span>Amount due</span>
                <span>{formatCurrency(isPaid ? 0 : balanceDue, invoice.currency)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payment History */}
        {invoice.payments && invoice.payments.length > 0 && (
          <Card className="mt-4">
            <CardContent className="p-6">
              <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                Payment History
              </h3>
              <div className="space-y-3">
                {invoice.payments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div>
                      <p className="font-medium">{formatCurrency(payment.amount, invoice.currency)}</p>
                      <p className="text-sm text-muted-foreground">
                        {PAYMENT_METHOD_LABELS[payment.paymentMethod]} &middot; {formatDate(payment.paidAt)}
                      </p>
                      {payment.reference && <p className="text-xs text-muted-foreground">Ref: {payment.reference}</p>}
                    </div>
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Payment Instructions (for manual payment) */}
        {!isPaid && !isCancelled && invoice.paymentInstructions && (
          <Card className="mt-4 print:mt-6">
            <CardContent className="p-6">
              <h3 className="text-sm font-medium mb-2">Payment Instructions</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{invoice.paymentInstructions}</p>
            </CardContent>
          </Card>
        )}

        {/* Terms */}
        {invoice.terms && (
          <Card className="mt-4">
            <CardContent className="p-6">
              <h3 className="text-sm font-medium mb-2">Terms & Conditions</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{invoice.terms}</p>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500 print:hidden">
          <p>
            Questions? Contact us at{' '}
            {supportEmail ? (
              <a href={`mailto:${supportEmail}`} className="text-primary hover:underline">
                {supportEmail}
              </a>
            ) : (
              'the sender directly'
            )}
            .
          </p>
        </div>

        {/* Print Button (floating) */}
        <div className="fixed bottom-6 right-6 print:hidden">
          <Button variant="outline" size="icon" onClick={handlePrint} className="h-10 w-10 rounded-full shadow-lg">
            <Printer className="h-4 w-4" />
          </Button>
        </div>
      </main>

      {/* Print Styles */}
      <style>{`
        @media print {
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          .print\\:hidden {
            display: none !important;
          }
          .print\\:bg-gray-800 {
            background-color: rgb(31 41 55) !important;
          }
          .print\\:mt-6 {
            margin-top: 1.5rem !important;
          }
        }
      `}</style>
    </div>
  )
}
