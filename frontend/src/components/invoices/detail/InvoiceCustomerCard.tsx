import { Building2, User, ExternalLink, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/utils/format'
import type { Invoice } from '@/types/api'

export interface InvoiceCustomerCardProps {
  invoice: Invoice
}

/**
 * Component displaying invoice customer information and dates.
 *
 * Shows bill to section with company/contact info, issue date, due date,
 * and optional quote reference.
 */
export function InvoiceCustomerCard({ invoice }: InvoiceCustomerCardProps) {
  const navigate = useNavigate()

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Users className="h-3.5 w-3.5" />
        Client
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Bill To</h3>
          <div className="flex items-start gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
              {invoice.company ? (
                <Building2 className="h-4 w-4 text-muted-foreground" />
              ) : (
                <User className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
            <div>
              {invoice.company ? (
                <Button
                  variant="link"
                  className="h-auto p-0 text-base font-medium"
                  onClick={() => navigate(`/companies/${invoice.company?.id}`)}
                >
                  {invoice.company.name}
                </Button>
              ) : (
                <p className="font-medium">{invoice.billingName}</p>
              )}
              {invoice.contact && (
                <p className="text-sm text-muted-foreground">
                  {invoice.contact.firstName} {invoice.contact.lastName}
                </p>
              )}
              <p className="text-sm text-muted-foreground">{invoice.billingEmail}</p>
              {invoice.billingAddress && <p className="text-sm text-muted-foreground">{invoice.billingAddress}</p>}
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-sm text-muted-foreground">Issue Date</span>
            <span className="text-sm font-medium">{formatDate(invoice.issueDate)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-sm text-muted-foreground">Due Date</span>
            <span className="text-sm font-medium">{formatDate(invoice.dueDate)}</span>
          </div>
          {invoice.quote && (
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">From Quote</span>
              <Button
                variant="link"
                className="h-auto p-0 text-sm"
                onClick={() => navigate(`/billing/quotes/${invoice.quote?.id}`)}
              >
                {invoice.quote.quoteNumber}
                <ExternalLink className="ml-1 h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
