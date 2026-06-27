/**
 * Public Quote View Page (Stripe-Inspired Design)
 *
 * This page is accessible without authentication and allows external users
 * to view a quote that has been shared via a public link.
 *
 * Route: /q/:token
 *
 * Features:
 * - View quote details without logging in
 * - Accept or decline quotes
 * - Add comments/questions
 * - Download quote as PDF
 * - Print quote
 * - Mobile-responsive design
 * - Loading and error states
 */

import { useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Download,
  Printer,
  AlertCircle,
  Loader2,
  CheckCircle,
  XCircle,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  usePublicQuote,
  useDownloadPublicQuotePDF,
  useAcceptQuotePublic,
  useRejectQuotePublic,
  useAddCommentPublic,
} from '@/hooks/api/usePublicQuote'
import { cn } from '@/utils/cn'
import type { RejectionCategory } from '@/types/api'
import { REJECTION_CATEGORY_LABELS, QUOTE_STATUS_CONFIG } from '@/types/api'
import { QUOTE_STATUS_ICONS } from '@/components/documents/statusIcons'
import { formatCurrency, formatDate } from '@/utils/format'

export default function PublicQuotePage() {
  const { token } = useParams<{ token: string }>()
  const { data: quote, isLoading, error } = usePublicQuote(token || '')
  const downloadPDFMutation = useDownloadPublicQuotePDF()
  const acceptMutation = useAcceptQuotePublic(token || '')
  const rejectMutation = useRejectQuotePublic(token || '')
  const commentMutation = useAddCommentPublic(token || '')

  // Dialog states
  const [showAcceptDialog, setShowAcceptDialog] = useState(false)
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  const [showCommentDialog, setShowCommentDialog] = useState(false)

  // Form states
  const [acceptMessage, setAcceptMessage] = useState('')
  const [acceptName, setAcceptName] = useState('')
  const [rejectCategory, setRejectCategory] = useState<RejectionCategory | ''>('')
  const [rejectReason, setRejectReason] = useState('')
  const [rejectName, setRejectName] = useState('')
  const [commentContent, setCommentContent] = useState('')
  const [commentAuthor, setCommentAuthor] = useState('')

  const handleDownloadPDF = async () => {
    if (!quote || !token) return
    try {
      await downloadPDFMutation.mutateAsync({ token, quoteNumber: quote.quoteNumber })
      toast.success('PDF downloaded')
    } catch {
      toast.error('Failed to download PDF')
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const handleAccept = async () => {
    try {
      await acceptMutation.mutateAsync({
        message: acceptMessage || undefined,
        respondentName: acceptName || undefined,
      })
      toast.success('Quote accepted successfully!')
      setShowAcceptDialog(false)
      setAcceptMessage('')
      setAcceptName('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to accept quote')
    }
  }

  const handleReject = async () => {
    if (!rejectCategory) {
      toast.error('Please select a reason for declining')
      return
    }
    try {
      await rejectMutation.mutateAsync({
        category: rejectCategory,
        reason: rejectReason || undefined,
        respondentName: rejectName || undefined,
      })
      toast.success('Response submitted')
      setShowRejectDialog(false)
      setRejectCategory('')
      setRejectReason('')
      setRejectName('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit response')
    }
  }

  const handleComment = async () => {
    if (!commentContent.trim()) {
      toast.error('Please enter a message')
      return
    }
    try {
      await commentMutation.mutateAsync({
        content: commentContent,
        authorName: commentAuthor || undefined,
      })
      toast.success('Message sent!')
      setShowCommentDialog(false)
      setCommentContent('')
      setCommentAuthor('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send message')
    }
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-gray-400 mx-auto" />
          <p className="mt-4 text-gray-600">Loading quote...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (error || !quote) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <AlertCircle className="h-16 w-16 text-red-400 mx-auto" />
          <h1 className="mt-6 text-2xl font-bold text-gray-900">Quote Not Found</h1>
          <p className="mt-3 text-gray-600">
            {error instanceof Error
              ? error.message
              : 'This quote link is invalid or has expired. Please contact the sender for a new link.'}
          </p>
        </div>
      </div>
    )
  }

  const statusInfo = QUOTE_STATUS_CONFIG[quote.status] || QUOTE_STATUS_CONFIG.draft
  const StatusIcon = QUOTE_STATUS_ICONS[quote.status] || QUOTE_STATUS_ICONS.draft
  const contactName = quote.contact ? `${quote.contact.firstName} ${quote.contact.lastName}` : null

  // Check if quote can be responded to
  const canRespond = ['sent', 'viewed'].includes(quote.status)
  const isAccepted = quote.status === 'accepted'
  const isRejected = quote.status === 'rejected'
  const isExpired = quote.status === 'expired'

  // Derive the business name from branch or tenant (vendor's company, not customer's)
  const businessName = quote.branch?.name || quote.tenant?.companyName || quote.tenant?.name || 'Business'

  // Support email: branch overrides tenant
  const supportEmail =
    quote.branch?.supportEmail ||
    quote.branch?.email ||
    quote.tenant?.supportEmail ||
    quote.tenant?.billingEmail ||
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
        {/* Primary Quote Card */}
        <Card className="overflow-hidden shadow-lg">
          <CardContent className="p-6 sm:p-8">
            {/* Quote Header */}
            <div className="flex items-start justify-between mb-2">
              <p className="text-sm text-muted-foreground">Quote from {businessName}</p>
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
              {formatCurrency(quote.total, quote.currency)}
            </h1>

            {/* Valid Until */}
            <p className="text-muted-foreground mb-6">
              {isAccepted
                ? `Accepted on ${formatDate(quote.respondedAt)}`
                : isRejected
                  ? `Declined on ${formatDate(quote.respondedAt)}`
                  : isExpired
                    ? `Expired on ${formatDate(quote.validUntil)}`
                    : `Valid until ${formatDate(quote.validUntil)}`}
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
              Download quote
            </button>

            {/* Key Details */}
            <div className="space-y-4 text-sm">
              <div className="flex">
                <span className="w-20 text-muted-foreground shrink-0">To</span>
                <span className="text-gray-900 font-medium">{contactName || 'Customer'}</span>
              </div>
              <div className="flex">
                <span className="w-20 text-muted-foreground shrink-0">From</span>
                <span className="text-gray-900 font-medium">{businessName}</span>
              </div>
              {quote.notes && (
                <div className="flex">
                  <span className="w-20 text-muted-foreground shrink-0">Memo</span>
                  <span className="text-gray-900">{quote.notes}</span>
                </div>
              )}
            </div>

            {/* Accept Button (primary CTA when can respond) */}
            {canRespond && (
              <Button
                onClick={() => setShowAcceptDialog(true)}
                className="w-full mt-8 h-12 text-base font-medium bg-green-600 hover:bg-green-700 text-white rounded-lg"
                size="lg"
              >
                <ThumbsUp className="mr-2 h-5 w-5" />
                Accept this quote
              </Button>
            )}

            {/* Secondary Actions */}
            {canRespond && (
              <div className="flex gap-3 mt-3 print:hidden">
                <Button variant="outline" className="flex-1" onClick={() => setShowCommentDialog(true)}>
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Ask a question
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                  onClick={() => setShowRejectDialog(true)}
                >
                  <ThumbsDown className="mr-2 h-4 w-4" />
                  Decline
                </Button>
              </div>
            )}

            {/* Status Badge for responded/expired states */}
            {(isAccepted || isRejected || isExpired) && (
              <div className="mt-6 flex items-center justify-center">
                <Badge className={cn('gap-1.5 px-3 py-1.5', statusInfo.bgColor, statusInfo.color)}>
                  <StatusIcon className="h-4 w-4" />
                  {statusInfo.label}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status Cards */}
        {isAccepted && (
          <Card className="mt-4 border-green-200 bg-green-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-green-900">Quote Accepted</p>
                  <p className="text-sm text-green-700">
                    {quote.respondedByName && `By ${quote.respondedByName} on `}
                    {formatDate(quote.respondedAt)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {isRejected && (
          <Card className="mt-4 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100">
                  <XCircle className="h-4 w-4 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-red-900">Quote Declined</p>
                  <p className="text-sm text-red-700">
                    {quote.respondedByName && `By ${quote.respondedByName} on `}
                    {formatDate(quote.respondedAt)}
                  </p>
                  {quote.rejectionCategory && (
                    <p className="text-sm text-red-600 mt-1">
                      Reason: {REJECTION_CATEGORY_LABELS[quote.rejectionCategory]}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {isExpired && (
          <Card className="mt-4 border-orange-200 bg-orange-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-100">
                  <AlertCircle className="h-4 w-4 text-orange-600" />
                </div>
                <div>
                  <p className="font-medium text-orange-900">Quote Expired</p>
                  <p className="text-sm text-orange-700">This quote was valid until {formatDate(quote.validUntil)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Line Items Card */}
        <Card className="mt-4">
          <CardContent className="p-6">
            <p className="text-xs text-muted-foreground mb-4">
              Quote #{quote.quoteNumber}
              {quote.status === 'draft' && '-DRAFT'}
            </p>

            {/* Line Items */}
            <div className="space-y-4">
              {quote.lineItems.map((item) => (
                <div key={item.id} className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-gray-900">{item.product?.name || item.description}</p>
                    <p className="text-sm text-muted-foreground">
                      Qty {item.quantity}
                      {item.discount > 0 && ` · ${item.discount}% off`}
                    </p>
                  </div>
                  <p className="font-medium text-gray-900">{formatCurrency(item.total, quote.currency)}</p>
                </div>
              ))}
            </div>

            <Separator className="my-4" />

            {/* Totals */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatCurrency(quote.subtotal, quote.currency)}</span>
              </div>
              {quote.discount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <span>-{formatCurrency(quote.discount, quote.currency)}</span>
                </div>
              )}
              {quote.taxAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">VAT</span>
                  <span>{formatCurrency(quote.taxAmount, quote.currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold pt-2">
                <span>Total</span>
                <span>{formatCurrency(quote.total, quote.currency)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Comments/Messages Card */}
        {quote.comments && quote.comments.length > 0 && (
          <Card className="mt-4">
            <CardContent className="p-6">
              <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Messages ({quote.comments.length})
              </h3>
              <div className="space-y-4">
                {quote.comments.map((comment) => (
                  <div key={comment.id} className="border-l-2 border-gray-200 pl-4">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{comment.authorName || comment.authorEmail}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(comment.createdAt)}</span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
                  </div>
                ))}
              </div>
              {canRespond && (
                <Button variant="outline" className="mt-4" onClick={() => setShowCommentDialog(true)}>
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Add a message
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Terms */}
        {quote.terms && (
          <Card className="mt-4">
            <CardContent className="p-6">
              <h3 className="text-sm font-medium mb-2">Terms & Conditions</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{quote.terms}</p>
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

      {/* Accept Dialog */}
      <Dialog open={showAcceptDialog} onOpenChange={setShowAcceptDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Accept Quote</DialogTitle>
            <DialogDescription>
              You are about to accept quote {quote.quoteNumber} for {formatCurrency(quote.total, quote.currency)}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="accept-name">Your Name (optional)</Label>
              <Input
                id="accept-name"
                placeholder="Enter your name"
                value={acceptName}
                onChange={(e) => setAcceptName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="accept-message">Message (optional)</Label>
              <Textarea
                id="accept-message"
                placeholder="Add any notes or comments..."
                value={acceptMessage}
                onChange={(e) => setAcceptMessage(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAcceptDialog(false)}>
              Cancel
            </Button>
            <Button
              className="bg-green-600 hover:bg-green-700"
              onClick={handleAccept}
              disabled={acceptMutation.isPending}
            >
              {acceptMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Accept Quote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline Quote</DialogTitle>
            <DialogDescription>
              Please let us know why you're declining this quote. Your feedback helps us improve.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="reject-category">
                Reason <span className="text-red-500">*</span>
              </Label>
              <Select value={rejectCategory} onValueChange={(value) => setRejectCategory(value as RejectionCategory)}>
                <SelectTrigger id="reject-category">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(REJECTION_CATEGORY_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="reject-reason">Additional Details (optional)</Label>
              <Textarea
                id="reject-reason"
                placeholder="Tell us more about your decision..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="reject-name">Your Name (optional)</Label>
              <Input
                id="reject-name"
                placeholder="Enter your name"
                value={rejectName}
                onChange={(e) => setRejectName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={rejectMutation.isPending || !rejectCategory}>
              {rejectMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Decline Quote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Comment Dialog */}
      <Dialog open={showCommentDialog} onOpenChange={setShowCommentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ask a Question</DialogTitle>
            <DialogDescription>
              Have a question about this quote? Send a message and we'll get back to you.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="comment-content">
                Your Message <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="comment-content"
                placeholder="Type your question or comment..."
                value={commentContent}
                onChange={(e) => setCommentContent(e.target.value)}
                rows={4}
              />
            </div>
            <div>
              <Label htmlFor="comment-author">Your Name (optional)</Label>
              <Input
                id="comment-author"
                placeholder="Enter your name"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCommentDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleComment} disabled={commentMutation.isPending || !commentContent.trim()}>
              {commentMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Send Message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
        }
      `}</style>
    </div>
  )
}
