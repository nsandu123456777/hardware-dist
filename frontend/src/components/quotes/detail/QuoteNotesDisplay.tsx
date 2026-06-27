import { FileText } from 'lucide-react'
import type { Quote } from '@/types/api'

export interface QuoteNotesDisplayProps {
  quote: Quote
}

export function QuoteNotesDisplay({ quote }: QuoteNotesDisplayProps) {
  if (!quote.notes && !quote.terms) {
    return null
  }

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <FileText className="h-3.5 w-3.5" />
        Notes & Terms
      </div>

      {quote.notes && (
        <div>
          <h4 className="mb-1 text-xs font-medium text-muted-foreground">Notes</h4>
          <p className="whitespace-pre-wrap text-sm">{quote.notes}</p>
        </div>
      )}
      {quote.terms && (
        <div>
          <h4 className="mb-1 text-xs font-medium text-muted-foreground">Terms & Conditions</h4>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{quote.terms}</p>
        </div>
      )}
    </div>
  )
}
