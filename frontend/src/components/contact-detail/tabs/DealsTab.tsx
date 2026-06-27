/**
 * DealsTab.tsx - Contact Deals Management Tab
 *
 * This component displays all sales deals (opportunities) associated
 * with a contact. It provides a comprehensive view of the contact's
 * sales history and current pipeline status.
 *
 * Features:
 * - Summary cards showing deal counts and values
 * - Deals grouped by status (Active, Won, Lost)
 * - Expandable deal cards with full details
 * - Vehicle information for automotive deals
 * - Owner and timeline information
 * - Direct links to full deal pages
 *
 * For automotive dealerships, deals typically represent vehicle
 * purchase opportunities and include vehicle-specific details.
 *
 * Layout:
 * - Top: Summary statistics (active/won/lost counts and values)
 * - Middle: Add deal button
 * - Bottom: Grouped deal lists with expandable cards
 *
 * @module DealsTab
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Briefcase,
  Plus,
  Loader2,
  Trophy,
  XCircle,
  ChevronDown,
  ChevronUp,
  Calendar,
  User,
  Car,
  ExternalLink,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/currency'
import type { Deal } from '@/types/api'

/**
 * Props for the DealsTab component
 *
 * @property contactId - The contact's ID (used for creating new deals)
 * @property deals - Array of all deals for this contact
 * @property isLoading - Whether deals are still loading
 */
interface DealsTabProps {
  contactId: string
  deals: Deal[]
  isLoading: boolean
}

/**
 * DealsTab - Sales opportunity management for a contact
 *
 * Displays deals in three categories:
 * 1. Active - Deals still in the pipeline
 * 2. Won - Successfully closed deals
 * 3. Lost - Deals that didn't close
 *
 * Each deal card can be expanded to show additional details
 * including vehicle info, owner, and timeline.
 */
