import { Link } from 'react-router-dom'
import { ArrowUpDown, MapPin, Gauge, User } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { TradeInStatusBadge } from './TradeInStatusBadge'
import { formatCurrency } from '@/lib/currency'
import type { TradeIn } from '@/types/trade-in'

// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Image: aspect-[4/3] → aspect-[16/10] (current)
// - Placeholder icon: h-16 w-16 → h-8 w-8 (current)
// - CardContent padding: p-4 → p-3 (current)
// - Title: text-lg → text-sm (current)
// - Variant: text-sm → text-xs (current)
// - Details row: text-sm → text-xs (current)
// - Contact row: text-sm → text-xs (current)
// - Price: text-lg → text-sm (current)
// =============================================================================

interface TradeInCardProps {
  tradeIn: TradeIn
}

export function TradeInCard({ tradeIn }: TradeInCardProps) {
  const primaryContact = tradeIn.contacts?.find((c) => c.isPrimary)
  const imageUrl = tradeIn.primaryImage?.thumbnailUrl || tradeIn.primaryImage?.url

  return (
    <Link to={`/trade-ins/${tradeIn.id}`}>
      <Card className="overflow-hidden hover:shadow-lg transition-shadow h-full">
        {/* Image - ORIGINAL: aspect-[4/3], icon h-16 w-16 */}
        <div className="aspect-[16/10] bg-muted relative">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`${tradeIn.year} ${tradeIn.make} ${tradeIn.model}`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <ArrowUpDown className="h-8 w-8 text-muted-foreground/50 rotate-90" />
            </div>
          )}
          <div className="absolute top-2 right-2">
            <TradeInStatusBadge tradeInId={tradeIn.id} status={tradeIn.status} />
          </div>
        </div>

        {/* ORIGINAL: p-4 */}
        <CardContent className="p-3">
          {/* Title - ORIGINAL: text-lg */}
          <h3 className="font-semibold text-sm truncate">
            {tradeIn.year} {tradeIn.make} {tradeIn.model}
          </h3>
          {/* ORIGINAL: text-sm */}
          {tradeIn.variant && <p className="text-xs text-muted-foreground truncate">{tradeIn.variant}</p>}

          {/* VIN */}
          {tradeIn.vin && <p className="text-xs text-muted-foreground mt-1 font-mono">{tradeIn.vin}</p>}

          {/* Details - ORIGINAL: mt-3 text-sm */}
          <div className="flex flex-wrap gap-2 mt-2 text-xs text-muted-foreground">
            {tradeIn.mileage > 0 && (
              <span className="flex items-center gap-1">
                <Gauge className="h-3 w-3" />
                {tradeIn.mileage.toLocaleString()} {tradeIn.mileageUnit}
              </span>
            )}
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {tradeIn.branch.code}
            </span>
          </div>

          {/* Contact - ORIGINAL: text-sm */}
          {primaryContact && (
            <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
              <User className="h-3 w-3" />
              <span className="truncate">
                {primaryContact.contact.firstName} {primaryContact.contact.lastName}
              </span>
            </div>
          )}

          {/* Offered Value - ORIGINAL: mt-3 pt-3, text-lg */}
          <div className="mt-2 pt-2 border-t">
            {tradeIn.offeredValue ? (
              <span className="text-sm font-bold">{formatCurrency(tradeIn.offeredValue, tradeIn.currency)}</span>
            ) : (
              <span className="text-xs text-muted-foreground">Pending appraisal</span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
