import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck,
  XCircle,
  Camera,
  FileText,
  DollarSign,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useTradeInOverview } from '@/hooks/api/useTradeIns'
import { formatCurrency } from '@/lib/currency'
import type { TradeInOverviewStats, TradeInWithAction, TradeInWithBlockers, TradeInWithIssues } from '@/types/trade-in'

interface TradeInOverviewProps {
  branchId?: string
}

export function TradeInOverview({ branchId }: TradeInOverviewProps) {
  const { data, isLoading, error } = useTradeInOverview({ branchId })

  if (isLoading) {
    return <TradeInOverviewSkeleton />
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <AlertCircle className="h-8 w-8 text-destructive mb-4" />
        <p className="text-muted-foreground">Failed to load overview data</p>
      </div>
    )
  }

  if (!data) {
    return null
  }

  const { stats, readyToProgress, pendingApproval, blocked, needsAttention } = data

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <OverviewStatsCards stats={stats} />

      {/* Action Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ready to Progress */}
        <ReadyToProgressList items={readyToProgress} />

        {/* Pending Approval */}
        <PendingApprovalList items={pendingApproval} totalValue={stats.pendingApprovalValue} />

        {/* Blocked */}
        <BlockedTradeInsList items={blocked} />

        {/* Needs Attention */}
        <NeedsAttentionList items={needsAttention} />
      </div>
    </div>
  )
}

// =============================================================================
// Stats Cards
// =============================================================================

interface OverviewStatsCardsProps {
  stats: TradeInOverviewStats
}

