import type { Dispatch, SetStateAction } from 'react'
import { useState, useEffect, useRef, useCallback } from 'react'
import { Loader2, Copy, ChevronDown, ChevronUp, Eye } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Invoice, PaymentMethod, SendInvoiceOptions } from '@/types/api'
import { PAYMENT_METHOD_LABELS } from '@/types/api'
import { useAuthStore } from '@/store/auth'
import { formatCurrency, formatDate } from '@/utils/format'

export interface InvoiceDialogsProps {
  invoice: Invoice

  // Send Dialog
  sendDialogOpen: boolean
  setSendDialogOpen: Dispatch<SetStateAction<boolean>>
  handleSend: (options: SendInvoiceOptions) => Promise<void>
  sendInvoicePending: boolean

  // Payment Dialog
  paymentDialogOpen: boolean
  setPaymentDialogOpen: Dispatch<SetStateAction<boolean>>
  paymentAmount: string
  setPaymentAmount: Dispatch<SetStateAction<string>>
  paymentMethod: PaymentMethod
  setPaymentMethod: Dispatch<SetStateAction<PaymentMethod>>
  paymentReference: string
  setPaymentReference: Dispatch<SetStateAction<string>>
  paymentNotes: string
  setPaymentNotes: Dispatch<SetStateAction<string>>
  handleRecordPayment: () => Promise<void>
  recordPaymentPending: boolean

  // Share Link Dialog
  shareLinkDialogOpen: boolean
  setShareLinkDialogOpen: Dispatch<SetStateAction<boolean>>
  handleGenerateShareLink: () => Promise<void>
  handleRevokeShareLink: () => Promise<void>
  generateShareLinkPending: boolean
  revokeShareLinkPending: boolean
}

/**
 * Component containing all invoice-related dialogs.
 *
 * Includes:
 * - Send Invoice Dialog
 * - Record Payment Dialog
 * - Share Link Dialog
 */
