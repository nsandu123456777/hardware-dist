import type { Dispatch, SetStateAction } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export interface InvoiceNotesFieldsProps {
  notes: string
  paymentInstructions: string
  terms: string
  setNotes: Dispatch<SetStateAction<string>>
  setPaymentInstructions: Dispatch<SetStateAction<string>>
  setTerms: Dispatch<SetStateAction<string>>
}

/**
 * Component for entering invoice notes, payment instructions, and terms.
 * Renders inline without card wrapper - parent handles layout.
 */
export function InvoiceNotesFields({
  notes,
  paymentInstructions,
  terms,
  setNotes,
  setPaymentInstructions,
  setTerms,
}: InvoiceNotesFieldsProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="notes" className="text-xs">
          Notes
        </Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes for the customer..."
          rows={3}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="paymentInstructions" className="text-xs">
          Payment Instructions
        </Label>
        <Textarea
          id="paymentInstructions"
          value={paymentInstructions}
          onChange={(e) => setPaymentInstructions(e.target.value)}
          placeholder="Bank details, payment methods..."
          rows={3}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="terms" className="text-xs">
          Terms & Conditions
        </Label>
        <Textarea
          id="terms"
          value={terms}
          onChange={(e) => setTerms(e.target.value)}
          placeholder="Terms and conditions..."
          rows={3}
        />
      </div>
    </div>
  )
}
