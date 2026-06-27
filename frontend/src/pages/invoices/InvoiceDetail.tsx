import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { FileText, Loader2, ArrowLeft, ArrowRight, CheckCircle, Briefcase } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PageContainer } from '@/components/layout'
import {
  useInvoice,
  useDeleteInvoice,
  useSendInvoice,
  useFinalizeInvoice,
  useCancelInvoice,
  useDownloadInvoicePDF,
  usePrintInvoicePDF,
  useGenerateInvoiceShareLink,
  useRevokeInvoiceShareLink,
  useRecordPayment,
  useMarkInvoicePaid,
  useInvoicePayments,
  useDeletePayment,
} from '@/hooks/api'
import type { PaymentMethod, SendInvoiceOptions } from '@/types/api'
import {
  InvoiceHeader,
  InvoiceCustomerCard,
  InvoiceLineItemsDisplay,
  InvoiceNotesDisplay,
  InvoiceQuickActions,
  InvoicePaymentHistory,
  InvoiceDetailsCard,
  InvoiceDialogs,
} from '@/components/invoices'
import { useRecentlyVisited } from '@/hooks/useRecentlyVisited'

export default function InvoiceDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  // Dialog states
  const [sendDialogOpen, setSendDialogOpen] = useState(false)
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [shareLinkDialogOpen, setShareLinkDialogOpen] = useState(false)

  // Payment form state
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentNotes, setPaymentNotes] = useState('')

  // Queries
  const { data: invoice, isLoading, error } = useInvoice(id || '')
  const { data: payments } = useInvoicePayments(id || '')

  // Track recently visited
  const { addItem: addRecentlyVisited } = useRecentlyVisited()

  useEffect(() => {
    if (invoice) {
      addRecentlyVisited({
        id: invoice.id,
        type: 'invoice',
        title: `Invoice ${invoice.invoiceNumber}`,
        subtitle: invoice.contact
          ? `${invoice.contact.firstName} ${invoice.contact.lastName}`
          : invoice.billingName || undefined,
        href: `/billing/invoices/${invoice.id}`,
      })
    }
  }, [invoice, addRecentlyVisited])

  // Mutations
  const deleteInvoiceMutation = useDeleteInvoice()
  const sendInvoiceMutation = useSendInvoice()
  const finalizeMutation = useFinalizeInvoice()
  const cancelMutation = useCancelInvoice()
  const downloadPDFMutation = useDownloadInvoicePDF()
  const printPDFMutation = usePrintInvoicePDF()
  const generateShareLinkMutation = useGenerateInvoiceShareLink()
  const revokeShareLinkMutation = useRevokeInvoiceShareLink()
  const recordPaymentMutation = useRecordPayment()
  const markPaidMutation = useMarkInvoicePaid()
  const deletePaymentMutation = useDeletePayment()

  const handleMarkPaid = () => {
    if (!id) return
    markPaidMutation.mutate(id, {
      onSuccess: (job) => {
        toast.success('Invoice paid', {
          description: `Job "${job.jobName}" created on the operations board.`,
          action: { label: 'View Job', onClick: () => navigate(`/deals/${job.jobId}`) },
        })
      },
    })
  }

  const handleFinalize = async () => {
    if (!id) return
    try {
      await finalizeMutation.mutateAsync(id)
      toast.success('Invoice finalized')
    } catch {
      // Error handled by mutation
    }
  }

  const handleSend = async (options: SendInvoiceOptions) => {
    if (!id) return
    try {
      await sendInvoiceMutation.mutateAsync({ id, options })
      toast.success('Invoice sent')
      setSendDialogOpen(false)
    } catch {
      // Error handled by mutation
    }
  }

  const handleCancel = async () => {
    if (!id) return
    if (!confirm('Are you sure you want to cancel this invoice?')) return
    try {
      await cancelMutation.mutateAsync(id)
      toast.success('Invoice cancelled')
    } catch {
      // Error handled by mutation
    }
  }

  const handleDelete = async () => {
    if (!id || !invoice) return
    if (!confirm('Are you sure you want to delete this invoice?')) return
    try {
      await deleteInvoiceMutation.mutateAsync({ id, dealId: invoice.deal?.id })
      toast.success('Invoice deleted')
      navigate('/billing?tab=invoices')
    } catch {
      // Error handled by mutation
    }
  }

  const handleDownloadPDF = async () => {
    if (!id || !invoice) return
    try {
      await downloadPDFMutation.mutateAsync({ id, invoiceNumber: invoice.invoiceNumber })
    } catch {
      // Error handled by mutation
    }
  }

  const handlePrintPDF = async () => {
    if (!id) return
    try {
      await printPDFMutation.mutateAsync({ id })
    } catch {
      // Error handled by mutation
    }
  }

  const handleGenerateShareLink = async () => {
    if (!id) return
    try {
      const result = await generateShareLinkMutation.mutateAsync({ id, expiresInDays: 30 })
      const publicUrl = `${window.location.origin}/i/${result.token}`
      navigator.clipboard.writeText(publicUrl)
      toast.success('Share link copied to clipboard')
      setShareLinkDialogOpen(false)
    } catch {
      // Error handled by mutation
    }
  }

  const handleRevokeShareLink = async () => {
    if (!id) return
    try {
      await revokeShareLinkMutation.mutateAsync(id)
      toast.success('Share link revoked')
    } catch {
      // Error handled by mutation
    }
  }

  const handleRecordPayment = async () => {
    if (!id) return
    const amount = parseFloat(paymentAmount)
    if (isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid amount')
      return
    }
    try {
      await recordPaymentMutation.mutateAsync({
        invoiceId: id,
        data: {
          amount,
          paymentMethod,
          reference: paymentReference || undefined,
          notes: paymentNotes || undefined,
        },
      })
      toast.success('Payment recorded')
      setPaymentDialogOpen(false)
      setPaymentAmount('')
      setPaymentReference('')
      setPaymentNotes('')
    } catch {
      // Error handled by mutation
    }
  }

  const handleDeletePayment = async (paymentId: string) => {
    if (!id) return
    if (!confirm('Are you sure you want to delete this payment?')) return
    try {
      await deletePaymentMutation.mutateAsync({ invoiceId: id, paymentId })
      toast.success('Payment deleted')
    } catch {
      // Error handled by mutation
    }
  }

  const handleDuplicate = () => {
    // Navigate to builder with invoice data in state for duplication
    navigate('/billing/invoices/new', { state: { duplicateFrom: invoice } })
  }

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !invoice) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <FileText className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-lg font-medium">Invoice not found</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate('/billing?tab=invoices')}>
          Back to Invoices
        </Button>
      </div>
    )
  }

  const canEdit = invoice.status === 'draft'
  const canFinalize = invoice.status === 'draft'
  const canSend = ['pending', 'viewed', 'overdue'].includes(invoice.status)
  const canCancel = !['paid', 'cancelled', 'written_off'].includes(invoice.status)
  const canDelete = invoice.status === 'draft'
  const canRecordPayment = !['paid', 'cancelled', 'written_off'].includes(invoice.status)
  // R.12: one-click Mark Paid is available on any issued, not-yet-settled invoice
  const canMarkPaid = !['draft', 'paid', 'cancelled', 'written_off'].includes(invoice.status)

  return (
    <PageContainer className="space-y-6">
      {/* Header */}
      <InvoiceHeader
        invoice={invoice}
        canEdit={canEdit}
        canFinalize={canFinalize}
        canSend={canSend}
        canCancel={canCancel}
        canDelete={canDelete}
        canRecordPayment={canRecordPayment}
        handleFinalize={handleFinalize}
        setSendDialogOpen={setSendDialogOpen}
        setPaymentAmount={setPaymentAmount}
        setPaymentDialogOpen={setPaymentDialogOpen}
        handleDownloadPDF={handleDownloadPDF}
        handlePrintPDF={handlePrintPDF}
        setShareLinkDialogOpen={setShareLinkDialogOpen}
        handleCancel={handleCancel}
        handleDelete={handleDelete}
        handleDuplicate={handleDuplicate}
        finalizePending={finalizeMutation.isPending}
      />

      {/* R.12 commercial chain — navigable links + one-click Mark Paid */}
      {(invoice.sourceQuote || invoice.createdJob || canMarkPaid) && (
        <div className="space-y-3">
          {invoice.sourceQuote && (
            <Link
              to={`/billing/quotes/${invoice.sourceQuote.id}`}
              className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm transition-colors hover:bg-muted"
            >
              <ArrowLeft className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">From quote</span>
              <span className="font-medium">{invoice.sourceQuote.quoteNumber}</span>
            </Link>
          )}
          {invoice.createdJob && (
            <Link
              to={`/deals/${invoice.createdJob.id}`}
              className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400"
            >
              <Briefcase className="h-4 w-4 flex-shrink-0" />
              <span className="font-medium">{invoice.createdJob.name}</span>
              <span className="opacity-70">({invoice.createdJob.stageName})</span>
              <ArrowRight className="ml-auto h-4 w-4" />
            </Link>
          )}
          {canMarkPaid && (
            <Button onClick={handleMarkPaid} disabled={markPaidMutation.isPending} className="w-full sm:w-auto">
              {markPaidMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle className="mr-2 h-4 w-4" />
              )}
              Mark Paid &amp; Create Job
            </Button>
          )}
        </div>
      )}

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Invoice Preview - 2 columns */}
        <div className="lg:col-span-2">
          {/* Customer & Dates */}
          <InvoiceCustomerCard invoice={invoice} />

          {/* Line Items */}
          <div className="border-t pt-6 mt-6">
            <InvoiceLineItemsDisplay invoice={invoice} />
          </div>

          {/* Notes & Terms */}
          {(invoice.notes || invoice.terms || invoice.paymentInstructions) && (
            <div className="border-t pt-6 mt-6">
              <InvoiceNotesDisplay invoice={invoice} />
            </div>
          )}
        </div>

        {/* Sidebar - 1 column */}
        <div>
          {/* Quick Actions */}
          <InvoiceQuickActions
            invoice={invoice}
            canRecordPayment={canRecordPayment}
            canSend={canSend}
            setPaymentAmount={setPaymentAmount}
            setPaymentDialogOpen={setPaymentDialogOpen}
            setSendDialogOpen={setSendDialogOpen}
            setShareLinkDialogOpen={setShareLinkDialogOpen}
            handleDownloadPDF={handleDownloadPDF}
          />

          {/* Payment History */}
          {payments && payments.length > 0 && (
            <div className="border-t pt-6 mt-6">
              <InvoicePaymentHistory payments={payments} handleDeletePayment={handleDeletePayment} />
            </div>
          )}

          {/* Invoice Details */}
          <div className="border-t pt-6 mt-6">
            <InvoiceDetailsCard invoice={invoice} />
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <InvoiceDialogs
        invoice={invoice}
        sendDialogOpen={sendDialogOpen}
        setSendDialogOpen={setSendDialogOpen}
        handleSend={handleSend}
        sendInvoicePending={sendInvoiceMutation.isPending}
        paymentDialogOpen={paymentDialogOpen}
        setPaymentDialogOpen={setPaymentDialogOpen}
        paymentAmount={paymentAmount}
        setPaymentAmount={setPaymentAmount}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        paymentReference={paymentReference}
        setPaymentReference={setPaymentReference}
        paymentNotes={paymentNotes}
        setPaymentNotes={setPaymentNotes}
        handleRecordPayment={handleRecordPayment}
        recordPaymentPending={recordPaymentMutation.isPending}
        shareLinkDialogOpen={shareLinkDialogOpen}
        setShareLinkDialogOpen={setShareLinkDialogOpen}
        handleGenerateShareLink={handleGenerateShareLink}
        handleRevokeShareLink={handleRevokeShareLink}
        generateShareLinkPending={generateShareLinkMutation.isPending}
        revokeShareLinkPending={revokeShareLinkMutation.isPending}
      />
    </PageContainer>
  )
}