function OverviewStatsCards({ stats }: OverviewStatsCardsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {/* Ready to Progress */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Ready to Progress</p>
              <p className="text-2xl font-bold text-green-600">{stats.readyToProgress}</p>
            </div>
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pending Approval */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Pending Approval</p>
              <p className="text-2xl font-bold text-amber-600">{stats.pendingApproval}</p>
              {stats.pendingApprovalValue > 0 && (
                <p className="text-xs text-muted-foreground">{formatCurrency(stats.pendingApprovalValue)}</p>
              )}
            </div>
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Blocked */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Blocked</p>
              <p className="text-2xl font-bold text-red-600">{stats.blocked}</p>
            </div>
            <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600">
              <XCircle className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Needs Attention */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Needs Attention</p>
              <p className="text-2xl font-bold text-orange-600">{stats.needsAttention}</p>
            </div>
            <div className="p-2 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600">
              <AlertCircle className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// =============================================================================
// Ready to Progress List
// =============================================================================

interface ReadyToProgressListProps {
  items: TradeInWithAction[]
}

function ReadyToProgressList({ items }: ReadyToProgressListProps) {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            Ready to Progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No trade-ins ready to progress</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          Ready to Progress
          <Badge variant="secondary" className="ml-auto">
            {items.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.slice(0, 5).map((item) => (
          <ReadyToProgressItem key={item.id} item={item} />
        ))}
        {items.length > 5 && (
          <Link
            to="/trade-ins?status=PENDING,APPRAISED"
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            View all {items.length} <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </CardContent>
    </Card>
  )
}

function ReadyToProgressItem({ item }: { item: TradeInWithAction }) {
  const actionLabels: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
    auto_approve: { label: 'Auto-Approve', variant: 'default' },
    submit_for_approval: { label: 'Submit for Approval', variant: 'secondary' },
    convert_to_inventory: { label: 'Convert to Inventory', variant: 'outline' },
  }

  const action = item.suggestedAction ? actionLabels[item.suggestedAction] : null

  return (
    <Link
      to={`/trade-ins/${item.id}`}
      className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent transition-colors"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm truncate">
          {item.year} {item.make} {item.model}
        </p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {item.offeredValue && <span>{formatCurrency(item.offeredValue)}</span>}
          {item.photoCount > 0 && (
            <span className="flex items-center gap-0.5">
              <Camera className="h-3 w-3" />
              {item.photoCount}
            </span>
          )}
        </div>
      </div>
      {action && (
        <Badge variant={action.variant} className="ml-2 shrink-0">
          {action.label}
        </Badge>
      )}
    </Link>
  )
}

// =============================================================================
// Pending Approval List
// =============================================================================

interface PendingApprovalListProps {
  items: TradeInWithAction[]
  totalValue: number
}

function PendingApprovalList({ items, totalValue }: PendingApprovalListProps) {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" />
            Pending Approval
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No trade-ins pending approval</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-600" />
          Pending Approval
          <Badge variant="secondary" className="ml-auto">
            {items.length} · {formatCurrency(totalValue)}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.slice(0, 5).map((item) => (
          <PendingApprovalItem key={item.id} item={item} />
        ))}
        {items.length > 5 && (
          <Link
            to="/trade-ins?status=PENDING_APPROVAL"
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            View all {items.length} <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </CardContent>
    </Card>
  )
}

function PendingApprovalItem({ item }: { item: TradeInWithAction }) {
  return (
    <Link
      to={`/trade-ins/${item.id}`}
      className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent transition-colors"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm truncate">
          {item.year} {item.make} {item.model}
        </p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {item.offeredValue && <span className="font-medium">{formatCurrency(item.offeredValue)}</span>}
          <span>·</span>
          <span>{item.daysSinceCreated}d ago</span>
        </div>
      </div>
      <div className="flex items-center gap-2 ml-2">
        <Button variant="outline" size="sm" asChild>
          <span>Review</span>
        </Button>
      </div>
    </Link>
  )
}

// =============================================================================
// Blocked Trade-Ins List
// =============================================================================

interface BlockedTradeInsListProps {
  items: TradeInWithBlockers[]
}

function BlockedTradeInsList({ items }: BlockedTradeInsListProps) {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <XCircle className="h-4 w-4 text-red-600" />
            Blocked
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No blocked trade-ins</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <XCircle className="h-4 w-4 text-red-600" />
          Blocked
          <Badge variant="destructive" className="ml-auto">
            {items.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.slice(0, 5).map((item) => (
          <BlockedTradeInItem key={item.id} item={item} />
        ))}
        {items.length > 5 && (
          <Link to="/trade-ins?view=list" className="text-sm text-primary hover:underline flex items-center gap-1">
            View all {items.length} <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </CardContent>
    </Card>
  )
}

function BlockedTradeInItem({ item }: { item: TradeInWithBlockers }) {
  const blockerIcons: Record<string, React.ReactNode> = {
    photos: <Camera className="h-3 w-3" />,
    valuation: <DollarSign className="h-3 w-3" />,
    documents: <FileText className="h-3 w-3" />,
    clearance: <FileCheck className="h-3 w-3" />,
  }

  return (
    <Link
      to={`/trade-ins/${item.id}`}
      className="flex items-center justify-between p-3 rounded-lg border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm truncate">
          {item.year} {item.make} {item.model}
        </p>
        <div className="flex flex-wrap gap-1 mt-1">
          {item.blockers.map((blocker, idx) => {
            const blockerKey = blocker.toLowerCase().includes('photo')
              ? 'photos'
              : blocker.toLowerCase().includes('value')
                ? 'valuation'
                : blocker.toLowerCase().includes('clearance')
                  ? 'clearance'
                  : 'documents'
            return (
              <Badge key={idx} variant="outline" className="text-xs text-red-600 border-red-200">
                {blockerIcons[blockerKey]}
                <span className="ml-1">{blocker}</span>
              </Badge>
            )
          })}
        </div>
      </div>
    </Link>
  )
}

// =============================================================================
// Needs Attention List
// =============================================================================

interface NeedsAttentionListProps {
  items: TradeInWithIssues[]
}

function NeedsAttentionList({ items }: NeedsAttentionListProps) {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-orange-600" />
            Needs Attention
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">All trade-ins are up to date</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-orange-600" />
          Needs Attention
          <Badge variant="secondary" className="ml-auto bg-orange-100 text-orange-700 dark:bg-orange-900/30">
            {items.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.slice(0, 5).map((item) => (
          <NeedsAttentionItem key={item.id} item={item} />
        ))}
        {items.length > 5 && (
          <Link to="/trade-ins?view=list" className="text-sm text-primary hover:underline flex items-center gap-1">
            View all {items.length} <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </CardContent>
    </Card>
  )
}

function NeedsAttentionItem({ item }: { item: TradeInWithIssues }) {
  return (
    <Link
      to={`/trade-ins/${item.id}`}
      className="flex items-center justify-between p-3 rounded-lg border border-orange-200 dark:border-orange-900/50 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm truncate">
          {item.year} {item.make} {item.model}
        </p>
        <div className="flex flex-wrap gap-1 mt-1">
          {item.issues.map((issue, idx) => (
            <Badge key={idx} variant="outline" className="text-xs text-orange-600 border-orange-200">
              {issue}
            </Badge>
          ))}
        </div>
      </div>
    </Link>
  )
}

// =============================================================================
// Loading Skeleton
// =============================================================================

function TradeInOverviewSkeleton() {
  return (
    <div className="space-y-6">
      {/* Stats Cards Skeleton */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-8 w-12" />
                </div>
                <Skeleton className="h-9 w-9 rounded-lg" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Action Lists Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-5 w-32" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {Array.from({ length: 3 }).map((_, j) => (
                <div key={j} className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
