/**
 * MarketComparisonCard
 *
 * Displays market intelligence comparison for a vehicle including:
 * - Price position relative to market
 * - Market price range visualization
 * - AI analysis and recommendations
 * - Comparable listings from AutoTrader and Cars.co.za
 */

import { useState } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  BarChart2,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Skeleton } from '@/components/ui/skeleton'
import type { VehicleMarketComparison, MatchedListing, PricePosition } from '@/types/marketing-hub'

interface MarketComparisonCardProps {
  comparison: VehicleMarketComparison | null
  isLoading: boolean
  onScan: () => void
  isScanning: boolean
  message?: string
}

// Price position config
const positionConfig: Record<PricePosition, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  below: { icon: TrendingDown, color: 'text-green-600', bg: 'bg-green-100', label: 'Below Market' },
  average: { icon: Minus, color: 'text-blue-600', bg: 'bg-blue-100', label: 'At Market' },
  above: { icon: TrendingUp, color: 'text-orange-600', bg: 'bg-orange-100', label: 'Above Market' },
}

// Source logos/names
const sourceNames: Record<string, string> = {
  autotrader: 'AutoTrader',
  cars_co_za: 'Cars.co.za',
  facebook_marketplace: 'Facebook',
  gumtree: 'Gumtree',
}

/**
 * Format price in ZAR
 */
function formatPrice(price: number): string {
  return `R ${price.toLocaleString()}`
}

/**
 * PriceRangeBar - Visual representation of price position in market range
 */
function PriceRangeBar({
  vehiclePrice,
  marketLow,
  marketHigh,
  marketAverage,
}: {
  vehiclePrice: number
  marketLow: number
  marketHigh: number
  marketAverage: number
}) {
  const range = marketHigh - marketLow
  if (range === 0) return null

  // Calculate positions as percentages
  const avgPosition = ((marketAverage - marketLow) / range) * 100
  const pricePosition = Math.min(100, Math.max(0, ((vehiclePrice - marketLow) / range) * 100))

  return (
    <div className="space-y-2">
      <div className="relative h-3 bg-gradient-to-r from-green-200 via-yellow-200 to-red-200 rounded-full overflow-hidden">
        {/* Market average marker */}
        <div className="absolute top-0 bottom-0 w-0.5 bg-blue-600 z-10" style={{ left: `${avgPosition}%` }} />
        {/* Vehicle price marker */}
        <div
          className="absolute -top-0.5 -bottom-0.5 w-1 bg-foreground rounded-full z-20 ring-2 ring-white"
          style={{ left: `${pricePosition}%` }}
        />
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{formatPrice(marketLow)}</span>
        <span className="text-blue-600 font-medium">Avg: {formatPrice(marketAverage)}</span>
        <span>{formatPrice(marketHigh)}</span>
      </div>
    </div>
  )
}

/**
 * ListingCard - Individual comparable listing
 */
