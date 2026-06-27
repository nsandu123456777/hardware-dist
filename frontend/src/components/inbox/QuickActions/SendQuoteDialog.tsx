/**
 * SendQuoteDialog Component
 *
 * Allows user to select an existing quote or create a new one,
 * then insert a quote link into the message composer.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, Check, Loader2, Plus, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/utils/cn'
import { useQuotes } from '@/hooks/api/useQuotes'
import type { Quote } from '@/types/api'

interface SendQuoteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInsert: (text: string) => void
  contactId: string | null
}

type Mode = 'select' | 'create'

const defaultMessage = 'Hi, please find the quote attached below. Let me know if you have any questions.'

export function SendQuoteDialog({ open, onOpenChange, onInsert, contactId }: SendQuoteDialogProps) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('select')
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null)
  const [customMessage, setCustomMessage] = useState(defaultMessage)

  // Fetch quotes for this contact (or all quotes if no contact)
  const { data: quotesData, isLoading } = useQuotes(
    contactId ? { contactId, status: 'sent' } : { status: 'sent', limit: 20 }
  )

  const quotes = quotesData?.data || []
  const selectedQuote = quotes.find((q) => q.id === selectedQuoteId)

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount)
  }

  const getQuoteStatusBadge = (status: Quote['status']) => {
    const styles: Record<Quote['status'], string> = {
      draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
      sent: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      viewed: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
      accepted: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      expired: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
      converted: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
    }
    return styles[status] || styles.draft
  }

  const generateQuoteLink = (quote: Quote): string => {
    // Link to the quote detail page
    return `${window.location.origin}/billing/quotes/${quote.id}`
  }

  const handleInsert = () => {
    if (!selectedQuote) return

    const quoteLink = generateQuoteLink(selectedQuote)
    const message = `${customMessage}\n\nQuote: ${selectedQuote.quoteNumber} - ${formatCurrency(selectedQuote.total, selectedQuote.currency)}\nView quote: ${quoteLink}`

    onInsert(message)
    onOpenChange(false)
    resetState()
  }

  const handleCreateNew = () => {
    // Navigate to quote builder with contact pre-filled
    const params = new URLSearchParams()
    if (contactId) params.set('contactId', contactId)
    navigate(`/billing/quotes/new?${params.toString()}`)
    onOpenChange(false)
    resetState()
  }

  const resetState = () => {
    setMode('select')
    setSelectedQuoteId(null)
    setCustomMessage(defaultMessage)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) resetState()
        onOpenChange(isOpen)
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Send Quote
          </DialogTitle>
          <DialogDescription>Share a quote with this contact</DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {/* Mode Selection */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('select')}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg border-2 p-3 cursor-pointer transition-colors',
                'hover:bg-muted',
                mode === 'select' ? 'border-primary bg-primary/5' : 'border-muted'
              )}
            >
              <FileText className="h-4 w-4" />
              Select Existing
            </button>
            <button
              type="button"
              onClick={() => setMode('create')}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg border-2 p-3 cursor-pointer transition-colors',
                'hover:bg-muted',
                mode === 'create' ? 'border-primary bg-primary/5' : 'border-muted'
              )}
            >
              <Plus className="h-4 w-4" />
              Create New
            </button>
          </div>

          {/* Select Existing Quote */}
          {mode === 'select' && (
            <>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : quotes.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-10 w-10 mx-auto text-muted-foreground/50" />
                  <p className="mt-2 text-sm text-muted-foreground">No quotes found for this contact.</p>
                  <Button variant="link" size="sm" onClick={() => setMode('create')} className="mt-2">
                    Create a new quote
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {quotes.map((quote) => (
                    <div
                      key={quote.id}
                      onClick={() => setSelectedQuoteId(quote.id)}
                      className={cn(
                        'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
                        selectedQuoteId === quote.id ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                      )}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setSelectedQuoteId(quote.id)
                        }
                      }}
                    >
                      <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium truncate">{quote.quoteNumber}</p>
                          <span
                            className={cn(
                              'text-xs px-2 py-0.5 rounded-full capitalize',
                              getQuoteStatusBadge(quote.status)
                            )}
                          >
                            {quote.status}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(quote.total, quote.currency)}
                          {quote.contact && (
                            <>
                              {' '}
                              &bull; {quote.contact.firstName} {quote.contact.lastName}
                            </>
                          )}
                        </p>
                      </div>
                      {selectedQuoteId === quote.id && <Check className="h-4 w-4 text-primary shrink-0" />}
                    </div>
                  ))}
                </div>
              )}

              {/* Custom Message */}
              {selectedQuote && (
                <div className="space-y-2">
                  <Label htmlFor="quote-message">Message</Label>
                  <Textarea
                    id="quote-message"
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                </div>
              )}

              {/* Preview */}
              {selectedQuote && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">Preview:</p>
                  <p className="text-sm whitespace-pre-wrap">{customMessage}</p>
                  <p className="text-sm mt-2">
                    <span className="font-medium">Quote:</span> {selectedQuote.quoteNumber} -{' '}
                    {formatCurrency(selectedQuote.total, selectedQuote.currency)}
                  </p>
                  <p className="text-sm text-primary">View quote: {generateQuoteLink(selectedQuote)}</p>
                </div>
              )}
            </>
          )}

          {/* Create New Quote */}
          {mode === 'create' && (
            <div className="text-center py-6">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <p className="mt-3 text-sm text-muted-foreground">
                You'll be redirected to the quote builder to create a new quote.
              </p>
              {contactId && <p className="text-xs text-muted-foreground mt-1">The contact will be pre-selected.</p>}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {mode === 'select' ? (
            <Button onClick={handleInsert} disabled={!selectedQuoteId}>
              Insert Quote Link
            </Button>
          ) : (
            <Button onClick={handleCreateNew}>
              <ExternalLink className="h-4 w-4 mr-2" />
              Open Quote Builder
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