export function InvoiceDialogs({
  invoice,
  sendDialogOpen,
  setSendDialogOpen,
  handleSend,
  sendInvoicePending,
  paymentDialogOpen,
  setPaymentDialogOpen,
  paymentAmount,
  setPaymentAmount,
  paymentMethod,
  setPaymentMethod,
  paymentReference,
  setPaymentReference,
  paymentNotes,
  setPaymentNotes,
  handleRecordPayment,
  recordPaymentPending,
  shareLinkDialogOpen,
  setShareLinkDialogOpen,
  handleGenerateShareLink,
  handleRevokeShareLink,
  generateShareLinkPending,
  revokeShareLinkPending,
}: InvoiceDialogsProps) {
  // Get user and tenant from auth store for dynamic field replacement
  const { user, currentTenant } = useAuthStore()

  // Send Dialog state
  const [toEmails, setToEmails] = useState<string>(invoice.billingEmail || '')
  const [showCcBcc, setShowCcBcc] = useState(false)
  const [ccEmails, setCcEmails] = useState<string>('')
  const [bccEmails, setBccEmails] = useState<string>('')
  const [subject, setSubject] = useState<string>('')
  const [greeting, setGreeting] = useState<string>('')
  const [message, setMessage] = useState<string>('')
  const [signoff, setSignoff] = useState<string>('')
  const [includePublicLink, setIncludePublicLink] = useState<boolean>(true)
  const [linkExpiresInDays, setLinkExpiresInDays] = useState<number>(30)
  const [showEmailPreview, setShowEmailPreview] = useState(false)

  // Track whether we've initialized email defaults for this dialog session
  const emailDefaultsInitializedRef = useRef(false)

  // Default email templates with dynamic fields
  const getEmailDefaults = useCallback(() => {
    const dealName = invoice.deal?.name || 'your project'
    return {
      greeting: 'Dear {Contact Name},',
      message: `Please find attached invoice ${invoice.invoiceNumber} for ${dealName}.\n\nPayment is due by {Due Date}. If you have any questions, please don't hesitate to reach out.`,
      signoff: 'Best regards,\n{Sender Name}\n{Company Name}',
    }
  }, [invoice.deal?.name, invoice.invoiceNumber])

  // Initialize email defaults when dialog opens (once per session)
  useEffect(() => {
    if (sendDialogOpen && !emailDefaultsInitializedRef.current) {
      emailDefaultsInitializedRef.current = true
      const defaults = getEmailDefaults()
      setGreeting(defaults.greeting)
      setMessage(defaults.message)
      setSignoff(defaults.signoff)
    }
    // Reset initialization flag when dialog closes
    if (!sendDialogOpen) {
      emailDefaultsInitializedRef.current = false
    }
  }, [sendDialogOpen, getEmailDefaults])

  // Dynamic field preview replacement (client-side for preview only)
  // Uses auth store for sender/company info to match backend behavior
  const previewDynamicFields = (text: string): string => {
    if (!invoice) return text

    // Contact info from invoice
    const contactName = invoice.contact ? `${invoice.contact.firstName} ${invoice.contact.lastName}` : 'Valued Customer'
    const contactFirstName = invoice.contact?.firstName || 'Valued'
    const contactLastName = invoice.contact?.lastName || 'Customer'

    // Sender info from auth store (matches backend: user.firstName + user.lastName)
    const senderName = user ? `${user.firstName} ${user.lastName}`.trim() : 'Your Name'
    const senderEmail = user?.email || 'your.email@company.com'

    // Company name from tenant (matches backend: tenant.companyName || tenant.name)
    const companyName = currentTenant?.companyName || currentTenant?.name || 'Your Company'

    return text
      .replace(/\{Contact Name\}/gi, contactName)
      .replace(/\{Contact First Name\}/gi, contactFirstName)
      .replace(/\{Contact Last Name\}/gi, contactLastName)
      .replace(/\{Company Name\}/gi, companyName)
      .replace(/\{Invoice Number\}/gi, invoice.invoiceNumber)
      .replace(/\{Invoice Total\}/gi, formatCurrency(invoice.total))
      .replace(/\{Amount Due\}/gi, formatCurrency(invoice.amountDue))
      .replace(/\{Due Date\}/gi, formatDate(invoice.dueDate))
      .replace(/\{Sender Name\}/gi, senderName)
      .replace(/\{Sender Email\}/gi, senderEmail)
  }

  const handleSendWithOptions = async () => {
    const options: SendInvoiceOptions = {
      to: toEmails
        .split(',')
        .map((e) => e.trim())
        .filter((e) => e),
      cc: ccEmails
        .split(',')
        .map((e) => e.trim())
        .filter((e) => e),
      bcc: bccEmails
        .split(',')
        .map((e) => e.trim())
        .filter((e) => e),
      subject: subject || undefined,
      greeting: greeting || undefined,
      message: message || undefined,
      signoff: signoff || undefined,
      includePublicLink,
      linkExpiresInDays,
    }

    // Remove empty arrays
    if (options.to && options.to.length === 0) delete options.to
    if (options.cc && options.cc.length === 0) delete options.cc
    if (options.bcc && options.bcc.length === 0) delete options.bcc

    await handleSend(options)
  }

  return (
    <>
      {/* Send Dialog */}
      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Send Invoice</DialogTitle>
            <DialogDescription>Send invoice {invoice.invoiceNumber} to your customer</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* To Field */}
            <div className="space-y-2">
              <Label htmlFor="to">To *</Label>
              <Input
                id="to"
                type="email"
                value={toEmails}
                onChange={(e) => setToEmails(e.target.value)}
                placeholder="customer@example.com, additional@example.com"
              />
              <p className="text-xs text-muted-foreground">Separate multiple emails with commas</p>
            </div>

            {/* CC/BCC Toggle */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowCcBcc(!showCcBcc)}
              className="h-8 px-2"
            >
              {showCcBcc ? <ChevronUp className="mr-1 h-4 w-4" /> : <ChevronDown className="mr-1 h-4 w-4" />}
              {showCcBcc ? 'Hide' : 'Show'} CC/BCC
            </Button>

            {/* CC/BCC Fields */}
            {showCcBcc && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="cc">CC</Label>
                  <Input
                    id="cc"
                    type="email"
                    value={ccEmails}
                    onChange={(e) => setCcEmails(e.target.value)}
                    placeholder="cc@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bcc">BCC</Label>
                  <Input
                    id="bcc"
                    type="email"
                    value={bccEmails}
                    onChange={(e) => setBccEmails(e.target.value)}
                    placeholder="bcc@example.com"
                  />
                </div>
              </>
            )}

            {/* Subject */}
            <div className="space-y-2">
              <Label htmlFor="subject">Subject (optional)</Label>
              <Input
                id="subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={`Invoice ${invoice.invoiceNumber} from {Company Name}`}
              />
              <p className="text-xs text-muted-foreground">Leave blank to use default</p>
            </div>

            {/* Dynamic Fields Help */}
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-xs font-medium text-muted-foreground">Available dynamic fields:</p>
              <p className="text-xs text-muted-foreground mt-1">
                {'{Contact Name}'}, {'{Contact First Name}'}, {'{Contact Last Name}'}, {'{Company Name}'},{' '}
                {'{Invoice Number}'}, {'{Invoice Total}'}, {'{Amount Due}'}, {'{Due Date}'}, {'{Sender Name}'},{' '}
                {'{Sender Email}'}
              </p>
            </div>

            {/* Preview Toggle */}
            <div className="flex justify-end">
              <Button variant="outline" size="sm" type="button" onClick={() => setShowEmailPreview(!showEmailPreview)}>
                <Eye className="mr-2 h-4 w-4" />
                {showEmailPreview ? 'Hide Preview' : 'Show Preview'}
              </Button>
            </div>

            {!showEmailPreview ? (
              <>
                {/* Greeting */}
                <div className="space-y-2">
                  <Label htmlFor="greeting">Greeting</Label>
                  <Input
                    id="greeting"
                    value={greeting}
                    onChange={(e) => setGreeting(e.target.value)}
                    placeholder="Dear {Contact Name},"
                  />
                </div>

                {/* Message Body */}
                <div className="space-y-2">
                  <Label htmlFor="message">Message</Label>
                  <Textarea
                    id="message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={4}
                    placeholder="Your message here..."
                  />
                </div>

                {/* Sign-off */}
                <div className="space-y-2">
                  <Label htmlFor="signoff">Sign-off</Label>
                  <Textarea
                    id="signoff"
                    value={signoff}
                    onChange={(e) => setSignoff(e.target.value)}
                    rows={3}
                    placeholder={`Best regards,\n{Sender Name}\n{Company Name}`}
                  />
                </div>
              </>
            ) : (
              /* Email Preview */
              <div className="rounded-lg border bg-white p-6 space-y-4 text-gray-900">
                <div className="text-center pb-4 border-b border-gray-200">
                  <div className="text-lg font-semibold text-gray-800">Invoice {invoice.invoiceNumber}</div>
                </div>
                <div className="space-y-4 text-sm text-gray-700">
                  <p>{previewDynamicFields(greeting)}</p>
                  <p className="whitespace-pre-wrap">{previewDynamicFields(message)}</p>
                  <div className="bg-gray-50 rounded-lg p-4 my-4 text-gray-700">
                    <div className="flex justify-between py-1">
                      <span className="font-medium text-gray-600">Invoice Number:</span>
                      <span className="text-gray-900">{invoice.invoiceNumber}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="font-medium text-gray-600">Total Amount:</span>
                      <span className="font-bold text-gray-900">{formatCurrency(invoice.total)}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="font-medium text-gray-600">Amount Due:</span>
                      <span className="font-bold text-orange-600">{formatCurrency(invoice.amountDue)}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="font-medium text-gray-600">Due Date:</span>
                      <span className="text-gray-900">{formatDate(invoice.dueDate)}</span>
                    </div>
                  </div>
                  {includePublicLink && (
                    <p className="text-blue-600">
                      <strong>View Invoice Online:</strong> [Link will be included]
                    </p>
                  )}
                  <p className="whitespace-pre-wrap pt-4 border-t border-gray-200 text-gray-700">
                    {previewDynamicFields(signoff)}
                  </p>
                </div>
              </div>
            )}

            {/* Public Link Options */}
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="includeLink"
                  checked={includePublicLink}
                  onCheckedChange={(checked) => setIncludePublicLink(checked as boolean)}
                />
                <Label htmlFor="includeLink" className="cursor-pointer font-normal">
                  Include public viewing link
                </Label>
              </div>
              {includePublicLink && (
                <div className="space-y-2 pl-6">
                  <Label htmlFor="linkExpiry">Link expires in (days)</Label>
                  <Input
                    id="linkExpiry"
                    type="number"
                    min="1"
                    max="365"
                    value={linkExpiresInDays}
                    onChange={(e) => setLinkExpiresInDays(parseInt(e.target.value) || 30)}
                    className="w-24"
                  />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendWithOptions} disabled={sendInvoicePending}>
              {sendInvoicePending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Send Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>Record a payment for invoice {invoice.invoiceNumber}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="method">Payment Method</Label>
              <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reference">Reference (optional)</Label>
              <Input
                id="reference"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Bank reference, transaction ID..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="Additional notes..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRecordPayment} disabled={recordPaymentPending}>
              {recordPaymentPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Record Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Share Link Dialog */}
      <Dialog open={shareLinkDialogOpen} onOpenChange={setShareLinkDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Invoice</DialogTitle>
            <DialogDescription>
              {invoice.publicToken
                ? 'This invoice has an active share link.'
                : 'Generate a public link to share this invoice.'}
            </DialogDescription>
          </DialogHeader>
          {invoice.publicToken && (
            <div className="rounded-lg border p-3">
              <p className="mb-2 text-sm font-medium">Current Link</p>
              <div className="flex items-center gap-2">
                <Input readOnly value={`${window.location.origin}/i/${invoice.publicToken}`} className="flex-1" />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/i/${invoice.publicToken}`)
                    toast.success('Copied to clipboard')
                  }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            {invoice.publicToken ? (
              <>
                <Button variant="outline" onClick={handleRevokeShareLink} disabled={revokeShareLinkPending}>
                  Revoke Link
                </Button>
                <Button onClick={handleGenerateShareLink}>Generate New Link</Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setShareLinkDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleGenerateShareLink} disabled={generateShareLinkPending}>
                  {generateShareLinkPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Generate Link
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
