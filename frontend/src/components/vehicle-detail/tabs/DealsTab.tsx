import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import {
  DollarSign,
  Calendar,
  User,
  Building2,
  ArrowRight,
  Loader2,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/lib/currency'
import { useVehicleDeals } from '@/hooks/api/useDeals'
import type { Deal } from '@/types/api'

interface DealsTabProps {
  vehicleId: string
  onCreateDeal?: () => void
}

/**
 * Deal status badge with appropriate styling
 */
function DealStatusBadge({ deal }: { deal: Deal }) {
  if (deal.isWon) {
    return (
      <Badge variant="default" className="bg-green-600 hover:bg-green-600">
        Won
      </Badge>
    )
  }
  if (deal.isLost) {
    return <Badge variant="destructive">Lost</Badge>
  }
  return (
    <Badge
      variant="secondary"
      style={{
        backgroundColor: deal.stage?.color ? `${deal.stage.color}20` : undefined,
        color: deal.stage?.color || undefined,
        borderColor: deal.stage?.color || undefined,
      }}
      className="border"
    >
      {deal.stage?.name || 'Active'}
    </Badge>
  )
}

/**
 * Probability indicator
 */
function ProbabilityIndicator({ probability }: { probability?: number }) {
  if (probability === undefined || probability === null) return null

  let Icon = Minus
  let color = 'text-muted-foreground'

  if (probability >= 70) {
    Icon = TrendingUp
    color = 'text-green-600'
  } else if (probability <= 30) {
    Icon = TrendingDown
    color = 'text-red-500'
  }

  return (
    <span className={cn('flex items-center gap-1 text-xs', color)}>
      <Icon className="h-3 w-3" />
      {probability}%
    </span>
  )
}

/**
 * Individual deal card
 */
function DealCard({ deal }: { deal: Deal }) {
  return (
    <Link to={`/deals/${deal.id}`} className="block rounded-lg border p-4 hover:bg-muted/50 transition-colors group">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="text-sm font-medium truncate">{deal.name}</h4>
            <DealStatusBadge deal={deal} />
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <DollarSign className="h-3 w-3" />
              {formatCurrency(deal.value)}
            </span>
            <ProbabilityIndicator probability={deal.stage?.probability} />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
            {deal.contact && (
              <span className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {deal.contact.firstName} {deal.contact.lastName}
              </span>
            )}
            {deal.company && (
              <span className="flex items-center gap-1">
                <Building2 className="h-3 w-3" />
                {deal.company.name}
              </span>
            )}
            {deal.expectedCloseDate && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatDistanceToNow(new Date(deal.expectedCloseDate), { addSuffix: true })}
              </span>
            )}
          </div>
        </div>

        <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
      </div>
    </Link>
  )
}

/**
 * DealsTab
 *
 * Displays deals linked to this vehicle.
 */
export function DealsTab({ vehicleId, onCreateDeal }: DealsTabProps) {
  const { data, isLoading, error } = useVehicleDeals(vehicleId)
  const deals = data?.data || []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return <div className="p-6 text-center text-sm text-destructive">Failed to load deals. Please try again.</div>
  }

  if (deals.length === 0) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <ShoppingCart className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
          <h3 className="text-sm font-medium mb-1">No Deals</h3>
          <p className="text-xs text-muted-foreground mb-4">This vehicle hasn't been linked to any deals yet.</p>
          {onCreateDeal && (
            <Button size="sm" onClick={onCreateDeal}>
              Create Deal
            </Button>
          )}
        </div>
      </div>
    )
  }

  // Separate active, won, and lost deals
  const activeDeals = deals.filter((d) => !d.isWon && !d.isLost)
  const wonDeals = deals.filter((d) => d.isWon)
  const lostDeals = deals.filter((d) => d.isLost)

  return (
    <div className="p-6 space-y-6">
      {/* Summary */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span>
          {deals.length} deal{deals.length !== 1 ? 's' : ''} total
        </span>
        {wonDeals.length > 0 && <span className="text-green-600">{wonDeals.length} won</span>}
        {lostDeals.length > 0 && <span className="text-destructive">{lostDeals.length} lost</span>}
        {activeDeals.length > 0 && <span>{activeDeals.length} active</span>}
      </div>

      {/* Active Deals */}
      {activeDeals.length > 0 && (
        <section>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">Active Deals</h3>
          <div className="space-y-2">
            {activeDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        </section>
      )}

      {/* Won Deals */}
      {wonDeals.length > 0 && (
        <section>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">Won Deals</h3>
          <div className="space-y-2">
            {wonDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        </section>
      )}

      {/* Lost Deals */}
      {lostDeals.length > 0 && (
        <section>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">Lost Deals</h3>
          <div className="space-y-2">
            {lostDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
