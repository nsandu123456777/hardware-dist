/**
 * F&I Reports Page
 *
 * Comprehensive F&I (Finance & Insurance) reporting for automotive dealerships.
 * Supports both branch-level and corporate (multi-branch) views.
 *
 * Key Metrics (Industry Standard):
 * - PVR (Per Vehicle Retail): Average F&I gross profit per vehicle sold ($1,700-$1,900 national avg)
 * - PPD (Products Per Deal): Average products sold per deal (1.3-1.7 industry avg)
 * - Product Penetration: % of deals with each product type
 *   - Service Contracts: 46% benchmark
 *   - GAP Insurance: 45% benchmark
 *   - Prepaid Maintenance: 17% benchmark
 *
 * Report Sections:
 * 1. Performance Dashboard - Core KPIs with period comparison
 * 2. Product Performance - Breakdown by product type and category
 * 3. F&I Manager Performance - Individual performance rankings
 * 4. Branch Comparison - Corporate-level branch benchmarking
 * 5. Claims & Chargebacks - Tracking cancellations and loss exposure
 * 6. Commission Summary - Earned, pending, paid, clawed back
 */

import { useState, useMemo } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Users,
  Building2,
  Package,
  DollarSign,
  Percent,
  AlertTriangle,
  Download,
  Calendar,
  RefreshCw,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { PageTitle } from '@/components/ui/page-title'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import {
  useFIPerformanceMetrics,
  useFIProductTypeMetrics,
  useFIBranchPerformance,
  useFIUserPerformance,
} from '@/hooks/api/useFI'
import type {
  FIPerformanceMetrics,
  FIBranchPerformance,
  FIUserPerformance,
  FIReportQuery,
  FIProductType,
} from '@/types/fi'
import { FI_PRODUCT_TYPE_CONFIG } from '@/types/fi'

// ============================================================================
// Period Options
// ============================================================================

type PeriodOption = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom'

const PERIOD_OPTIONS: Array<{ value: PeriodOption; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'quarter', label: 'This Quarter' },
  { value: 'year', label: 'This Year' },
]

function getDateRangeFromPeriod(period: PeriodOption): { fromDate: string; toDate: string } {
  const now = new Date()
  const toDate = now.toISOString().split('T')[0]
  let fromDate: string

  switch (period) {
    case 'today':
      fromDate = toDate
      break
    case 'week': {
      const weekStart = new Date(now)
      weekStart.setDate(now.getDate() - now.getDay())
      fromDate = weekStart.toISOString().split('T')[0]
      break
    }
    case 'month': {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
      fromDate = monthStart.toISOString().split('T')[0]
      break
    }
    case 'quarter': {
      const quarterMonth = Math.floor(now.getMonth() / 3) * 3
      const quarterStart = new Date(now.getFullYear(), quarterMonth, 1)
      fromDate = quarterStart.toISOString().split('T')[0]
      break
    }
    case 'year': {
      const yearStart = new Date(now.getFullYear(), 0, 1)
      fromDate = yearStart.toISOString().split('T')[0]
      break
    }
    default:
      fromDate = toDate
  }

  return { fromDate, toDate }
}

// ============================================================================
// Metric Card Component
// ============================================================================

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  change?: number
  changeLabel?: string
  icon?: React.ReactNode
  benchmark?: string
  loading?: boolean
}