export function DealsTab({ contactId, deals, isLoading }: DealsTabProps) {
  // =========================================================================
  // DEAL GROUPING AND CALCULATIONS
  // =========================================================================

  // Group deals by their status (active, won, or lost)
  const activeDeals = deals.filter((d) => !d.isWon && !d.isLost)
  const wonDeals = deals.filter((d) => d.isWon)
  const lostDeals = deals.filter((d) => d.isLost)

  // Calculate total values for summary cards
  const totalActive = activeDeals.reduce((sum, d) => sum + d.value, 0)
  const totalWon = wonDeals.reduce((sum, d) => sum + d.value, 0)

  // Track which deals are expanded (using Set for O(1) lookup)
  const [expandedDeals, setExpandedDeals] = useState<Set<string>>(new Set())

  /**
   * Toggle a deal's expanded/collapsed state
   * Uses a Set to allow multiple deals to be expanded simultaneously
   */
  const toggleDeal = (dealId: string) => {
    setExpandedDeals((prev) => {
      const next = new Set(prev)
      if (next.has(dealId)) {
        next.delete(dealId)
      } else {
        next.add(dealId)
      }
      return next
    })
  }

  // =========================================================================
  // DEAL CARD COMPONENT
  // =========================================================================

  /**
   * DealCard - Expandable card showing deal details
   *
   * Header shows:
   * - Deal name with won/lost indicators
   * - Current stage badge
   * - Value and expected close date
   * - Expand/collapse chevron
   *
   * Expanded section shows:
   * - Vehicle information (automotive)
   * - Deal owner
   * - Timeline (created, expected close)
   * - Description
   * - Link to full deal page
   */
  const DealCard = ({ deal }: { deal: Deal }) => {
    const isExpanded = expandedDeals.has(deal.id)

    return (
      <div className="rounded-lg border bg-card overflow-hidden">
        {/* Clickable Header */}
        <button
          type="button"
          onClick={() => toggleDeal(deal.id)}
          className="w-full p-3 text-left hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium truncate">{deal.name}</p>
                {deal.isWon && <Trophy className="h-3.5 w-3.5 text-green-500 shrink-0" />}
                {deal.isLost && <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Badge
                  variant="secondary"
                  className={cn(
                    'text-[10px] font-medium',
                    deal.isWon && 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
                    deal.isLost && 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
                    !deal.isWon && !deal.isLost && 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                  )}
                >
                  {deal.stage?.name || 'Unknown'}
                </Badge>
                {deal.probability && !deal.isWon && !deal.isLost && (
                  <span className="text-[10px] text-muted-foreground">{deal.probability}% probability</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <p className="text-sm font-bold text-green-600 dark:text-green-400">{formatCurrency(deal.value)}</p>
                {deal.expectedCloseDate && (
                  <p className="text-[10px] text-muted-foreground">
                    Close: {format(parseISO(deal.expectedCloseDate), 'MMM d')}
                  </p>
                )}
              </div>
              {isExpanded ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
          </div>
        </button>

        {/* Expandable Details */}
        {isExpanded && (
          <div className="px-3 pb-3 border-t bg-muted/20">
            <div className="pt-3 space-y-3">
              {/* Vehicle Info */}
              {deal.vehicle && (
                <div className="flex items-start gap-2">
                  <Car className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-medium">Vehicle</p>
                    <p className="text-xs text-muted-foreground">
                      {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
                      {deal.vehicle.stockNumber && ` • Stock #${deal.vehicle.stockNumber}`}
                    </p>
                  </div>
                </div>
              )}

              {/* Owner */}
              {deal.owner && (
                <div className="flex items-start gap-2">
                  <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-medium">Owner</p>
                    <p className="text-xs text-muted-foreground">
                      {deal.owner.firstName} {deal.owner.lastName}
                    </p>
                  </div>
                </div>
              )}

              {/* Dates */}
              <div className="flex items-start gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium">Timeline</p>
                  <p className="text-xs text-muted-foreground">
                    Created: {format(parseISO(deal.createdAt), 'MMM d, yyyy')}
                    {deal.expectedCloseDate && (
                      <> • Expected: {format(parseISO(deal.expectedCloseDate), 'MMM d, yyyy')}</>
                    )}
                  </p>
                </div>
              </div>

              {/* Description */}
              {deal.description && (
                <div className="text-xs text-muted-foreground bg-muted/50 rounded p-2">{deal.description}</div>
              )}

              {/* View Full Deal Link */}
              <Link
                to={`/deals/${deal.id}`}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                View full deal
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>
        )}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (deals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Briefcase className="h-10 w-10 text-muted-foreground/50 mb-3" />
        <h3 className="text-sm font-medium">No deals yet</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">Create a deal to track sales opportunities</p>
        <Button size="sm" asChild>
          <Link to={`/deals/new?contactId=${contactId}`}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Create Deal
          </Link>
        </Button>
      </div>
    )
  }

  // =========================================================================
  // MAIN RENDER
  // =========================================================================

  return (
    <div className="p-4 space-y-6">
      {/* =====================================================================
          SUMMARY STATISTICS CARDS
          Three columns showing active, won, and lost deal metrics
          ===================================================================== */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border p-3 text-center">
          <p className="text-xs text-muted-foreground">Active</p>
          <p className="text-lg font-semibold">{activeDeals.length}</p>
          <p className="text-xs text-muted-foreground">{formatCurrency(totalActive)}</p>
        </div>
        <div className="rounded-lg border p-3 text-center bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
          <p className="text-xs text-green-600 dark:text-green-400">Won</p>
          <p className="text-lg font-semibold text-green-700 dark:text-green-300">{wonDeals.length}</p>
          <p className="text-xs text-green-600 dark:text-green-400">{formatCurrency(totalWon)}</p>
        </div>
        <div className="rounded-lg border p-3 text-center">
          <p className="text-xs text-muted-foreground">Lost</p>
          <p className="text-lg font-semibold">{lostDeals.length}</p>
        </div>
      </div>

      {/* ADD DEAL BUTTON - Links to deal creation with contact pre-filled */}
      <div className="flex justify-end">
        <Button size="sm" variant="outline" asChild>
          <Link to={`/deals/new?contactId=${contactId}`}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Add Deal
          </Link>
        </Button>
      </div>

      {/* =====================================================================
          ACTIVE DEALS SECTION
          Deals still in the sales pipeline
          ===================================================================== */}
      {activeDeals.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Active Deals ({activeDeals.length})
          </h3>
          <div className="space-y-2">
            {activeDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        </section>
      )}

      {/* =====================================================================
          WON DEALS SECTION
          Successfully closed deals (highlighted in green)
          ===================================================================== */}
      {wonDeals.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Won Deals ({wonDeals.length})
          </h3>
          <div className="space-y-2">
            {wonDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        </section>
      )}

      {/* =====================================================================
          LOST DEALS SECTION
          Deals that didn't close (for reference and analysis)
          ===================================================================== */}
      {lostDeals.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Lost Deals ({lostDeals.length})
          </h3>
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
