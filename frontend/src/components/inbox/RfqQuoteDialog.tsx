/**
 * RfqQuoteDialog — the hero action. Reads an RFQ email, matches each requirement
 * to the product catalog (deterministic, no LLM), previews the draft quote, and
 * creates it via the standard quotes API so it opens in the real quote editor.
 */

import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Wand2, PackageCheck, Clock, AlertCircle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useParts } from '@/hooks/api/useParts'
import { useCreateQuote } from '@/hooks/api/useQuotes'
import { matchRfqToCatalog, type CatalogPart } from '@/lib/rfqMatcher'
import type { CreateQuoteLineItem } from '@/types/api'

interface RfqQuoteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  rfqText: string
  contactId?: string | null
  accountName?: string
}

const zar = (n: number) =>
  new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(n)

export function RfqQuoteDialog({ open, onOpenChange, rfqText, contactId, accountName }: RfqQuoteDialogProps) {
  const navigate = useNavigate()
  const { data, isLoading } = useParts({ limit: 100 })
  const createQuote = useCreateQuote()

  const parts = (data?.data ?? []) as unknown as CatalogPart[]

  const result = useMemo(() => matchRfqToCatalog(rfqText, parts), [rfqText, parts])
  const subtotal = result.lines.reduce((sum, l) => sum + l.lineTotal, 0)
  const tax = subtotal * 0.15
  const total = subtotal + tax

  const handleCreate = async () => {
    if (result.lines.length === 0) return
    const lineItems: CreateQuoteLineItem[] = result.lines.map((l) => ({
      partId: l.part.id,
      description: `${l.part.partNumber} — ${l.part.partName}`,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      taxRate: 15,
    }))
    try {
      const quote = await createQuote.mutateAsync({
        contactId: contactId ?? undefined,
        currency: 'ZAR',
        notes: `Drafted from enquiry${accountName ? ` — ${accountName}` : ''}. Availability shown per line.`,
        lineItems,
      })
      toast.success('Draft quote created from enquiry')
      onOpenChange(false)
      navigate(`/billing/quotes/${quote.id}`)
    } catch (e) {
      toast.error('Could not create the quote')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-primary" />
            Draft quote from enquiry
          </DialogTitle>
          <DialogDescription>
            Matched each requirement against the live catalogue — stock, lead time and trade pricing pulled from your
            product data.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">Reading the catalogue…</div>
        ) : result.lines.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            No catalogue matches found in this enquiry.
          </div>
        ) : (
          <div className="max-h-[55vh] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 pr-2 font-medium">Requirement → matched SKU</th>
                  <th className="py-2 px-2 font-medium text-right">Qty</th>
                  <th className="py-2 px-2 font-medium text-right">Unit</th>
                  <th className="py-2 px-2 font-medium">Availability</th>
                  <th className="py-2 pl-2 font-medium text-right">Line total</th>
                </tr>
              </thead>
              <tbody>
                {result.lines.map((l, i) => (
                  <tr key={i} className="border-b last:border-0 align-top">
                    <td className="py-2 pr-2">
                      <div className="text-muted-foreground">“{l.requirement}”</div>
                      <div className="font-medium">
                        {l.part.partNumber} — {l.part.partName}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">{l.quantity}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{zar(l.unitPrice)}</td>
                    <td className="py-2 px-2">
                      <span
                        className={`inline-flex items-center gap-1 text-xs ${
                          l.inStock ? 'text-emerald-500' : 'text-amber-500'
                        }`}
                      >
                        {l.inStock ? <PackageCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                        {l.availability}
                      </span>
                    </td>
                    <td className="py-2 pl-2 text-right font-medium tabular-nums">{zar(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {result.unmatched.length > 0 && (
              <div className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-600 dark:text-amber-400">
                <div className="mb-1 flex items-center gap-1 font-medium">
                  <AlertCircle className="h-3.5 w-3.5" /> Needs manual review
                </div>
                {result.unmatched.map((u, i) => (
                  <div key={i}>
                    {u.quantity}× {u.requirement}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-col items-end gap-0.5 text-sm">
              <div className="text-muted-foreground">
                Subtotal <span className="ml-3 tabular-nums text-foreground">{zar(subtotal)}</span>
              </div>
              <div className="text-muted-foreground">
                VAT (15%) <span className="ml-3 tabular-nums text-foreground">{zar(tax)}</span>
              </div>
              <div className="text-base font-semibold">
                Total <span className="ml-3 tabular-nums">{zar(total)}</span>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={result.lines.length === 0 || createQuote.isPending}>
            {createQuote.isPending ? 'Creating…' : `Create draft quote (${result.lines.length} lines)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
