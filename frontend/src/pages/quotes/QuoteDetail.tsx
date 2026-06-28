import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  Send,
  Download,
  Copy,
  CheckCircle,
  XCircle,
  Eye,
  AlertCircle,
  AlertTriangle,
  Loader2,
  MessageSquare,
  UserCircle,
  Receipt,
  ArrowRight,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Zap, ShoppingCart } from 'lucide-react'
import { useCreateOrderFromQuote } from '@/hooks/api/useLifecycle'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import {
  QuoteHeader,
  QuoteCustomerCard,
  QuoteLineItemsDisplay,
  QuoteNotesDisplay,
  QuoteDetailsCard,
} from '@/components/quotes'
import {
  useQuote,
  useDeleteQuote,
  useSendQuote,
  useAcceptQuote,
  useRejectQuote,
  useDownloadQuotePDF,
  usePrintQuotePDF,
  useGenerateShareLink,
  useConvertQuoteToInvoice,
  type SendQuoteOptions,
} from '@/hooks/api'
import { REJECTION_CATEGORY_LABELS, QUOTE_STATUS_CONFIG } from '@/types/api'
import { formatCurrency, formatDate } from '@/utils/format'
import { useAuthStore } from '@/store/auth'
import { useRecentlyVisited } from '@/hooks/useRecentlyVisited'

