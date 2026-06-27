/**
 * CustomerFICoverageCard
 *
 * Displays a customer's F&I coverage (active and expired products).
 * Used on Contact Detail and Claims Detail pages.
 */

import { Shield, CheckCircle2, XCircle, Package } from 'lucide-react'
import { parseISO, isPast, differenceInDays, format } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

export interface FIProduct {
  id: string
  productName: string
  productType: string
  providerName: string | null
  status: string
  termMonths: number | null
  coverageKm: number | null
  contractStartDate: string | null
  contractEndDate: string | null
  sellPrice: number
  isExpired: boolean
  isActive: boolean
  dealId: string
  dealName: string
  claimCount: number
}

interface CustomerFICoverageCardProps {
  fiProducts: FIProduct[]
  showHeader?: boolean
  compact?: boolean
  maxExpiredToShow?: number
}

type CoverageVariant = 'default' | 'warning' | 'expired'

interface CoverageStatus {
  label: string
  variant: CoverageVariant
}

function getCoverageStatus(endDate: string | null): CoverageStatus {
  if (!endDate) {
    return { label: 'No expiry', variant: 'default' }
  }

  const end = parseISO(endDate)
  const daysRemaining = differenceInDays(end, new Date())

  if (isPast(end)) {
    return { label: 'Expired', variant: 'expired' }
  }
  if (daysRemaining <= 30) {
    return { label: `${daysRemaining}d left`, variant: 'warning' }
  }
  if (daysRemaining <= 90) {
    return { label: `${Math.floor(daysRemaining / 30)}mo left`, variant: 'warning' }
  }
  return { label: format(end, 'MMM yyyy'), variant: 'default' }
}

function getCoverageBadgeClassName(variant: CoverageVariant): string {
  switch (variant) {
    case 'warning':
      return 'bg-yellow-100 text-yellow-700'
    case 'expired':
      return 'bg-red-100 text-red-700'
    default:
      return ''
  }
}

export function CustomerFICoverageCard({
  fiProducts,
  showHeader = true,
  compact = false,
  maxExpiredToShow = 2,
}: CustomerFICoverageCardProps): React.ReactNode {
  const activeFIProducts = fiProducts.filter((p) => p.isActive && !p.isExpired)
  const expiredFIProducts = fiProducts.filter((p) => p.isExpired)

  if (fiProducts.length === 0) {
    return (
      <div>
        {showHeader && (
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              F&I Coverage
            </h3>
          </div>
        )}
        <Card>
          <CardContent className={compact ? 'p-4' : 'p-6'}>
            <div className="text-center text-muted-foreground">
              <Package className="mx-auto h-8 w-8 opacity-50 mb-2" />
              <p className="text-sm">No F&I products purchased</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div>
      {showHeader && (
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            F&I Coverage
          </h3>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{activeFIProducts.length} active</span>
            {expiredFIProducts.length > 0 && (
              <span className="text-gray-400">• {expiredFIProducts.length} expired</span>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        {/* Active Products */}
        {activeFIProducts.map((product) => {
          const coverageStatus = getCoverageStatus(product.contractEndDate)
          return (
            <Card key={product.id} className="hover:bg-muted/30 transition-colors">
              <CardContent className={compact ? 'p-2.5' : 'p-3'}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full p-1.5 bg-green-100 text-green-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className={`font-medium ${compact ? 'text-xs' : 'text-sm'}`}>{product.productName}</p>
                      <p className={`text-muted-foreground ${compact ? 'text-[10px]' : 'text-xs'}`}>
                        {product.providerName || product.productType}
                        {product.termMonths && ` • ${product.termMonths} months`}
                        {product.coverageKm !== null &&
                          product.coverageKm !== undefined &&
                          ` / ${product.coverageKm.toLocaleString()} km`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge
                      variant="secondary"
                      className={cn('text-xs', getCoverageBadgeClassName(coverageStatus.variant))}
                    >
                      {coverageStatus.label}
                    </Badge>
                    {(product.claimCount ?? 0) > 0 && (
                      <p className={`text-muted-foreground mt-0.5 ${compact ? 'text-[10px]' : 'text-xs'}`}>
                        {product.claimCount} claim{product.claimCount !== 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}

        {/* Expired Products (collapsed by default, show first few) */}
        {expiredFIProducts.length > 0 && (
          <div className="mt-3">
            <p className="text-xs text-muted-foreground mb-2">Expired Coverage</p>
            {expiredFIProducts.slice(0, maxExpiredToShow).map((product) => (
              <Card key={product.id} className="opacity-60 mb-2">
                <CardContent className={compact ? 'p-2.5' : 'p-3'}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-full p-1.5 bg-gray-100 text-gray-400">
                        <XCircle className="h-4 w-4" />
                      </div>
                      <div>
                        <p className={`font-medium text-muted-foreground ${compact ? 'text-xs' : 'text-sm'}`}>
                          {product.productName}
                        </p>
                        <p className={`text-muted-foreground ${compact ? 'text-[10px]' : 'text-xs'}`}>
                          {product.providerName}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-500">
                      Expired
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
            {expiredFIProducts.length > maxExpiredToShow && (
              <p className="text-xs text-muted-foreground text-center">
                +{expiredFIProducts.length - maxExpiredToShow} more expired
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