function ListingCard({ matched }: { matched: MatchedListing }) {
  const { listing, relevanceScore, adjustments, priceDifference } = matched

  return (
    <div className="flex gap-3 p-3 bg-muted/30 rounded-lg border border-border/50">
      {/* Image */}
      <div className="w-20 h-14 rounded bg-muted flex-shrink-0 overflow-hidden">
        {listing.imageUrl ? (
          <img
            src={listing.imageUrl}
            alt={`${listing.year} ${listing.make} ${listing.model}`}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
              e.currentTarget.parentElement!.classList.add('flex', 'items-center', 'justify-center')
              const icon = document.createElement('div')
              icon.innerHTML =
                '<svg class="h-5 w-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'
              e.currentTarget.parentElement!.appendChild(icon.firstChild!)
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ImageIcon className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium truncate">
              {listing.year} {listing.make} {listing.model}
              {listing.variant && <span className="text-muted-foreground"> {listing.variant}</span>}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <Badge variant="outline" className="text-[9px] py-0 h-4">
                {sourceNames[listing.source] || listing.source}
              </Badge>
              {listing.mileage && (
                <span className="text-[10px] text-muted-foreground">{listing.mileage.toLocaleString()} km</span>
              )}
              {listing.sellerType === 'dealer' && <span className="text-[10px] text-muted-foreground">Dealer</span>}
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-xs font-semibold">{formatPrice(listing.price)}</p>
            <p
              className={cn(
                'text-[10px]',
                priceDifference > 0 ? 'text-green-600' : priceDifference < 0 ? 'text-red-600' : 'text-muted-foreground'
              )}
            >
              {priceDifference > 0 ? '+' : ''}
              {formatPrice(priceDifference)}
            </p>
          </div>
        </div>

        {/* Relevance and adjustments */}
        <div className="flex items-center gap-2 mt-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-1">
                  <Progress value={relevanceScore} className="h-1 w-12" />
                  <span className="text-[10px] text-muted-foreground">{relevanceScore}%</span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                Relevance score based on year, mileage, and specs match
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {adjustments.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {adjustments.slice(0, 2).map((adj, i) => (
                <Badge key={i} variant="secondary" className="text-[9px] py-0 h-4">
                  {adj}
                </Badge>
              ))}
              {adjustments.length > 2 && (
                <Badge variant="secondary" className="text-[9px] py-0 h-4">
                  +{adjustments.length - 2}
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Link */}
        {listing.sourceUrl && (
          <a
            href={listing.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline mt-1"
          >
            View listing <ExternalLink className="h-2.5 w-2.5" />
          </a>
        )}
      </div>
    </div>
  )
}

/**
 * MarketComparisonCard - Main component
 */
export function MarketComparisonCard({
  comparison,
  isLoading,
  onScan,
  isScanning,
  message,
}: MarketComparisonCardProps) {
  const [showAllListings, setShowAllListings] = useState(false)

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    )
  }

  // No comparison data
  if (!comparison) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-muted-foreground" />
            Market Comparison
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <div className="mx-auto w-10 h-10 rounded-full bg-muted flex items-center justify-center mb-3">
              <BarChart2 className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground mb-1">{message || 'No market data available'}</p>
            <p className="text-[10px] text-muted-foreground mb-4">
              Scan the market to compare this vehicle's price against AutoTrader and Cars.co.za listings.
            </p>
            <Button size="sm" onClick={onScan} disabled={isScanning} className="gap-1.5">
              {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Scan Market
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  const position = positionConfig[comparison.pricePosition]
  const PositionIcon = position.icon
  const displayedListings = showAllListings ? comparison.matchedListings : comparison.matchedListings.slice(0, 3)

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-muted-foreground" />
            Market Comparison
          </CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground">
              Updated {formatDistanceToNow(new Date(comparison.comparedAt), { addSuffix: true })}
            </span>
            <Button variant="ghost" size="sm" onClick={onScan} disabled={isScanning} className="h-7 w-7 p-0">
              {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Price Position Summary */}
        <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className={cn('p-2 rounded-lg', position.bg)}>
              <PositionIcon className={cn('h-5 w-5', position.color)} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Your Price</p>
              <p className="text-lg font-semibold">{formatPrice(comparison.vehiclePrice)}</p>
            </div>
          </div>
          <div className="text-right">
            <Badge className={cn('text-xs', position.bg, position.color)}>{position.label}</Badge>
            <p className={cn('text-sm font-medium mt-1', position.color)}>
              {comparison.priceDeviation > 0 ? '+' : ''}
              {comparison.priceDeviation.toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Price Range Bar */}
        <PriceRangeBar
          vehiclePrice={comparison.vehiclePrice}
          marketLow={comparison.marketLow}
          marketHigh={comparison.marketHigh}
          marketAverage={comparison.marketAverage}
        />

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground">Market Avg</p>
            <p className="text-xs font-semibold">{formatPrice(comparison.marketAverage)}</p>
          </div>
          <div className="text-center p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground">Median</p>
            <p className="text-xs font-semibold">{formatPrice(comparison.marketMedian)}</p>
          </div>
          <div className="text-center p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground">Listings</p>
            <p className="text-xs font-semibold">{comparison.listingsCount}</p>
          </div>
        </div>

        {/* AI Analysis */}
        {comparison.aiAnalysis && (
          <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
            <p className="text-[10px] font-medium uppercase tracking-wider text-blue-600 mb-1 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              AI Analysis
            </p>
            <p className="text-xs text-blue-800 leading-relaxed">{comparison.aiAnalysis}</p>
          </div>
        )}

        {/* AI Recommendation */}
        {comparison.aiRecommendation && (
          <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-amber-600 mb-1">Recommendation</p>
                <p className="text-xs text-amber-800 leading-relaxed">{comparison.aiRecommendation}</p>
              </div>
              {comparison.suggestedPrice && (
                <div className="text-right flex-shrink-0">
                  <p className="text-[10px] text-amber-600">Suggested</p>
                  <p className="text-sm font-semibold text-amber-800">{formatPrice(comparison.suggestedPrice)}</p>
                </div>
              )}
            </div>
            {comparison.aiConfidence && (
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[10px] text-amber-600">Confidence:</span>
                <Progress value={comparison.aiConfidence * 100} className="h-1 flex-1" />
                <span className="text-[10px] text-amber-600">{Math.round(comparison.aiConfidence * 100)}%</span>
              </div>
            )}
          </div>
        )}

        {/* Comparable Listings */}
        {comparison.matchedListings.length > 0 && (
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-2">
              Comparable Listings ({comparison.matchedListings.length})
            </p>
            <div className="space-y-2">
              {displayedListings.map((matched, i) => (
                <ListingCard key={i} matched={matched} />
              ))}
            </div>
            {comparison.matchedListings.length > 3 && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full mt-2 text-xs"
                onClick={() => setShowAllListings(!showAllListings)}
              >
                {showAllListings ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5 mr-1" />
                    Show Less
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5 mr-1" />
                    Show {comparison.matchedListings.length - 3} More
                  </>
                )}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
