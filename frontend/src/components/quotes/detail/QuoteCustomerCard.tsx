import { Building2, User, MapPin, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/utils/format'
import type { Quote } from '@/types/api'

export interface QuoteCustomerCardProps {
  quote: Quote
}

export function QuoteCustomerCard({ quote }: QuoteCustomerCardProps) {
  const navigate = useNavigate()

  const contactName = quote.contact ? `${quote.contact.firstName} ${quote.contact.lastName}` : null

  // For automotive: use branch name; otherwise use company name
  const fromName = quote.branch?.name || quote.template?.branding?.companyNameOverride || 'Your Company'

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Users className="h-3.5 w-3.5" />
        Client
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Bill To */}
        <div>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Bill To</h3>
          <div className="flex items-start gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
              {quote.company ? (
                <Building2 className="h-4 w-4 text-muted-foreground" />
              ) : (
                <User className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
            <div>
              {quote.company ? (
                <Button
                  variant="link"
                  className="h-auto p-0 text-base font-medium"
                  onClick={() => navigate(`/companies/${quote.company?.id}`)}
                >
                  {quote.company.name}
                </Button>
              ) : contactName ? (
                <p className="font-medium">{contactName}</p>
              ) : (
                <p className="font-medium text-muted-foreground">No customer</p>
              )}
              {quote.company && contactName && <p className="text-sm text-muted-foreground">{contactName}</p>}
              {quote.contact?.email && <p className="text-sm text-muted-foreground">{quote.contact.email}</p>}
            </div>
          </div>
        </div>

        {/* From */}
        <div>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">From</h3>
          <div className="flex items-start gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">{fromName}</p>
              {quote.branch?.code && <p className="text-xs text-muted-foreground">{quote.branch.code}</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Dates */}
      <div className="grid gap-2 border-t pt-4 md:grid-cols-2">
        <div className="flex justify-between">
          <span className="text-sm text-muted-foreground">Created</span>
          <span className="text-sm font-medium">{formatDate(quote.createdAt)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-sm text-muted-foreground">Valid Until</span>
          <span className="text-sm font-medium">{quote.validUntil ? formatDate(quote.validUntil) : 'No expiry'}</span>
        </div>
      </div>

      {/* Vehicle (automotive) */}
      {quote.vehicle && (
        <div className="border-t pt-4">
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Vehicle</h3>
          <p className="font-medium">
            {quote.vehicle.year} {quote.vehicle.make} {quote.vehicle.model}
            {quote.vehicle.variant && ` ${quote.vehicle.variant}`}
          </p>
          <p className="text-sm text-muted-foreground">Stock #{quote.vehicle.stockNumber}</p>
        </div>
      )}

      {/* Deal reference */}
      {quote.deal && (
        <div className="border-t pt-4">
          <div className="flex justify-between">
            <span className="text-sm text-muted-foreground">Deal</span>
            <Button variant="link" className="h-auto p-0 text-sm" onClick={() => navigate(`/deals/${quote.deal?.id}`)}>
              {quote.deal.name}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