function MetricCard({ title, value, subtitle, change, changeLabel, icon, benchmark, loading }: MetricCardProps) {
  if (loading) {
    return (
      <Card>
        <CardContent className="p-4">
          <Skeleton className="h-4 w-24 mb-2" />
          <Skeleton className="h-8 w-32 mb-1" />
          <Skeleton className="h-3 w-20" />
        </CardContent>
      </Card>
    )
  }

  const changeType = change === undefined ? null : change >= 0 ? 'positive' : 'negative'

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {icon && <div className="rounded-lg bg-muted p-2">{icon}</div>}
        </div>
        {(change !== undefined || benchmark) && (
          <div className="mt-3 flex items-center gap-2 text-xs">
            {change !== undefined && (
              <div
                className={cn(
                  'flex items-center gap-1',
                  changeType === 'positive' && 'text-green-600 dark:text-green-400',
                  changeType === 'negative' && 'text-red-600 dark:text-red-400'
                )}
              >
                {changeType === 'positive' ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                <span>
                  {change > 0 ? '+' : ''}
                  {change.toFixed(1)}%
                </span>
                {changeLabel && <span className="text-muted-foreground">{changeLabel}</span>}
              </div>
            )}
            {benchmark && <span className="text-muted-foreground">Benchmark: {benchmark}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ============================================================================
// Product Penetration Bar
// ============================================================================

interface PenetrationBarProps {
  type: FIProductType
  rate: number
  benchmark: number
  count: number
  revenue: number
}

function PenetrationBar({ type, rate, benchmark, count, revenue }: PenetrationBarProps) {
  const config = FI_PRODUCT_TYPE_CONFIG[type]
  const isBelowBenchmark = rate < benchmark

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className={cn('text-[10px]', config.bgColor, config.color)}>
            {config.label}
          </Badge>
          <span className="text-muted-foreground">{count} sold</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-medium">{rate.toFixed(1)}%</span>
          <span className="text-muted-foreground">R{revenue.toLocaleString()}</span>
        </div>
      </div>
      <div className="relative h-2 rounded-full bg-muted">
        <div
          className={cn('absolute h-2 rounded-full transition-all', isBelowBenchmark ? 'bg-amber-500' : 'bg-green-500')}
          style={{ width: `${Math.min(rate, 100)}%` }}
        />
        {/* Benchmark indicator */}
        <div
          className="absolute top-0 h-2 w-0.5 bg-foreground/50"
          style={{ left: `${Math.min(benchmark, 100)}%` }}
          title={`Benchmark: ${benchmark}%`}
        />
      </div>
      {isBelowBenchmark && (
        <p className="text-[10px] text-amber-600 dark:text-amber-400">
          {(benchmark - rate).toFixed(1)}% below benchmark ({benchmark}%)
        </p>
      )}
    </div>
  )
}

// ============================================================================
// Manager Performance Table
// ============================================================================

interface ManagerTableProps {
  data: FIUserPerformance[]
  loading?: boolean
}

function ManagerPerformanceTable({ data, loading }: ManagerTableProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (data.length === 0) {
    return <div className="py-8 text-center text-sm text-muted-foreground">No F&I manager data for this period</div>
  }

  // Sort by PVR descending
  const sorted = [...data].sort((a, b) => b.pvr - a.pvr)

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-3 py-2 text-left text-xs font-medium">Rank</th>
            <th className="px-3 py-2 text-left text-xs font-medium">F&I Manager</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Deals</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Products</th>
            <th className="px-3 py-2 text-right text-xs font-medium">PPD</th>
            <th className="px-3 py-2 text-right text-xs font-medium">PVR</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Gross Profit</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Commission</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((manager, index) => (
            <tr key={manager.userId} className="border-b hover:bg-muted/30">
              <td className="px-3 py-2 text-xs">
                <Badge variant={index < 3 ? 'default' : 'secondary'} className="w-6 justify-center">
                  {index + 1}
                </Badge>
              </td>
              <td className="px-3 py-2 text-xs font-medium">{manager.userName}</td>
              <td className="px-3 py-2 text-right text-xs">{manager.dealCount}</td>
              <td className="px-3 py-2 text-right text-xs">{manager.productCount}</td>
              <td className="px-3 py-2 text-right text-xs">
                <span
                  className={cn(
                    manager.ppd >= 1.5
                      ? 'text-green-600 dark:text-green-400'
                      : manager.ppd >= 1.3
                        ? 'text-foreground'
                        : 'text-amber-600 dark:text-amber-400'
                  )}
                >
                  {manager.ppd.toFixed(2)}
                </span>
              </td>
              <td className="px-3 py-2 text-right text-xs font-semibold">R{manager.pvr.toLocaleString()}</td>
              <td className="px-3 py-2 text-right text-xs text-green-600 dark:text-green-400">
                R{manager.totalGrossProfit.toLocaleString()}
              </td>
              <td className="px-3 py-2 text-right text-xs">R{manager.totalCommission.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ============================================================================
// Branch Comparison Table
// ============================================================================

interface BranchTableProps {
  data: FIBranchPerformance[]
  loading?: boolean
}

function BranchComparisonTable({ data, loading }: BranchTableProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (data.length === 0) {
    return <div className="py-8 text-center text-sm text-muted-foreground">No branch data for this period</div>
  }

  // Sort by PVR descending
  const sorted = [...data].sort((a, b) => b.pvr - a.pvr)

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-3 py-2 text-left text-xs font-medium">Branch</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Deals</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Products</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Penetration</th>
            <th className="px-3 py-2 text-right text-xs font-medium">PPD</th>
            <th className="px-3 py-2 text-right text-xs font-medium">PVR</th>
            <th className="px-3 py-2 text-right text-xs font-medium">Gross Profit</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((branch, index) => (
            <tr key={branch.branchId} className="border-b hover:bg-muted/30">
              <td className="px-3 py-2">
                <div className="flex items-center gap-2">
                  {index === 0 && (
                    <Badge variant="default" className="text-[10px]">
                      Top
                    </Badge>
                  )}
                  <div>
                    <p className="text-xs font-medium">{branch.branchName}</p>
                    <p className="text-[10px] text-muted-foreground">{branch.branchCode}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-2 text-right text-xs">{branch.dealCount}</td>
              <td className="px-3 py-2 text-right text-xs">{branch.productCount}</td>
              <td className="px-3 py-2 text-right text-xs">
                <span
                  className={cn(
                    branch.penetrationRate >= 60
                      ? 'text-green-600 dark:text-green-400'
                      : branch.penetrationRate >= 40
                        ? 'text-foreground'
                        : 'text-amber-600 dark:text-amber-400'
                  )}
                >
                  {branch.penetrationRate.toFixed(1)}%
                </span>
              </td>
              <td className="px-3 py-2 text-right text-xs">
                <span
                  className={cn(
                    branch.ppd >= 1.5
                      ? 'text-green-600 dark:text-green-400'
                      : branch.ppd >= 1.3
                        ? 'text-foreground'
                        : 'text-amber-600 dark:text-amber-400'
                  )}
                >
                  {branch.ppd.toFixed(2)}
                </span>
              </td>
              <td className="px-3 py-2 text-right text-xs font-semibold">R{branch.pvr.toLocaleString()}</td>
              <td className="px-3 py-2 text-right text-xs text-green-600 dark:text-green-400">
                R{branch.totalGrossProfit.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ============================================================================
// Commission Summary Card
// ============================================================================

interface CommissionSummaryProps {
  metrics: FIPerformanceMetrics | undefined
  loading?: boolean
}

function CommissionSummary({ metrics, loading }: CommissionSummaryProps) {
  if (loading || !metrics) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Commission Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  const commissionData = [
    { label: 'Total Commission', value: metrics.totalCommission, color: 'text-foreground' },
    { label: 'Pending', value: metrics.pendingCommission, color: 'text-amber-600 dark:text-amber-400' },
    { label: 'Payable', value: metrics.payableCommission, color: 'text-blue-600 dark:text-blue-400' },
    { label: 'Paid', value: metrics.paidCommission, color: 'text-green-600 dark:text-green-400' },
    { label: 'Clawed Back', value: metrics.clawedBackCommission, color: 'text-red-600 dark:text-red-400' },
  ]

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <DollarSign className="h-4 w-4" />
          Commission Summary
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {commissionData.map((item) => (
            <div key={item.label} className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{item.label}</span>
              <span className={cn('text-sm font-semibold', item.color)}>R{item.value.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================================
// Main Page Component
// ============================================================================

export default function FIReports() {
  const { isCorporate } = useBranchAccess()
  const { data: branchesData } = useBranches({ limit: 100 })
  const branches = branchesData?.data || []

  // Filters
  const [period, setPeriod] = useState<PeriodOption>('month')

  // Branch filter with smart defaults:
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const {
    branchId: selectedBranchId,
    selectValue: branchSelectValue,
    handleSelectChange: handleBranchChange,
  } = useBranchFilter()

  // Build query params
  const queryParams = useMemo<FIReportQuery>(() => {
    const { fromDate, toDate } = getDateRangeFromPeriod(period)
    const params: FIReportQuery = { fromDate, toDate }

    // useBranchFilter already handles the default logic
    if (selectedBranchId) {
      params.branchId = selectedBranchId
    }

    return params
  }, [period, selectedBranchId])

  // Fetch data
  const { data: metrics, isLoading: metricsLoading, refetch: refetchMetrics } = useFIPerformanceMetrics(queryParams)
  const { data: productTypeMetrics, isLoading: productTypeLoading } = useFIProductTypeMetrics(queryParams)
  const { data: branchPerformance, isLoading: branchLoading } = useFIBranchPerformance(queryParams)
  const { data: userPerformance, isLoading: userLoading } = useFIUserPerformance(queryParams)

  // Industry benchmarks
  const BENCHMARKS = {
    pvr: 'R27,000-R32,000', // South African Rand equivalent
    ppd: '1.3-1.7',
    warranty: 46,
    gap: 45,
    maintenance: 17,
  }

  // Handle export (placeholder for now)
  const handleExport = () => {
    // TODO: Implement CSV/PDF export
    console.warn('Export not yet implemented', queryParams)
  }

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageTitle title="F&I Reports" description="Finance & Insurance performance analytics" />

        <div className="flex items-center gap-2">
          {/* Period selector */}
          <Select value={period} onValueChange={(v) => setPeriod(v as PeriodOption)}>
            <SelectTrigger className="w-36">
              <Calendar className="mr-2 h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIOD_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Branch filter - defaults to user's primary branch for non-corporate users */}
          {branches.length > 1 && (
            <Select value={branchSelectValue} onValueChange={handleBranchChange}>
              <SelectTrigger className="w-44">
                <Building2 className="mr-2 h-3.5 w-3.5" />
                <SelectValue placeholder="All Branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Branches</SelectItem>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Button variant="outline" size="icon" onClick={() => refetchMetrics()}>
            <RefreshCw className="h-4 w-4" />
          </Button>

          <Button variant="outline" onClick={handleExport}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Core KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="PVR (Per Vehicle Retail)"
          value={metrics ? `R${metrics.pvr.toLocaleString()}` : '-'}
          subtitle="Avg. F&I profit per vehicle"
          icon={<DollarSign className="h-4 w-4 text-muted-foreground" />}
          benchmark={BENCHMARKS.pvr}
          loading={metricsLoading}
        />
        <MetricCard
          title="PPD (Products Per Deal)"
          value={metrics ? metrics.ppd.toFixed(2) : '-'}
          subtitle="Avg. products sold per deal"
          icon={<Package className="h-4 w-4 text-muted-foreground" />}
          benchmark={BENCHMARKS.ppd}
          loading={metricsLoading}
        />
        <MetricCard
          title="F&I Penetration"
          value={metrics ? `${metrics.penetrationRate.toFixed(1)}%` : '-'}
          subtitle={`${metrics?.dealsWithFI || 0} of ${metrics?.totalDeals || 0} deals`}
          icon={<Percent className="h-4 w-4 text-muted-foreground" />}
          loading={metricsLoading}
        />
        <MetricCard
          title="Gross Profit"
          value={metrics ? `R${metrics.totalGrossProfit.toLocaleString()}` : '-'}
          subtitle={`${metrics?.totalProducts || 0} products sold`}
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          loading={metricsLoading}
        />
      </div>

      {/* Tabs for different report sections */}
      <Tabs defaultValue="products" className="space-y-4">
        <TabsList>
          <TabsTrigger value="products">
            <Package className="mr-2 h-3.5 w-3.5" />
            Products
          </TabsTrigger>
          <TabsTrigger value="managers">
            <Users className="mr-2 h-3.5 w-3.5" />
            Managers
          </TabsTrigger>
          {isCorporate && (
            <TabsTrigger value="branches">
              <Building2 className="mr-2 h-3.5 w-3.5" />
              Branches
            </TabsTrigger>
          )}
          <TabsTrigger value="commissions">
            <DollarSign className="mr-2 h-3.5 w-3.5" />
            Commissions
          </TabsTrigger>
        </TabsList>

        {/* Product Performance Tab */}
        <TabsContent value="products" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Penetration by Product Type */}
            <Card>
              <CardHeader>
                <CardTitle>Product Penetration vs. Benchmarks</CardTitle>
                <CardDescription className="text-xs">Vertical line indicates industry benchmark</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {productTypeLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : productTypeMetrics && productTypeMetrics.length > 0 ? (
                  productTypeMetrics.map((pt) => (
                    <PenetrationBar
                      key={pt.type}
                      type={pt.type}
                      rate={pt.penetrationRate}
                      benchmark={
                        pt.type === 'SERVICE_CONTRACT' || pt.type === 'MECHANICAL_BREAKDOWN'
                          ? BENCHMARKS.warranty
                          : pt.type === 'GAP'
                            ? BENCHMARKS.gap
                            : pt.type === 'PREPAID_MAINTENANCE'
                              ? BENCHMARKS.maintenance
                              : 30
                      }
                      count={pt.count}
                      revenue={pt.totalSellPrice}
                    />
                  ))
                ) : (
                  <div className="py-8 text-center text-sm text-muted-foreground">No product data for this period</div>
                )}
              </CardContent>
            </Card>

            {/* Revenue by Product Type */}
            <Card>
              <CardHeader>
                <CardTitle>Revenue by Product Type</CardTitle>
                <CardDescription className="text-xs">Gross profit contribution</CardDescription>
              </CardHeader>
              <CardContent>
                {productTypeLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : productTypeMetrics && productTypeMetrics.length > 0 ? (
                  <div className="space-y-3">
                    {productTypeMetrics
                      .sort((a, b) => b.totalGrossProfit - a.totalGrossProfit)
                      .map((pt) => {
                        const config = FI_PRODUCT_TYPE_CONFIG[pt.type]
                        const maxProfit = Math.max(...productTypeMetrics.map((p) => p.totalGrossProfit))
                        const percentage = maxProfit > 0 ? (pt.totalGrossProfit / maxProfit) * 100 : 0

                        return (
                          <div key={pt.type} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className={cn(config.color)}>{config.label}</span>
                              <span className="font-semibold">R{pt.totalGrossProfit.toLocaleString()}</span>
                            </div>
                            <Progress value={percentage} className="h-2" />
                          </div>
                        )
                      })}
                  </div>
                ) : (
                  <div className="py-8 text-center text-sm text-muted-foreground">No revenue data for this period</div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Manager Performance Tab */}
        <TabsContent value="managers">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Users className="h-4 w-4" />
                F&I Manager Performance
              </CardTitle>
              <CardDescription className="text-xs">
                Ranked by PVR (Per Vehicle Retail). PPD benchmark: 1.3-1.7 products/deal.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ManagerPerformanceTable data={userPerformance || []} loading={userLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Branch Comparison Tab (Corporate Only) */}
        {isCorporate && (
          <TabsContent value="branches">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  Branch Performance Comparison
                </CardTitle>
                <CardDescription className="text-xs">
                  Ranked by PVR. Use this to identify high-performing branches and opportunities for improvement.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <BranchComparisonTable data={branchPerformance || []} loading={branchLoading} />
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Commission Tab */}
        <TabsContent value="commissions">
          <div className="grid gap-4 lg:grid-cols-2">
            <CommissionSummary metrics={metrics} loading={metricsLoading} />

            {/* Chargeback Warning Card */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Chargeback Exposure
                </CardTitle>
                <CardDescription className="text-xs">
                  Products within chargeback window that could be cancelled
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="py-8 text-center text-sm text-muted-foreground">
                  <AlertTriangle className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                  <p>Chargeback tracking coming soon</p>
                  <p className="text-xs mt-1">Monitor products sold within provider chargeback windows</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
