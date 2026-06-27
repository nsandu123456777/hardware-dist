/**
 * SendClaimFormDialog Component
 *
 * Dialog for sending F&I claim form link to customer via email.
 * Features:
 * - Email recipient configuration (to, cc, bcc)
 * - Customizable greeting, message, and signoff
 * - Dynamic field replacement preview
 * - Email preview toggle
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Loader2, Mail, ChevronDown, ChevronUp, Eye } from 'lucide-react'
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
import { useSendFIClaimV2Form } from '@/hooks/api'
import { useAuthStore } from '@/store/auth'
import { toast } from 'sonner'
import type { FIClaimV2 } from '@/types/fi'
import { FI_CLAIM_TYPE_CONFIG } from '@/types/fi'

interface SendClaimFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  claim: FIClaimV2
}

export function SendClaimFormDialog({ open, onOpenChange, claim }: SendClaimFormDialogProps) {
  const { user, currentTenant } = useAuthStore()
  const sendClaimForm = useSendFIClaimV2Form()

  // Form state
  const [toEmails, setToEmails] = useState('')
  const [showCcBcc, setShowCcBcc] = useState(false)
  const [ccEmails, setCcEmails] = useState('')
  const [bccEmails, setBccEmails] = useState('')
  const [subject, setSubject] = useState('')
  const [greeting, setGreeting] = useState('')
  const [message, setMessage] = useState('')
  const [signoff, setSignoff] = useState('')
  const [showEmailPreview, setShowEmailPreview] = useState(false)

  // Derived values
  const companyName = currentTenant?.companyName || currentTenant?.name || 'Company'
  const claimTypeLabel = FI_CLAIM_TYPE_CONFIG[claim.claimType]?.label || claim.claimType
  const customerName = claim.customerName || 'Valued Customer'
  const customerFirstName = claim.customerFirstName || customerName.split(' ')[0] || 'Valued'
  const senderName = user ? `${user.firstName} ${user.lastName}`.trim() : 'Team'

  // Track whether defaults have been initialized (to avoid re-setting on every render)
  const defaultsInitializedRef = useRef(false)

  // Get email defaults - memoized callback to avoid hook dependency issues
  const getEmailDefaults = useCallback(() => {
    return {
      toEmails: claim.customerEmail || '',
      greeting: `Dear ${customerFirstName},`,
      message: `We need you to complete your ${claimTypeLabel.toLowerCase()} claim form. Please click the link below to provide the required information and upload any supporting documents.`,
      signoff: `Best regards,\n${senderName}\n${companyName}`,
    }
  }, [claim.customerEmail, customerFirstName, claimTypeLabel, senderName, companyName])

  // Initialize defaults when dialog opens
  useEffect(() => {
    if (open && !defaultsInitializedRef.current) {
      defaultsInitializedRef.current = true
      const defaults = getEmailDefaults()
      setToEmails(defaults.toEmails)
      setGreeting(defaults.greeting)
      setMessage(defaults.message)
      setSignoff(defaults.signoff)
    }
    if (!open) {
      defaultsInitializedRef.current = false
    }
  }, [open, getEmailDefaults])

  // Dynamic field replacement for preview - memoized to maintain stable reference
  const branchName = claim.branch?.name || ''
  const previewDynamicFields = useCallback(
    (text: string): string => {
      return text
        .replace(/\{Customer Name\}/gi, customerName)
        .replace(/\{Customer First Name\}/gi, customerFirstName)
        .replace(/\{Company Name\}/gi, companyName)
        .replace(/\{Claim Type\}/gi, claimTypeLabel)
        .replace(/\{Branch Name\}/gi, branchName)
        .replace(/\{Sender Name\}/gi, senderName)
    },
    [customerName, customerFirstName, companyName, claimTypeLabel, branchName, senderName]
  )

  // Preview content
  const previewGreeting = useMemo(() => previewDynamicFields(greeting), [greeting, previewDynamicFields])
  const previewMessage = useMemo(() => previewDynamicFields(message), [message, previewDynamicFields])
  const previewSignoff = useMemo(() => previewDynamicFields(signoff), [signoff, previewDynamicFields])
  const previewSubject = useMemo(
    () => (subject ? previewDynamicFields(subject) : `Complete Your ${claimTypeLabel} Claim Form - ${companyName}`),
    [subject, previewDynamicFields, claimTypeLabel, companyName]
  )

  const handleSend = async () => {
    const to = toEmails
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e)

    if (to.length === 0) {
      toast.error('Please enter at least one recipient email')
      return
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    for (const email of to) {
      if (!emailRegex.test(email)) {
        toast.error(`Invalid email address: ${email}`)
        return
      }
    }

    const cc = ccEmails
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e)

    const bcc = bccEmails
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e)

    try {
      await sendClaimForm.mutateAsync({
        id: claim.id,
        data: {
          to,
          cc: cc.length > 0 ? cc : undefined,
          bcc: bcc.length > 0 ? bcc : undefined,
          subject: subject || undefined,
          greeting: greeting || undefined,
          message: message || undefined,
          signoff: signoff || undefined,
        },
      })
      toast.success('Claim form email sent successfully')
      onOpenChange(false)
      resetForm()
    } catch {
      toast.error('Failed to send email. Please check your email configuration.')
    }
  }

  const resetForm = () => {
    setToEmails('')
    setShowCcBcc(false)
    setCcEmails('')
    setBccEmails('')
    setSubject('')
    setGreeting('')
    setMessage('')
    setSignoff('')
    setShowEmailPreview(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) resetForm()
        onOpenChange(isOpen)
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Send Claim Form
          </DialogTitle>
          <DialogDescription>Send the claim form link to the customer via email</DialogDescription>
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
              placeholder="customer@example.com"
            />
            <p className="text-xs text-muted-foreground">Separate multiple emails with commas</p>
          </div>

          {/* CC/BCC Toggle */}
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowCcBcc(!showCcBcc)} className="h-8 px-2">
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
              placeholder={`Complete Your ${claimTypeLabel} Claim Form - {Company Name}`}
            />
            <p className="text-xs text-muted-foreground">Leave blank to use default</p>
          </div>

          {/* Dynamic Fields Help */}
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs font-medium text-muted-foreground">Available dynamic fields:</p>
            <p className="text-xs text-muted-foreground mt-1">
              {'{Customer Name}'}, {'{Customer First Name}'}, {'{Company Name}'}, {'{Claim Type}'}, {'{Branch Name}'},{' '}
              {'{Sender Name}'}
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
                  placeholder="Dear {Customer First Name},"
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
                <div className="text-lg font-semibold text-gray-800">{previewSubject}</div>
              </div>
              <div className="space-y-4 text-sm text-gray-700">
                <p>{previewGreeting}</p>
                <p className="whitespace-pre-wrap">{previewMessage}</p>
                <div className="my-4">
                  <button
                    type="button"
                    disabled
                    className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md font-medium"
                  >
                    Complete Claim Form
                  </button>
                </div>
                <p className="text-xs text-gray-500">Or copy and paste this link into your browser:</p>
                <p className="text-xs text-blue-600">[Link will be included in the email]</p>
                <p className="whitespace-pre-wrap pt-4 border-t border-gray-200 text-gray-700">{previewSignoff}</p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={sendClaimForm.isPending}>
            {sendClaimForm.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send Email
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