export default function QuoteDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [sendDialogOpen, setSendDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [shareLinkDialogOpen, setShareLinkDialogOpen] = useState(false)
  const [shareLink, setShareLink] = useState('')

  // Send dialog state
  const [emailGreeting, setEmailGreeting] = useState('')
  const [emailMessage, setEmailMessage] = useState('')
  const [emailSignoff, setEmailSignoff] = useState('')
  const [emailRecipients, setEmailRecipients] = useState('')
  const [emailCc, setEmailCc] = useState('')
  const [emailBcc, setEmailBcc] = useState('')
  const [includePublicLink, setIncludePublicLink] = useState(true)
  const [showEmailPreview, setShowEmailPreview] = useState(false)

  // Fetch quote data
  const { data: quote, isLoading, error } = useQuote(id || '')

  // Get user and tenant from auth store for dynamic field replacement
  const { user, currentTenant } = useAuthStore()

  // Track recently visited
  const { addItem: addRecentlyVisited } = useRecentlyVisited()

  useEffect(() => {
    if (quote) {
      addRecentlyVisited({
        id: quote.id,
        type: 'quote',
        title: `Quote ${quote.quoteNumber}`,
        subtitle:
          quote.company?.name || quote.contact ? `${quote.contact?.firstName} ${quote.contact?.lastName}` : undefined,
        href: `/billing/quotes/${quote.id}`,
      })
    }
  }, [quote, addRecentlyVisited])

  // Mutations
  const deleteQuoteMutation = useDeleteQuote()
  const sendQuoteMutation = useSendQuote()
  const acceptQuoteMutation = useAcceptQuote()
  const rejectQuoteMutation = useRejectQuote()
  const downloadPDFMutation = useDownloadQuotePDF()
  const printPDFMutation = usePrintQuotePDF()
  const generateShareLinkMutation = useGenerateShareLink()
  const convertToInvoiceMutation = useConvertQuoteToInvoice()

  // Email defaults
  const getEmailDefaults = () => {
    const dealName = quote?.deal?.name || 'your project'
    return {
      greeting: 'Dear {Contact Name},',
      message: `Please find attached our quote for ${dealName}.\n\nIf you have any questions, please don't hesitate to reach out.`,
      signoff: 'Best regards,\n{Sender Name}\n{Company Name}',
    }
  }

  // Dynamic field preview replacement
  const previewDynamicFields = (text: string): string => {
    if (!quote) return text
    const contactName = quote.contact ? `${quote.contact.firstName} ${quote.contact.lastName}` : 'Valued Customer'
    const contactFirstName = quote.contact?.firstName || 'Valued'
    const contactLastName = quote.contact?.lastName || 'Customer'
    const senderName = user ? `${user.firstName} ${user.lastName}`.trim() : 'Your Name'
    const senderEmail = user?.email || 'your.email@company.com'
    const companyName = currentTenant?.companyName || currentTenant?.name || 'Your Company'

    return text
      .replace(/\{Contact Name\}/gi, contactName)
      .replace(/\{Contact First Name\}/gi, contactFirstName)
      .replace(/\{Contact Last Name\}/gi, contactLastName)
      .replace(/\{Company Name\}/gi, companyName)
      .replace(/\{Quote Number\}/gi, quote.quoteNumber)
      .replace(/\{Quote Total\}/gi, formatCurrency(quote.total))
      .replace(/\{Sender Name\}/gi, senderName)
      .replace(/\{Sender Email\}/gi, senderEmail)
  }

  // Handlers
  const handleDelete = async () => {
    try {
      await deleteQuoteMutation.mutateAsync({ id: id!, dealId: quote?.deal?.id })
      toast.success('Quote deleted')
      navigate('/billing?tab=quotes')
    } catch {
      toast.error('Failed to delete quote')
    }
  }

  const parseEmails = (str: string): string[] => {
    return str
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.length > 0 && e.includes('@'))
  }

  const handleSend = async () => {
    const options: SendQuoteOptions = {
      greeting: emailGreeting || undefined,
      message: emailMessage || undefined,
      signoff: emailSignoff || undefined,
      includePublicLink,
    }

    const to = parseEmails(emailRecipients)
    if (to.length > 0) options.to = to
    const cc = parseEmails(emailCc)
    if (cc.length > 0) options.cc = cc
    const bcc = parseEmails(emailBcc)
    if (bcc.length > 0) options.bcc = bcc

    try {
      const result = await sendQuoteMutation.mutateAsync({ id: id!, options })
      if (result.emailSent) {
        toast.success('Quote sent via email')
      } else {
        toast.success('Quote marked as sent (email not configured)')
      }
      setSendDialogOpen(false)
    } catch {
      toast.error('Failed to send quote')
    }
  }

  const openSendDialog = () => {
    const defaults = getEmailDefaults()
    setEmailGreeting(defaults.greeting)
    setEmailMessage(defaults.message)
    setEmailSignoff(defaults.signoff)
    setShowEmailPreview(false)
    setSendDialogOpen(true)
  }

  const handleDownloadPDF = async () => {
    if (!quote) return
    try {
      await downloadPDFMutation.mutateAsync({ id: id!, quoteNumber: quote.quoteNumber })
      toast.success('PDF downloaded')
    } catch {
      toast.error('Failed to download PDF')
    }
  }

  const handlePrint = async () => {
    if (!id) return
    try {
      await printPDFMutation.mutateAsync({ id })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to print quote'
      toast.error(message)
    }
  }

  const handleCopyLink = async () => {
    try {
      const result = await generateShareLinkMutation.mutateAsync({ id: id!, expiresInDays: 30 })
      await navigator.clipboard.writeText(result.url)
      setShareLink(result.url)
      setShareLinkDialogOpen(true)
      toast.success('Link copied to clipboard')
    } catch {
      toast.error('Failed to generate share link')
    }
  }

  const handleAccept = async () => {
    try {
      await acceptQuoteMutation.mutateAsync(id!)
      toast.success('Quote marked as accepted')
    } catch {
      toast.error('Failed to accept quote')
    }
  }

  const handleReject = async () => {
    try {
      await rejectQuoteMutation.mutateAsync(id!)
      toast.success('Quote marked as rejected')
    } catch {
      toast.error('Failed to reject quote')
    }
  }

  const handleDuplicate = () => {
    navigate('/billing/quotes/new', { state: { duplicateFrom: quote } })
  }

  const handleConvertToInvoice = () => {
    if (!quote) return
    convertToInvoiceMutation.mutate(quote.id, {
      onSuccess: (result) => {
        navigate(`/billing/invoices/${result.invoiceId}`)
      },
    })
  }

  // Hardware Distribution (S2/3): accept the quote and spin up a sales order.
  const createOrder = useCreateOrderFromQuote()
  const handleAcceptToOrder = async () => {
    if (!quote) return
    const order = (await createOrder.mutateAsync({ quoteId: quote.id })) as { id: string; orderNumber: string }
    toast.success(`Quote accepted — order ${order.orderNumber} created`, { description: 'Allocate stock on the order to begin fulfilment.' })
    navigate(`/orders/${order.id}`)
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Error state
  if (error || !quote) {
    return (
      <div className="flex h-96 flex-col items-center justify-center text-center">
        <AlertCircle className="mb-4 h-12 w-12 text-destructive" />
        <h3 className="text-lg font-medium">Quote not found</h3>
        <p className="mt-2 text-muted-foreground">
          {error instanceof Error ? error.message : "The quote you're looking for doesn't exist."}
        </p>
        <Button variant="outline" className="mt-4" asChild>
          <Link to="/billing?tab=quotes">Back to Quotes</Link>
        </Button>
      </div>
    )
  }

  const statusInfo = QUOTE_STATUS_CONFIG[quote.status]
  const contactName = quote.contact ? `${quote.contact.firstName} ${quote.contact.lastName}` : null
  const canEdit = quote.status === 'draft'
  const canSend = quote.status === 'draft'
  const canDelete = quote.status === 'draft'

  return (
    <PageContainer className="space-y-6">
      {/* Header */}
      <QuoteHeader
        quote={quote}
        canEdit={canEdit}
        canSend={canSend}
        canDelete={canDelete}
        handleSend={openSendDialog}
        handleDownloadPDF={handleDownloadPDF}
        handlePrintPDF={handlePrint}
        handleShareLink={handleCopyLink}
        handleDelete={() => setDeleteDialogOpen(true)}
        handleDuplicate={handleDuplicate}
      />

      {/* Price Changed Warning */}
      {quote.sentAt && quote.lastPriceChange && new Date(quote.lastPriceChange) > new Date(quote.sentAt) && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400">
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
          <div>
            <p className="font-medium">Price changed after quote was sent</p>
            <p className="text-sm opacity-80">
              This quote was sent on {formatDate(quote.sentAt)}, but prices were modified on{' '}
              {formatDate(quote.lastPriceChange)}. The client may have seen the original price.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="space-y-6 lg:col-span-2">
          {/* R.12 commercial chain — forward link to the converted invoice */}
          {quote.invoiceId && (
            <Link
              to={`/billing/invoices/${quote.invoiceId}`}
              className="flex items-center gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/30 dark:text-teal-400"
            >
              <Receipt className="h-5 w-5 flex-shrink-0" />
              <span className="font-medium">Converted to invoice</span>
              <ArrowRight className="ml-auto h-4 w-4" />
            </Link>
          )}
          <QuoteCustomerCard quote={quote} />
          <QuoteLineItemsDisplay quote={quote} />
          <QuoteNotesDisplay quote={quote} />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Zap className="h-3.5 w-3.5" />
              Quick Actions
            </div>
            <div className="space-y-2">
              {!quote.invoiceId && (
                <Button
                  className="w-full justify-start"
                  onClick={handleAcceptToOrder}
                  disabled={createOrder.isPending}
                >
                  {createOrder.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Accept &amp; create order
                </Button>
              )}
              {quote.status === 'draft' && (
                <Button
                  className="w-full justify-start"
                  variant="outline"
                  onClick={openSendDialog}
                  disabled={sendQuoteMutation.isPending}
                >
                  {sendQuoteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Send className="mr-2 h-4 w-4" />
                  Send to Client
                </Button>
              )}
              {(quote.status === 'sent' || quote.status === 'viewed') && (
                <>
                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    onClick={handleAccept}
                    disabled={acceptQuoteMutation.isPending}
                  >
                    {acceptQuoteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Mark as Accepted
                  </Button>
                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    onClick={handleReject}
                    disabled={rejectQuoteMutation.isPending}
                  >
                    {rejectQuoteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <XCircle className="mr-2 h-4 w-4" />
                    Mark as Rejected
                  </Button>
                </>
              )}
              {/* R.12 commercial chain: Convert is always available until an invoice exists */}
              {!quote.invoiceId && (
                <Button
                  className="w-full justify-start"
                  onClick={handleConvertToInvoice}
                  disabled={convertToInvoiceMutation.isPending}
                >
                  {convertToInvoiceMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Receipt className="mr-2 h-4 w-4" />
                  Convert to Invoice
                </Button>
              )}
              {quote.invoiceId && (
                <Button
                  className="w-full justify-start"
                  variant="outline"
                  onClick={() => navigate(`/billing/invoices/${quote.invoiceId}`)}
                >
                  <Receipt className="mr-2 h-4 w-4" />
                  View Invoice
                </Button>
              )}
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={handleDownloadPDF}
                disabled={downloadPDFMutation.isPending}
              >
                {downloadPDFMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Download PDF
              </Button>
              <Button variant="outline" className="w-full justify-start" onClick={handleDuplicate}>
                <Copy className="mr-2 h-4 w-4" />
                Duplicate Quote
              </Button>
            </div>
          </div>

          <div className="border-t" />

          {/* Details */}
          <QuoteDetailsCard quote={quote} />

          {/* Response Info */}
          {(quote.status === 'accepted' || quote.status === 'rejected') && (
            <>
              <div className="border-t" />
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <UserCircle className="h-3.5 w-3.5" />
                  Response Info
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <Badge className={cn('gap-1', statusInfo.bgColor, statusInfo.color)}>{statusInfo.label}</Badge>
                  </div>
                  {quote.respondedByName && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Responded by</span>
                      <span className="text-sm">{quote.respondedByName}</span>
                    </div>
                  )}
                  {quote.respondedByEmail && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Email</span>
                      <span className="text-sm text-muted-foreground">{quote.respondedByEmail}</span>
                    </div>
                  )}
                  {quote.respondedAt && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Date</span>
                      <span className="text-sm">{formatDate(quote.respondedAt)}</span>
                    </div>
                  )}
                  {quote.status === 'rejected' && quote.rejectionCategory && (
                    <>
                      <div className="border-t pt-2">
                        <span className="text-sm text-muted-foreground">Reason</span>
                        <p className="mt-1 text-sm font-medium">{REJECTION_CATEGORY_LABELS[quote.rejectionCategory]}</p>
                      </div>
                      {quote.rejectionReason && (
                        <div>
                          <span className="text-sm text-muted-foreground">Details</span>
                          <p className="mt-1 whitespace-pre-wrap text-sm">{quote.rejectionReason}</p>
                        </div>
                      )}
                    </>
                  )}
                  {quote.conversationId && (
                    <div className="border-t pt-2">
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => navigate(`/inbox?conversationId=${quote.conversationId}`)}
                      >
                        <MessageSquare className="mr-2 h-4 w-4" />
                        View Conversation
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Comments */}
          {quote.comments && quote.comments.length > 0 && (
            <>
              <div className="border-t" />
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Comments ({quote.comments.length})
                </div>
                <div className="space-y-3">
                  {quote.comments.map((comment) => (
                    <div key={comment.id} className="border-l-2 border-muted pl-3">
                      <div className="mb-1 flex items-center gap-2">
                        <span className="text-sm font-medium">{comment.authorName || comment.authorEmail}</span>
                        {comment.isInternal && (
                          <Badge variant="outline" className="text-xs">
                            Internal
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">{formatDate(comment.createdAt)}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm">{comment.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Send Quote Dialog */}
      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">Send Quote</DialogTitle>
            <DialogDescription className="text-xs">
              {quote.contact?.email
                ? `Send this quote to ${contactName} at ${quote.contact.email}`
                : 'Enter recipient email address(es)'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            {/* Recipients */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="recipients" className="text-xs">
                  To
                </Label>
                <Input
                  id="recipients"
                  placeholder={quote.contact?.email || 'email@example.com'}
                  value={emailRecipients}
                  onChange={(e) => setEmailRecipients(e.target.value)}
                />
                {quote.contact?.email && <p className="text-xs text-muted-foreground">Leave blank for contact email</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc" className="text-xs">
                  CC (optional)
                </Label>
                <Input
                  id="cc"
                  placeholder="cc@example.com"
                  value={emailCc}
                  onChange={(e) => setEmailCc(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bcc" className="text-xs">
                  BCC (optional)
                </Label>
                <Input
                  id="bcc"
                  placeholder="bcc@example.com"
                  value={emailBcc}
                  onChange={(e) => setEmailBcc(e.target.value)}
                />
              </div>
            </div>

            <Separator />

            {/* Email Content */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-medium">Email Content</h4>
                  <p className="text-[10px] text-muted-foreground">
                    Use dynamic fields: {'{Contact Name}'}, {'{Company Name}'}, {'{Sender Name}'}, {'{Quote Number}'},{' '}
                    {'{Quote Total}'}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setShowEmailPreview(!showEmailPreview)}>
                  <Eye className="mr-2 h-4 w-4" />
                  {showEmailPreview ? 'Hide Preview' : 'Show Preview'}
                </Button>
              </div>

              {!showEmailPreview ? (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="greeting" className="text-xs">
                      Greeting
                    </Label>
                    <Input
                      id="greeting"
                      value={emailGreeting}
                      onChange={(e) => setEmailGreeting(e.target.value)}
                      placeholder="Dear {Contact Name},"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="message" className="text-xs">
                      Message
                    </Label>
                    <Textarea
                      id="message"
                      value={emailMessage}
                      onChange={(e) => setEmailMessage(e.target.value)}
                      rows={4}
                      placeholder="Your message here..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signoff" className="text-xs">
                      Sign-off
                    </Label>
                    <Textarea
                      id="signoff"
                      value={emailSignoff}
                      onChange={(e) => setEmailSignoff(e.target.value)}
                      rows={3}
                      placeholder="Best regards,&#10;{Sender Name}&#10;{Company Name}"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-4 rounded-lg border bg-white p-6 text-gray-900">
                  <div className="border-b border-gray-200 pb-4 text-center">
                    <div className="text-lg font-semibold text-gray-800">Quote {quote.quoteNumber}</div>
                  </div>
                  <div className="space-y-4 text-sm text-gray-700">
                    <p>{previewDynamicFields(emailGreeting)}</p>
                    <p className="whitespace-pre-wrap">{previewDynamicFields(emailMessage)}</p>
                    <div className="my-4 rounded-lg bg-gray-50 p-4 text-gray-700">
                      <div className="flex justify-between py-1">
                        <span className="font-medium text-gray-600">Quote Number:</span>
                        <span className="text-gray-900">{quote.quoteNumber}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-medium text-gray-600">Total Amount:</span>
                        <span className="font-bold text-gray-900">{formatCurrency(quote.total)}</span>
                      </div>
                      {quote.validUntil && (
                        <div className="flex justify-between py-1">
                          <span className="font-medium text-gray-600">Valid Until:</span>
                          <span className="text-gray-900">{formatDate(quote.validUntil)}</span>
                        </div>
                      )}
                    </div>
                    {includePublicLink && (
                      <p className="text-blue-600">
                        <strong>View Quote Online:</strong> [Link will be included]
                      </p>
                    )}
                    <p className="whitespace-pre-wrap border-t border-gray-200 pt-4 text-gray-700">
                      {previewDynamicFields(emailSignoff)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <Separator />

            <div className="flex items-center space-x-2">
              <Checkbox
                id="includeLink"
                checked={includePublicLink}
                onCheckedChange={(checked) => setIncludePublicLink(checked === true)}
              />
              <Label htmlFor="includeLink" className="text-sm font-normal">
                Include a link to view the quote online
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSend} disabled={sendQuoteMutation.isPending}>
              {sendQuoteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Send className="mr-2 h-4 w-4" />
              Send Quote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Share Link Dialog */}
      <Dialog open={shareLinkDialogOpen} onOpenChange={setShareLinkDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Share Link</DialogTitle>
            <DialogDescription className="text-xs">
              Anyone with this link can view the quote (valid for 30 days).
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center space-x-2 py-4">
            <Input value={shareLink} readOnly className="flex-1" />
            <Button
              onClick={() => {
                navigator.clipboard.writeText(shareLink)
                toast.success('Copied to clipboard')
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShareLinkDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Quote</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete quote &quot;{quote.quoteNumber}&quot;? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteQuoteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}
