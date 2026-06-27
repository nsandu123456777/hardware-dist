/**
 * F&I Claims Status Summary Component
 *
 * Extracted from FIOverview.tsx for reuse in other components.
 * Displays:
 * - Claims status breakdown (Pending/Approved/Denied counts)
 * - Recent claims list with status indicators
 *
 * @usage
 * import { FIClaimsStatusSummary } from '@/components/fi'
 * <FIClaimsStatusSummary />
 */

import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { FileWarning, Clock, CheckCircle2, XCircle } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useFIClaimsV2 } from '@/hooks/api'
import { formatCurrency } from '@/utils/format'
import type { FIClaimV2Status } from '@/types/fi'
import { FI_CLAIM_V2_STATUS_CONFIG } from '@/types/fi'

interface FIClaimsStatusSummaryProps {
  /** Maximum number of recent claims to show */
  maxRecentClaims?: number
  /** Optional className for the card */
  className?: string
}

export function FIClaimsStatusSummary({ maxRecentClaims = 5, className }: FIClaimsStatusSummaryProps) {
  const { data: claimsData, isLoading: claimsLoading } = useFIClaimsV2({ limit: 100 })
  // Memoize to prevent dependency changes on every render
  const claims = useMemo(() => claimsData?.data || [], [claimsData?.data])

  // Derived stats
  const pendingClaims = claims.filter(
    (c: { status: FIClaimV2Status }) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW'
  ).length

  // Claim status breakdown
  const claimsByStatus = useMemo(() => {
    const counts: Record<FIClaimV2Status, number> = {
      DRAFT: 0,
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      APPROVED: 0,
      DENIED: 0,
      PAID: 0,
      CLOSED: 0,
    }
    claims.forEach((c: { status: FIClaimV2Status }) => {
      counts[c.status]++
    })
    return counts
  }, [claims])

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm font-medium">Claims Status</CardTitle>
            <CardDescription className="text-xs">Recent claim activity</CardDescription>
          </div>
          {pendingClaims > 0 && <Badge variant="destructive">{pendingClaims} needs attention</Badge>}
        </div>
      </CardHeader>
      <CardContent>
        {claimsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-8" />
              </div>
            ))}
          </div>
        ) : claims.length > 0 ? (
          <div className="space-y-4">
            {/* Status summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-yellow-600 dark:text-yellow-400">
                  <Clock className="h-4 w-4" />
                </div>
                <p className="text-lg font-bold mt-1">{claimsByStatus.SUBMITTED + claimsByStatus.UNDER_REVIEW}</p>
                <p className="text-xs text-muted-foreground">Pending</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-green-600 dark:text-green-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <p className="text-lg font-bold mt-1">{claimsByStatus.APPROVED + claimsByStatus.PAID}</p>
                <p className="text-xs text-muted-foreground">Approved</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-red-600 dark:text-red-400">
                  <XCircle className="h-4 w-4" />
                </div>
                <p className="text-lg font-bold mt-1">{claimsByStatus.DENIED}</p>
                <p className="text-xs text-muted-foreground">Denied</p>
              </div>
            </div>

            {/* Recent claims */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Recent Claims</p>
              {claims
                .slice(0, maxRecentClaims)
                .map(
                  (claim: {
                    id: string
                    claimNumber: string | null
                    status: FIClaimV2Status
                    customerName: string
                    estimatedAmount: number | null
                    claimType: string
                  }) => {
                    const statusConfig = FI_CLAIM_V2_STATUS_CONFIG[claim.status]
                    return (
                      <Link
                        key={claim.id}
                        to={`/fi/claims-v2/${claim.id}`}
                        className="flex items-center justify-between p-2 rounded-lg border hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={cn('rounded-full p-1', statusConfig.bgColor)}>
                            <FileWarning className={cn('h-3 w-3', statusConfig.color)} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">
                              {claim.claimNumber || claim.id.substring(0, 8).toUpperCase()}
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              {claim.customerName || claim.claimType}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium">{formatCurrency(claim.estimatedAmount || 0)}</span>
                          <Badge
                            variant="outline"
                            className={cn('text-[10px]', statusConfig.bgColor, statusConfig.color)}
                          >
                            {statusConfig.label}
                          </Badge>
                        </div>
                      </Link>
                    )
                  }
                )}
            </div>
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground">
            <FileWarning className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No claims yet</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default FIClaimsStatusSummary
