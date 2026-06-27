/**
 * Insights Page
 * View and manage AI-generated insights from research agents
 */

import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import {
  Lightbulb,
  Search,
  Filter,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  Car,
  DollarSign,
  Wrench,
  Calendar,
  RefreshCw,
  ArrowRight,
  Loader2,
  BarChart3,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import {
  useInsights,
  useInsightStats,
  useReviewInsight,
  useActionInsight,
  useDismissInsight,
  useCreateWorkflowFromInsight,
} from '@/hooks/api/useMarketingHub'
import { toast } from 'sonner'
import type { Insight, InsightType, InsightPriority, InsightStatus, DataPoint } from '@/types/marketing-hub'

const insightTypeIcons: Record<InsightType, React.ElementType> = {
  stale_inventory: Clock,
  price_adjustment: DollarSign,
  service_reminder: Wrench,
  lease_expiry: Calendar,
  trade_in_opportunity: Car,
  cross_sell: TrendingUp,
  market_trend: BarChart3,
  competitive_insight: AlertTriangle,
}

const insightTypeLabels: Record<InsightType, string> = {
  stale_inventory: 'Stale Inventory',
  price_adjustment: 'Price Adjustment',
  service_reminder: 'Service Reminder',
  lease_expiry: 'Lease Expiry',
  trade_in_opportunity: 'Trade-In Opportunity',
  cross_sell: 'Cross-Sell',
  market_trend: 'Market Trend',
  competitive_insight: 'Competitive Insight',
}

const priorityColors: Record<InsightPriority, string> = {
  low: 'text-gray-600 bg-gray-100',
  medium: 'text-yellow-600 bg-yellow-100',
  high: 'text-orange-600 bg-orange-100',
  critical: 'text-red-600 bg-red-100',
}

const statusColors: Record<InsightStatus, string> = {
  new: 'text-blue-600 bg-blue-100',
  reviewed: 'text-purple-600 bg-purple-100',
  actioned: 'text-green-600 bg-green-100',
  dismissed: 'text-gray-600 bg-gray-100',
  expired: 'text-red-600 bg-red-100',
}

function DataPointDisplay({ dataPoint }: { dataPoint: DataPoint }) {
  const TrendIcon = dataPoint.trend === 'up' ? TrendingUp : dataPoint.trend === 'down' ? TrendingDown : Minus
  const trendColor =
    dataPoint.trend === 'up' ? 'text-green-600' : dataPoint.trend === 'down' ? 'text-red-600' : 'text-gray-500'

  return (
    <div className="flex items-center justify-between py-1.5 border-b last:border-0">
      <span className="text-xs text-muted-foreground">{dataPoint.label}</span>
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-medium">
          {dataPoint.value}
          {dataPoint.unit && <span className="text-muted-foreground ml-0.5">{dataPoint.unit}</span>}
        </span>
        {dataPoint.trend && <TrendIcon className={cn('h-3 w-3', trendColor)} />}
      </div>
    </div>
  )
}

function InsightCard({
  insight,
  onReview,
  onAction,
  onDismiss,
  isActioning,
}: {
  insight: Insight
  onReview: () => void
  onAction: () => void
  onDismiss: () => void
  isActioning: boolean
}) {
  const TypeIcon = insightTypeIcons[insight.type] || Lightbulb

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1">
            <div className={cn('p-2 rounded-lg', priorityColors[insight.priority])}>
              <TypeIcon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="secondary" className={cn('text-[10px]', statusColors[insight.status])}>
                  {insight.status}
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  {insightTypeLabels[insight.type]}
                </Badge>
                {insight.confidence >= 0.8 && (
                  <Badge variant="secondary" className="text-[10px] text-green-600 bg-green-100">
                    High Confidence
                  </Badge>
                )}
              </div>
              <CardTitle className="text-sm line-clamp-1">{insight.title}</CardTitle>
              <CardDescription className="text-xs mt-0.5 line-clamp-2">{insight.description}</CardDescription>
            </div>
          </div>
          <Badge className={cn('shrink-0', priorityColors[insight.priority])}>{insight.priority}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {insight.dataPoints && insight.dataPoints.length > 0 && (
          <div className="bg-muted/50 rounded-lg p-2.5 mb-3">
            {insight.dataPoints.slice(0, 3).map((dp, i) => (
              <DataPointDisplay key={i} dataPoint={dp} />
            ))}
            {insight.dataPoints.length > 3 && (
              <p className="text-[10px] text-muted-foreground mt-1">
                +{insight.dataPoints.length - 3} more data points
              </p>
            )}
          </div>
        )}

        {insight.reasoning && (
          <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
            <strong>AI Reasoning:</strong> {insight.reasoning}
          </p>
        )}

        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">
            {formatDistanceToNow(new Date(insight.createdAt), { addSuffix: true })}
          </span>
          <div className="flex items-center gap-1.5">
            {insight.status === 'new' && (
              <Button variant="ghost" size="sm" onClick={onReview} className="h-7 text-xs gap-1">
                <Eye className="h-3 w-3" />
                Review
              </Button>
            )}
            {(insight.status === 'new' || insight.status === 'reviewed') && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDismiss}
                  className="h-7 text-xs gap-1"
                  disabled={isActioning}
                >
                  <XCircle className="h-3 w-3" />
                  Dismiss
                </Button>
                <Button size="sm" onClick={onAction} className="h-7 text-xs gap-1" disabled={isActioning}>
                  {isActioning ? <Loader2 className="h-3 w-3 animate-spin" /> : <ArrowRight className="h-3 w-3" />}
                  Take Action
                </Button>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function StatsBar({ isLoading }: { isLoading: boolean }) {
  const { data: stats } = useInsightStats()

  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
              <p className="text-xl font-bold">{stats.total}</p>
            </div>
            <Lightbulb className="h-5 w-5 text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">New</p>
              <p className="text-xl font-bold text-blue-600">{stats.byStatus?.new || 0}</p>
            </div>
            <Clock className="h-5 w-5 text-blue-600" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Actioned</p>
              <p className="text-xl font-bold text-green-600">{stats.byStatus?.actioned || 0}</p>
            </div>
            <CheckCircle className="h-5 w-5 text-green-600" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Critical</p>
              <p className="text-xl font-bold text-red-600">{stats.byPriority?.critical || 0}</p>
            </div>
            <AlertTriangle className="h-5 w-5 text-red-600" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function InsightsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [dismissDialogOpen, setDismissDialogOpen] = useState(false)
  const [dismissingInsightId, setDismissingInsightId] = useState<string | null>(null)
  const [dismissReason, setDismissReason] = useState('')
  const [actioningIds, setActioningIds] = useState<Set<string>>(new Set())

  const typeFilter = searchParams.get('type') as InsightType | null
  const priorityFilter = searchParams.get('priority') as InsightPriority | null
  const statusFilter = searchParams.get('status') as InsightStatus | null

  const { data, isLoading, refetch } = useInsights({
    type: typeFilter || undefined,
    priority: priorityFilter || undefined,
    status: statusFilter || undefined,
    limit: 50,
  })

  const reviewInsight = useReviewInsight()
  const actionInsight = useActionInsight()
  const dismissInsight = useDismissInsight()
  const createWorkflowFromInsight = useCreateWorkflowFromInsight()

  const handleReview = async (id: string) => {
    await reviewInsight.mutateAsync(id)
  }

  const handleAction = async (id: string) => {
    setActioningIds((prev) => new Set(prev).add(id))
    try {
      // Create a workflow from this insight
      const workflow = await createWorkflowFromInsight.mutateAsync(id)
      // Mark insight as actioned
      await actionInsight.mutateAsync({ id })
      toast.success('Workflow created from insight')
      // Navigate to the workflow builder to configure
      navigate(`/marketing/workflows/${workflow.id}/edit`)
    } catch (error) {
      toast.error('Failed to create workflow from insight')
      console.error('Create workflow from insight error:', error)
    } finally {
      setActioningIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  const handleDismissClick = (id: string) => {
    setDismissingInsightId(id)
    setDismissReason('')
    setDismissDialogOpen(true)
  }

  const handleDismissConfirm = async () => {
    if (!dismissingInsightId) return
    setActioningIds((prev) => new Set(prev).add(dismissingInsightId))
    try {
      await dismissInsight.mutateAsync({ id: dismissingInsightId, reason: dismissReason || undefined })
      setDismissDialogOpen(false)
    } finally {
      setActioningIds((prev) => {
        const next = new Set(prev)
        next.delete(dismissingInsightId!)
        return next
      })
    }
  }

  const updateFilter = (key: string, value: string | null) => {
    const newParams = new URLSearchParams(searchParams)
    if (value) {
      newParams.set(key, value)
    } else {
      newParams.delete(key)
    }
    setSearchParams(newParams)
  }

  const insights = Array.isArray(data?.insights) ? data.insights : []
  const filteredInsights = insights.filter((insight) => {
    if (!search) return true
    const searchLower = search.toLowerCase()
    return insight.title.toLowerCase().includes(searchLower) || insight.description.toLowerCase().includes(searchLower)
  })

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Insights"
        description="AI-generated insights - Take action to create automated workflows"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/marketing/workflows')} className="gap-1.5">
              View Workflows
            </Button>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      <StatsBar isLoading={isLoading} />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search insights..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />

          <Select value={typeFilter || 'all'} onValueChange={(v) => updateFilter('type', v === 'all' ? null : v)}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {Object.entries(insightTypeLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={priorityFilter || 'all'}
            onValueChange={(v) => updateFilter('priority', v === 'all' ? null : v)}
          >
            <SelectTrigger className="w-[120px] h-8 text-xs">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter || 'all'} onValueChange={(v) => updateFilter('status', v === 'all' ? null : v)}>
            <SelectTrigger className="w-[120px] h-8 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="reviewed">Reviewed</SelectItem>
              <SelectItem value="actioned">Actioned</SelectItem>
              <SelectItem value="dismissed">Dismissed</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Insights Grid */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredInsights?.length ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredInsights.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              onReview={() => handleReview(insight.id)}
              onAction={() => handleAction(insight.id)}
              onDismiss={() => handleDismissClick(insight.id)}
              isActioning={actioningIds.has(insight.id)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <Lightbulb className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm">No insights found</p>
          <p className="text-xs mt-1">
            {typeFilter || priorityFilter || statusFilter || search
              ? 'Try adjusting your filters'
              : 'Run research agents to generate insights'}
          </p>
        </div>
      )}

      {/* Dismiss Dialog */}
      <Dialog open={dismissDialogOpen} onOpenChange={setDismissDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dismiss Insight</DialogTitle>
            <DialogDescription>
              Optionally provide a reason for dismissing this insight. This helps improve future AI recommendations.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Reason for dismissing (optional)..."
            value={dismissReason}
            onChange={(e) => setDismissReason(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDismissDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleDismissConfirm} disabled={dismissInsight.isPending}>
              {dismissInsight.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Dismiss
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
