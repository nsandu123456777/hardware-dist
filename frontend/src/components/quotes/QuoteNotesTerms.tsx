import type { Dispatch, SetStateAction } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export interface QuoteNotesTermsProps {
  notes: string
  setNotes: Dispatch<SetStateAction<string>>
  terms: string
  setTerms: Dispatch<SetStateAction<string>>
}

/**
 * Component for editing quote notes and terms & conditions.
 * Renders inline without card wrapper - parent handles layout.
 */
export function QuoteNotesTerms({ notes, setNotes, terms, setTerms }: QuoteNotesTermsProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label className="text-xs">Notes</Label>
        <Textarea
          placeholder="Add any notes or special instructions..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Terms & Conditions</Label>
        <Textarea
          placeholder="Terms and conditions..."
          value={terms}
          onChange={(e) => setTerms(e.target.value)}
          rows={4}
        />
      </div>
    </div>
  )
}
