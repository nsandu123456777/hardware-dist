import { Trash2, Banknote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDateTime } from '@/utils/format'
import type { PaymentTransaction } from '@/types/api'
import { PAYMENT_METHOD_LABELS } from '@/types/api'

export interface InvoicePaymentHistoryProps {
  payments: PaymentTransaction[]
  handleDeletePayment: (paymentId: string) => Promise<void>
}

/**
 * Component displaying payment history for an invoice.
 *
 * Shows list of payments with amount, method, date, and delete option.
 */
export function InvoicePaymentHistory({ payments, handleDeletePayment }: InvoicePaymentHistoryProps) {
  if (!payments || payments.length === 0) {
    return null
  }

  return (
    <div className="space-y-3">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Banknote className="h-3.5 w-3.5" />
        Payment History
      </div>

      <div className="space-y-2">
        {payments.map((payment) => (
          <div key={payment.id} className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="font-medium">{formatCurrency(payment.amount)}</p>
              <p className="text-xs text-muted-foreground">
                {PAYMENT_METHOD_LABELS[payment.paymentMethod]} • {formatDateTime(payment.paidAt)}
              </p>
              {payment.reference && <p className="text-xs text-muted-foreground">Ref: {payment.reference}</p>}
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDeletePayment(payment.id)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
