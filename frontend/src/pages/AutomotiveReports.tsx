import { useState, useMemo } from 'react'
import {
  Car,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Users,
  ArrowUpDown,
  Calendar,
  Download,
  Filter,
  ChevronDown,
  Shield,
  Target,
  Clock,
  RefreshCw,
} from 'lucide-react'
import { parseISO, format } from 'date-fns'
import { PageTitle } from '@/components/ui/page-title'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/lib/currency'
import {
  KPICard,
  SalesChart,
  InventoryChart,
  StageDistributionChart,
  TremorAreaChart,
  TremorBarList,
} from '@/components/dashboard'
import { POPIAComplianceDashboard } from '@/components/reports'
import { useVehicles } from '@/hooks/api/useVehicles'
import { useDeals } from '@/hooks/api/useDeals'
import { useTradeIns } from '@/hooks/api/useTradeIns'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import {
  useDealAnalyticsDashboard,
  getDealDateRangeForDays,
  getThisMonthDealDateRange,
  getLastMonthDealDateRange,
  getYTDDealDateRange,
  type DealAnalyticsDateRange,
  type SalesPerformanceMetrics,
  type VehicleSalesBreakdown,
} from '@/hooks/api/useDealAnalytics'
import {
  useTestDriveDashboard,
  getDateRangeForDays,
  getThisMonthDateRange,
  getLastMonthDateRange,
  type TestDriveDateRange,
} from '@/hooks/api/useTestDriveAnalytics'
import {
  useTradeInAnalyticsDashboard,
  getTradeInDateRangeForDays,
  getThisMonthTradeInDateRange,
  getLastMonthTradeInDateRange,
  getYTDTradeInDateRange,
  type TradeInAnalyticsDateRange,
  type PipelineStage,
  type ConditionBreakdown,
  type MakeModelBreakdown,
  type BranchPerformance as TradeInBranchPerformance,
} from '@/hooks/api/useTradeInAnalytics'

type DateRange = 'today' | 'this_week' | 'this_month' | 'last_month' | 'last_90_days' | 'ytd'

const DATE_RANGE_OPTIONS: { value: DateRange; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'last_90_days', label: 'Last 90 Days' },
  { value: 'ytd', label: 'Year to Date' },
]

function toAnalyticsDateRange(range: DateRange): DealAnalyticsDateRange {
  switch (range) {
    case 'today':
      return getDealDateRangeForDays(1)
    case 'this_week':
      return getDealDateRangeForDays(7)
    case 'this_month':
      return getThisMonthDealDateRange()
    case 'last_month':
      return getLastMonthDealDateRange()
    case 'last_90_days':
      return getDealDateRangeForDays(90)
    case 'ytd':
      return getYTDDealDateRange()
    default:
      return getThisMonthDealDateRange()
  }
}

function toTestDriveDateRange(range: DateRange): TestDriveDateRange {
  switch (range) {
    case 'today':
      return getDateRangeForDays(1)
    case 'this_week':
      return getDateRangeForDays(7)
    case 'this_month':
      return getThisMonthDateRange()
    case 'last_month':
      return getLastMonthDateRange()
    case 'last_90_days':
      return getDateRangeForDays(90)
    case 'ytd': {
      const now = new Date()
      const startDate = new Date(now.getFullYear(), 0, 1)
      return {
        startDate: startDate.toISOString().split('T')[0],
        endDate: now.toISOString().split('T')[0],
      }
    }
    default:
      return getThisMonthDateRange()
  }
}

function toTradeInDateRange(range: DateRange): TradeInAnalyticsDateRange {
  switch (range) {
    case 'today':
      return getTradeInDateRangeForDays(1)
    case 'this_week':
      return getTradeInDateRangeForDays(7)
    case 'this_month':
      return getThisMonthTradeInDateRange()
    case 'last_month':
      return getLastMonthTradeInDateRange()
    case 'last_90_days':
      return getTradeInDateRangeForDays(90)
    case 'ytd':
      return getYTDTradeInDateRange()
    default:
      return getThisMonthTradeInDateRange()
  }
}

// ============================================================================
// Sub-components
// ============================================================================

function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  )
}

function EmptyState({ icon: Icon, message }: { icon: React.ElementType; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
      <Icon className="h-8 w-8 mb-2 opacity-50" />
      <p className="text-sm">{message}</p>
    </div>
  )
}

function SalesRepTable({ data, isLoading }: { data: SalesPerformanceMetrics[]; isLoading: boolean }) {
  if (isLoading) return <TableSkeleton />
  if (!data.length) return <EmptyState icon={Users} message="No sales rep data available" />

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Sales Rep</TableHead>
          <TableHead className="text-right">Won Deals</TableHead>
          <TableHead className="text-right">Win Rate</TableHead>
          <TableHead className="text-right">Gross Profit</TableHead>
          <TableHead className="text-right">Avg Days</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.slice(0, 8).map((rep) => (
          <TableRow key={rep.id}>
            <TableCell className="font-medium">{rep.name}</TableCell>
            <TableCell className="text-right">{rep.wonDeals}</TableCell>
            <TableCell className="text-right">
              <span
                className={cn(
                  'font-medium',
                  rep.winRate >= 50 ? 'text-green-600' : rep.winRate >= 30 ? 'text-yellow-600' : 'text-red-500'
                )}
              >
                {rep.winRate.toFixed(1)}%
              </span>
            </TableCell>
            <TableCell className="text-right">{formatCurrency(rep.grossProfit)}</TableCell>
            <TableCell className="text-right">{rep.avgDaysToClose}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function BranchTable({ data, isLoading }: { data: SalesPerformanceMetrics[]; isLoading: boolean }) {
  const filtered = data.filter((b) => b.salesValue > 0)
  if (isLoading) return <TableSkeleton />
  if (!filtered.length) return <EmptyState icon={Users} message="No branch data available" />

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Branch</TableHead>
          <TableHead className="text-right">Sales</TableHead>
          <TableHead className="text-right">Win Rate</TableHead>
          <TableHead className="text-right">Gross Profit</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {filtered.map((branch) => (
          <TableRow key={branch.id}>
            <TableCell className="font-medium">{branch.name}</TableCell>
            <TableCell className="text-right">{formatCurrency(branch.salesValue)}</TableCell>
            <TableCell className="text-right">
              <span
                className={cn(
                  'font-medium',
                  branch.winRate >= 50 ? 'text-green-600' : branch.winRate >= 30 ? 'text-yellow-600' : 'text-red-500'
                )}
              >
                {branch.winRate.toFixed(1)}%
              </span>
            </TableCell>
            <TableCell className="text-right">{formatCurrency(branch.grossProfit)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function VehicleSalesTable({ data, isLoading }: { data: VehicleSalesBreakdown[]; isLoading: boolean }) {
  if (isLoading) return <TableSkeleton />
  if (!data.length) return <EmptyState icon={Car} message="No vehicle sales data available" />

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Make / Model</TableHead>
          <TableHead className="text-right">Units Sold</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
          <TableHead className="text-right">Gross Profit</TableHead>
          <TableHead className="text-right">Avg Days on Lot</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.slice(0, 10).map((v, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">
              {v.make} {v.model || ''}
            </TableCell>
            <TableCell className="text-right">{v.count}</TableCell>
            <TableCell className="text-right">{formatCurrency(v.salesValue)}</TableCell>
            <TableCell className="text-right">{formatCurrency(v.grossProfit)}</TableCell>
            <TableCell className="text-right">
              <span
                className={cn(
                  'font-medium',
                  v.avgDaysOnLot <= 30 ? 'text-green-600' : v.avgDaysOnLot <= 60 ? 'text-yellow-600' : 'text-red-500'
                )}
              >
                {v.avgDaysOnLot}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

interface AgingItem {
  range: string
  count: number
  percentage: number
}

function InventoryAgingCard({ data }: { data: AgingItem[] }) {
  const getColor = (range: string) => {
    switch (range) {
      case '0-30':
        return 'bg-green-500'
      case '31-60':
        return 'bg-yellow-500'
      case '61-90':
        return 'bg-orange-500'
      case '90+':
        return 'bg-red-500'
      default:
        return 'bg-muted'
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Inventory Aging</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.map((item) => (
          <div key={item.range} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <div className={cn('h-2.5 w-2.5 rounded-sm', getColor(item.range))} />
                <span className="text-muted-foreground">{item.range} days</span>
              </div>
              <span className="font-medium">
                {item.count} <span className="text-muted-foreground font-normal">({item.percentage}%)</span>
              </span>
            </div>
            <Progress value={item.percentage} className="h-1.5" />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function TradeInSummaryCard({ total, completed, value }: { total: number; completed: number; value: number }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Trade-In Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Total Trade-Ins</span>
          <span className="font-medium">{total}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Completed</span>
          <span className="font-medium text-green-600">{completed}</span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t">
          <span className="text-sm text-muted-foreground">Total Value</span>
          <span className="font-semibold">{formatCurrency(value)}</span>
        </div>
      </CardContent>
    </Card>
  )
}

function TradeInPipelineCard({ data, isLoading }: { data: PipelineStage[]; isLoading: boolean }) {
  if (isLoading) return <Skeleton className="h-40" />

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      PENDING: 'bg-gray-500',
      APPRAISED: 'bg-blue-500',
      PENDING_APPROVAL: 'bg-yellow-500',
      APPROVED: 'bg-green-500',
      COMPLETED: 'bg-emerald-600',
      REJECTED: 'bg-red-500',
      CANCELLED: 'bg-gray-400',
    }
    return colors[status] || 'bg-gray-500'
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Trade-In Pipeline</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data
            .filter((s) => !['REJECTED', 'CANCELLED'].includes(s.status))
            .map((stage) => (
              <div key={stage.status} className="text-center p-4 rounded-lg bg-muted/50">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <div className={cn('h-2.5 w-2.5 rounded-full', getStatusColor(stage.status))} />
                  <p className="text-2xl font-bold">{stage.count}</p>
                </div>
                <p className="text-xs text-muted-foreground">{stage.label}</p>
                <p className="text-xs font-medium mt-1">{formatCurrency(stage.value)}</p>
              </div>
            ))}
        </div>
      </CardContent>
    </Card>
  )
}

function TradeInConditionTable({ data, isLoading }: { data: ConditionBreakdown[]; isLoading: boolean }) {
  if (isLoading) return <TableSkeleton rows={4} />
  if (!data.length) return <EmptyState icon={Car} message="No condition data available" />

  const getConditionColor = (condition: string) => {
    const colors: Record<string, string> = {
      EXCELLENT: 'text-green-600',
      GOOD: 'text-blue-600',
      FAIR: 'text-yellow-600',
      POOR: 'text-red-500',
    }
    return colors[condition] || 'text-gray-600'
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Condition</TableHead>
          <TableHead className="text-right">Count</TableHead>
          <TableHead className="text-right">%</TableHead>
          <TableHead className="text-right">Avg Value</TableHead>
          <TableHead className="text-right">Avg Mileage</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((row) => (
          <TableRow key={row.condition}>
            <TableCell className={cn('font-medium', getConditionColor(row.condition))}>{row.condition}</TableCell>
            <TableCell className="text-right">{row.count}</TableCell>
            <TableCell className="text-right">{row.percentage}%</TableCell>
            <TableCell className="text-right">{formatCurrency(row.avgAcceptedValue)}</TableCell>
            <TableCell className="text-right">{row.avgMileage.toLocaleString()} km</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function TradeInMakesTable({ data, isLoading }: { data: MakeModelBreakdown[]; isLoading: boolean }) {
  if (isLoading) return <TableSkeleton rows={5} />
  if (!data.length) return <EmptyState icon={Car} message="No make/model data available" />

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Make / Model</TableHead>
          <TableHead className="text-right">Count</TableHead>
          <TableHead className="text-right">Total Value</TableHead>
          <TableHead className="text-right">Avg Value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.slice(0, 8).map((row, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">
              {row.make} {row.model || ''}
            </TableCell>
            <TableCell className="text-right">{row.count}</TableCell>
            <TableCell className="text-right">{formatCurrency(row.totalValue)}</TableCell>
            <TableCell className="text-right">{formatCurrency(row.avgValue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function TradeInBranchTable({ data, isLoading }: { data: TradeInBranchPerformance[]; isLoading: boolean }) {
  if (isLoading) return <TableSkeleton rows={4} />
  if (!data.length) return <EmptyState icon={Users} message="No branch data available" />

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Branch</TableHead>
          <TableHead className="text-right">Trade-Ins</TableHead>
          <TableHead className="text-right">Completed</TableHead>
          <TableHead className="text-right">Rate</TableHead>
          <TableHead className="text-right">Total Value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">{row.name}</TableCell>
            <TableCell className="text-right">{row.totalTradeIns}</TableCell>
            <TableCell className="text-right">{row.completedTradeIns}</TableCell>
            <TableCell className="text-right">
              <span
                className={cn(
                  'font-medium',
                  row.completionRate >= 50
                    ? 'text-green-600'
                    : row.completionRate >= 30
                      ? 'text-yellow-600'
                      : 'text-red-500'
                )}
              >
                {row.completionRate}%
              </span>
            </TableCell>
            <TableCell className="text-right">{formatCurrency(row.totalValue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export default function AutomotiveReports() {
  const [dateRange, setDateRange] = useState<DateRange>('this_month')

  const {
    branchId: selectedBranchId,
    selectValue: branchSelectValue,
    handleSelectChange: handleBranchChange,
  } = useBranchFilter()

  const analyticsDateRange = useMemo(() => toAnalyticsDateRange(dateRange), [dateRange])
  const testDriveDateRange = useMemo(() => toTestDriveDateRange(dateRange), [dateRange])
  const tradeInDateRange = useMemo(() => toTradeInDateRange(dateRange), [dateRange])

  const {
    data: dealAnalytics,
    isLoading: analyticsLoading,
    refetch: refetchAnalytics,
    isFetching: analyticsFetching,
  } = useDealAnalyticsDashboard(analyticsDateRange)

  const { data: testDriveAnalytics, isLoading: testDriveLoading } = useTestDriveDashboard(testDriveDateRange)

  const { data: tradeInAnalytics, isLoading: tradeInAnalyticsLoading } = useTradeInAnalyticsDashboard(tradeInDateRange)

  const { data: vehiclesData, isLoading: vehiclesLoading } = useVehicles({
    page: 1,
    limit: 100,
    branchId: selectedBranchId,
  })

  const { data: dealsData, isLoading: dealsLoading } = useDeals({
    page: 1,
    limit: 100,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })

  const { data: tradeInsData, isLoading: tradeInsLoading } = useTradeIns({
    page: 1,
    limit: 100,
  })

  const { data: branchesData } = useBranches({ page: 1, limit: 100 })
  const branches = branchesData?.data || []

  const isLoading = vehiclesLoading || dealsLoading || tradeInsLoading || analyticsLoading || testDriveLoading

  const metrics = useMemo(() => {
    const vehicles = vehiclesData?.data || []
    const tradeIns = tradeInsData?.data || []

    const inStock = vehicles.filter((v) => v.status === 'IN_STOCK').length
    const reserved = vehicles.filter((v) => v.status === 'RESERVED').length
    const inventoryValue = vehicles
      .filter((v) => v.status === 'IN_STOCK' || v.status === 'RESERVED')
      .reduce((acc, v) => acc + (v.listPrice || 0), 0)

    const inStockVehicles = vehicles.filter((v) => v.status === 'IN_STOCK')
    const avgDaysOnLot =
      inStockVehicles.length > 0
        ? Math.round(
            inStockVehicles.reduce((acc, v) => {
              if (!v.createdAt) return acc
              const days = Math.floor((Date.now() - new Date(v.createdAt).getTime()) / (1000 * 60 * 60 * 24))
              return acc + days
            }, 0) / inStockVehicles.length
          )
        : 0

    const completedTradeIns = tradeIns.filter((t) => t.status === 'COMPLETED')
    const tradeInValue = completedTradeIns.reduce((acc, t) => acc + (t.acceptedValue || t.offeredValue || 0), 0)

    return {
      inventory: { total: inStock + reserved, inStock, reserved, value: inventoryValue, avgDaysOnLot },
      tradeIns: { total: tradeIns.length, completed: completedTradeIns.length, value: tradeInValue },
    }
  }, [vehiclesData, tradeInsData])

  const salesTrendData = useMemo(() => {
    if (!dealAnalytics?.timeSeries) return []
    return dealAnalytics.timeSeries.map((point) => ({
      date: point.date,
      value: point.salesValue,
      count: point.wonDeals,
    }))
  }, [dealAnalytics?.timeSeries])

  const tremorSalesTrendData = useMemo(() => {
    if (!dealAnalytics?.timeSeries) return []
    return dealAnalytics.timeSeries.map((point) => ({
      date: format(parseISO(point.date), 'MMM d'),
      'Sales Value': point.salesValue,
      'Gross Profit': point.grossProfit,
    }))
  }, [dealAnalytics?.timeSeries])

  const inventoryChartData = useMemo(() => {
    const vehicles = vehiclesData?.data || []
    const statusCounts = vehicles.reduce(
      (acc, v) => {
        acc[v.status] = (acc[v.status] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )
    return Object.entries(statusCounts).map(([status, count]) => ({ status, count }))
  }, [vehiclesData])

  const pipelineData = useMemo(() => {
    const deals = dealsData?.data || []
    const stageMap = new Map<string, { value: number; count: number; color: string }>()
    deals.forEach((deal) => {
      if (!deal.stage) return
      const existing = stageMap.get(deal.stage.name) || { value: 0, count: 0, color: deal.stage.color || '#64748b' }
      stageMap.set(deal.stage.name, {
        value: existing.value + (deal.value || 0),
        count: existing.count + 1,
        color: existing.color,
      })
    })
    return Array.from(stageMap.entries()).map(([name, data]) => ({
      name,
      value: data.value,
      count: data.count,
      color: data.color,
    }))
  }, [dealsData])

  const topVehicleBarData = useMemo(() => {
    if (!dealAnalytics?.topVehicles) return []
    return dealAnalytics.topVehicles.slice(0, 8).map((v) => ({
      name: `${v.make} ${v.model || ''}`.trim(),
      value: v.count,
    }))
  }, [dealAnalytics?.topVehicles])

  const repPerformanceData = useMemo(() => {
    if (!dealAnalytics?.byRep) return []
    return dealAnalytics.byRep.slice(0, 10).map((rep) => ({ name: rep.name, value: rep.salesValue }))
  }, [dealAnalytics?.byRep])

  const branchPerformanceData = useMemo(() => {
    if (!dealAnalytics?.byBranch) return []
    return dealAnalytics.byBranch
      .filter((b) => b.salesValue > 0)
      .slice(0, 10)
      .map((branch) => ({ name: branch.name, value: branch.salesValue }))
  }, [dealAnalytics?.byBranch])

  const lostReasonsBarData = useMemo(() => {
    if (!dealAnalytics?.lostReasons) return []
    return dealAnalytics.lostReasons.slice(0, 6).map((r) => ({ name: r.reason, value: r.count }))
  }, [dealAnalytics?.lostReasons])

  const inventoryAging = useMemo(() => {
    const vehicles = (vehiclesData?.data || []).filter((v) => v.status === 'IN_STOCK')
    const aging = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 }
    vehicles.forEach((v) => {
      if (!v.createdAt) return
      const days = Math.floor((Date.now() - new Date(v.createdAt).getTime()) / (1000 * 60 * 60 * 24))
      if (days <= 30) aging['0-30']++
      else if (days <= 60) aging['31-60']++
      else if (days <= 90) aging['61-90']++
      else aging['90+']++
    })
    return Object.entries(aging).map(([range, count]) => ({
      range,
      count,
      percentage: vehicles.length > 0 ? Math.round((count / vehicles.length) * 100) : 0,
    }))
  }, [vehiclesData])

  const kpis = dealAnalytics?.kpis
  const tdKpis = testDriveAnalytics?.kpis

  if (isLoading) {
    return (
      <PageContainer className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageTitle title="Reports" description="Automotive sales and inventory analytics" />
        <div className="flex items-center gap-2">
          <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
            <SelectTrigger className="w-[150px]">
              <Calendar className="mr-2 h-4 w-4" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_RANGE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {branches.length > 1 && (
            <Select value={branchSelectValue} onValueChange={handleBranchChange}>
              <SelectTrigger className="w-[160px]">
                <Filter className="mr-2 h-4 w-4" />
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

          <Button variant="outline" size="icon" onClick={() => refetchAnalytics()} disabled={analyticsFetching}>
            <RefreshCw className={cn('h-4 w-4', analyticsFetching && 'animate-spin')} />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Download className="mr-2 h-4 w-4" />
                Export
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Export as PDF</DropdownMenuItem>
              <DropdownMenuItem>Export as CSV</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="sales">Sales</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="trade-ins">Trade-Ins</TabsTrigger>
          <TabsTrigger value="popia" className="gap-2">
            <Shield className="h-4 w-4" />
            POPIA
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Total Sales"
              value={formatCurrency(kpis?.totalSalesValue || 0)}
              subtitle={`${kpis?.wonDeals || 0} vehicles sold`}
              icon={DollarSign}
              iconColor="text-green-600"
            />
            <KPICard
              title="Front-End Gross"
              value={formatCurrency(kpis?.frontEndGross || 0)}
              subtitle={`${formatCurrency(kpis?.avgGrossPerUnit || 0)} avg GPU`}
              icon={TrendingUp}
              iconColor="text-emerald-600"
            />
            <KPICard
              title="Win Rate"
              value={`${kpis?.winRate?.toFixed(1) || 0}%`}
              subtitle={`${kpis?.lostDeals || 0} lost deals`}
              icon={Target}
              iconColor="text-blue-600"
            />
            <KPICard
              title="Avg Days to Close"
              value={(kpis?.avgDaysToClose || 0).toString()}
              subtitle="Won deals"
              icon={Clock}
              iconColor="text-purple-600"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Inventory Value"
              value={formatCurrency(metrics.inventory.value)}
              subtitle={`${metrics.inventory.total} vehicles`}
              icon={Car}
              iconColor="text-blue-600"
            />
            <KPICard
              title="Avg Days on Lot"
              value={metrics.inventory.avgDaysOnLot.toString()}
              subtitle="In-stock vehicles"
              icon={Calendar}
              iconColor={metrics.inventory.avgDaysOnLot > 60 ? 'text-red-600' : 'text-green-600'}
            />
            <KPICard
              title="Pipeline Value"
              value={formatCurrency(kpis?.pipelineValue || 0)}
              subtitle={`${kpis?.activeDeals || 0} active deals`}
              icon={Users}
              iconColor="text-orange-600"
            />
            <KPICard
              title="Test Drive Conversion"
              value={`${tdKpis?.conversionRate?.toFixed(1) || 0}%`}
              subtitle={`${tdKpis?.completed || 0} completed`}
              icon={Car}
              iconColor="text-indigo-600"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {salesTrendData.length > 0 ? (
              <TremorAreaChart
                title="Sales & Gross Profit Trend"
                data={tremorSalesTrendData}
                index="date"
                categories={['Sales Value', 'Gross Profit']}
                colors={['indigo', 'emerald']}
                valueFormatter={(v) => formatCurrency(v)}
              />
            ) : (
              <SalesChart data={salesTrendData} title="Sales Trend" height={250} />
            )}
            <StageDistributionChart data={pipelineData} title="Pipeline by Stage" height={250} showValue />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <TremorBarList
              title="Top Selling Vehicles"
              data={topVehicleBarData}
              valueFormatter={(v) => `${v} sold`}
              color="indigo"
            />
            <InventoryAgingCard data={inventoryAging} />
            <TradeInSummaryCard
              total={metrics.tradeIns.total}
              completed={metrics.tradeIns.completed}
              value={metrics.tradeIns.value}
            />
          </div>
        </TabsContent>

        {/* Sales Tab */}
        <TabsContent value="sales" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Vehicles Sold"
              value={(kpis?.wonDeals || 0).toString()}
              icon={Car}
              iconColor="text-green-600"
            />
            <KPICard
              title="Total Revenue"
              value={formatCurrency(kpis?.totalSalesValue || 0)}
              icon={DollarSign}
              iconColor="text-blue-600"
            />
            <KPICard
              title="Average Deal Size"
              value={formatCurrency(kpis?.avgDealValue || 0)}
              icon={TrendingUp}
              iconColor="text-purple-600"
            />
            <KPICard
              title="Front-End Gross"
              value={formatCurrency(kpis?.frontEndGross || 0)}
              subtitle={`${formatCurrency(kpis?.avgGrossPerUnit || 0)} per unit`}
              icon={Target}
              iconColor="text-emerald-600"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Win Rate"
              value={`${kpis?.winRate?.toFixed(1) || 0}%`}
              icon={TrendingUp}
              iconColor="text-green-600"
            />
            <KPICard
              title="Lost Deals"
              value={(kpis?.lostDeals || 0).toString()}
              subtitle={`${kpis?.lostRate?.toFixed(1) || 0}% lost rate`}
              icon={TrendingDown}
              iconColor="text-red-600"
            />
            <KPICard
              title="Active Deals"
              value={(kpis?.activeDeals || 0).toString()}
              icon={Users}
              iconColor="text-orange-600"
            />
            <KPICard
              title="Weighted Pipeline"
              value={formatCurrency(kpis?.weightedPipeline || 0)}
              subtitle="By probability"
              icon={Target}
              iconColor="text-blue-600"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {salesTrendData.length > 0 ? (
              <TremorAreaChart
                title="Revenue Over Time"
                data={tremorSalesTrendData}
                index="date"
                categories={['Sales Value', 'Gross Profit']}
                colors={['indigo', 'emerald']}
                valueFormatter={(v) => formatCurrency(v)}
              />
            ) : (
              <SalesChart data={salesTrendData} title="Revenue Over Time" height={300} />
            )}
            <StageDistributionChart data={pipelineData} title="Deals by Stage" height={300} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <TremorBarList
              title="Lost Deal Reasons"
              data={lostReasonsBarData}
              valueFormatter={(v) => `${v} deals`}
              color="rose"
            />
            <TremorBarList
              title="Top Selling Vehicles"
              data={topVehicleBarData}
              valueFormatter={(v) => `${v} sold`}
              color="emerald"
            />
          </div>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Sales Rep Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <SalesRepTable data={dealAnalytics?.byRep || []} isLoading={analyticsLoading} />
              </CardContent>
            </Card>

            <TremorBarList
              title="Revenue by Sales Rep"
              data={repPerformanceData}
              valueFormatter={(v) => formatCurrency(v)}
              color="indigo"
            />
          </div>

          {branches.length > 1 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Branch Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <BranchTable data={dealAnalytics?.byBranch || []} isLoading={analyticsLoading} />
                </CardContent>
              </Card>

              <TremorBarList
                title="Revenue by Branch"
                data={branchPerformanceData}
                valueFormatter={(v) => formatCurrency(v)}
                color="emerald"
              />
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Test Drive Conversion</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KPICard
                  title="Total Test Drives"
                  value={(tdKpis?.total || 0).toString()}
                  icon={Car}
                  iconColor="text-blue-600"
                />
                <KPICard
                  title="Completed"
                  value={(tdKpis?.completed || 0).toString()}
                  subtitle={`${tdKpis?.completionRate?.toFixed(1) || 0}% completion`}
                  icon={Target}
                  iconColor="text-green-600"
                />
                <KPICard
                  title="Conversion Rate"
                  value={`${tdKpis?.conversionRate?.toFixed(1) || 0}%`}
                  subtitle={`${tdKpis?.dealsCreated || 0} deals`}
                  icon={TrendingUp}
                  iconColor="text-emerald-600"
                />
                <KPICard
                  title="Deal Value"
                  value={formatCurrency(tdKpis?.dealValue || 0)}
                  subtitle="From test drives"
                  icon={DollarSign}
                  iconColor="text-purple-600"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Inventory Tab */}
        <TabsContent value="inventory" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Total Inventory"
              value={metrics.inventory.total.toString()}
              subtitle={`${metrics.inventory.inStock} in stock`}
              icon={Car}
              iconColor="text-blue-600"
            />
            <KPICard
              title="Inventory Value"
              value={formatCurrency(metrics.inventory.value)}
              icon={DollarSign}
              iconColor="text-green-600"
            />
            <KPICard
              title="Reserved"
              value={metrics.inventory.reserved.toString()}
              icon={Calendar}
              iconColor="text-purple-600"
            />
            <KPICard
              title="Avg Days on Lot"
              value={metrics.inventory.avgDaysOnLot.toString()}
              icon={TrendingDown}
              iconColor={metrics.inventory.avgDaysOnLot > 60 ? 'text-red-600' : 'text-green-600'}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <InventoryChart data={inventoryChartData} title="Inventory by Status" height={300} />
            <InventoryAgingCard data={inventoryAging} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vehicle Sales Performance</CardTitle>
            </CardHeader>
            <CardContent>
              <VehicleSalesTable data={dealAnalytics?.topVehicles || []} isLoading={analyticsLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Trade-Ins Tab */}
        <TabsContent value="trade-ins" className="space-y-6">
          {/* KPI Cards Row 1 */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Total Trade-Ins"
              value={(tradeInAnalytics?.kpis?.totalTradeIns || 0).toString()}
              subtitle={`${tradeInAnalytics?.kpis?.pendingTradeIns || 0} pending`}
              icon={ArrowUpDown}
              iconColor="text-blue-600"
            />
            <KPICard
              title="Completion Rate"
              value={`${tradeInAnalytics?.kpis?.completionRate || 0}%`}
              subtitle={`${tradeInAnalytics?.kpis?.completedTradeIns || 0} completed`}
              icon={Target}
              iconColor={
                (tradeInAnalytics?.kpis?.completionRate || 0) >= 50
                  ? 'text-green-600'
                  : (tradeInAnalytics?.kpis?.completionRate || 0) >= 35
                    ? 'text-yellow-600'
                    : 'text-red-500'
              }
            />
            <KPICard
              title="Total Accepted Value"
              value={formatCurrency(tradeInAnalytics?.kpis?.totalAcceptedValue || 0)}
              subtitle={`${formatCurrency(tradeInAnalytics?.kpis?.avgAcceptedValue || 0)} avg`}
              icon={DollarSign}
              iconColor="text-green-600"
            />
            <KPICard
              title="Avg Margin"
              value={formatCurrency(tradeInAnalytics?.kpis?.avgMargin || 0)}
              subtitle={`${tradeInAnalytics?.kpis?.avgMarginPercent || 0}% of market`}
              icon={TrendingUp}
              iconColor="text-emerald-600"
            />
          </div>

          {/* KPI Cards Row 2 */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Avg Market Value"
              value={formatCurrency(tradeInAnalytics?.kpis?.avgMarketValue || 0)}
              subtitle="Appraised trade-ins"
              icon={Car}
              iconColor="text-purple-600"
            />
            <KPICard
              title="Avg Time to Appraisal"
              value={`${tradeInAnalytics?.kpis?.avgTimeToAppraisal || 0}h`}
              subtitle="From submission"
              icon={Clock}
              iconColor="text-orange-600"
            />
            <KPICard
              title="With Finance"
              value={(tradeInAnalytics?.kpis?.withFinanceCount || 0).toString()}
              subtitle={formatCurrency(tradeInAnalytics?.kpis?.totalSettlementAmount || 0) + ' settled'}
              icon={DollarSign}
              iconColor="text-red-500"
            />
            <KPICard
              title="Avg Mileage"
              value={`${((tradeInAnalytics?.kpis?.avgMileage || 0) / 1000).toFixed(0)}k km`}
              subtitle="All trade-ins"
              icon={Calendar}
              iconColor="text-blue-600"
            />
          </div>

          {/* Pipeline */}
          <TradeInPipelineCard data={tradeInAnalytics?.pipeline || []} isLoading={tradeInAnalyticsLoading} />

          {/* Valuation Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Valuation Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <h4 className="text-sm font-medium text-muted-foreground">Value Comparison</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Avg Market Value</span>
                      <span className="font-medium">
                        {formatCurrency(tradeInAnalytics?.valuation?.avgMarketValue || 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Avg Offered Value</span>
                      <span className="font-medium">
                        {formatCurrency(tradeInAnalytics?.valuation?.avgOfferedValue || 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Avg Accepted Value</span>
                      <span className="font-medium">
                        {formatCurrency(tradeInAnalytics?.valuation?.avgAcceptedValue || 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t">
                      <span className="text-sm font-medium">Avg Discount</span>
                      <span className="font-bold text-green-600">
                        {formatCurrency(tradeInAnalytics?.valuation?.avgDiscount || 0)} (
                        {tradeInAnalytics?.valuation?.avgDiscountPercent || 0}%)
                      </span>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <h4 className="text-sm font-medium text-muted-foreground">Margin Distribution</h4>
                  <div className="space-y-2">
                    {(tradeInAnalytics?.valuation?.marginDistribution || []).map((bucket) => (
                      <div key={bucket.range} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span>{bucket.range}</span>
                          <span className="font-medium">
                            {bucket.count} ({bucket.percentage}%)
                          </span>
                        </div>
                        <Progress value={bucket.percentage} className="h-1.5" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tables Row */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">By Condition</CardTitle>
              </CardHeader>
              <CardContent>
                <TradeInConditionTable data={tradeInAnalytics?.byCondition || []} isLoading={tradeInAnalyticsLoading} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Top Makes/Models</CardTitle>
              </CardHeader>
              <CardContent>
                <TradeInMakesTable data={tradeInAnalytics?.topMakes || []} isLoading={tradeInAnalyticsLoading} />
              </CardContent>
            </Card>
          </div>

          {/* Branch Performance */}
          {branches.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Trade-In Performance by Branch</CardTitle>
              </CardHeader>
              <CardContent>
                <TradeInBranchTable data={tradeInAnalytics?.byBranch || []} isLoading={tradeInAnalyticsLoading} />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* POPIA Compliance Tab */}
        <TabsContent value="popia" className="space-y-6">
          <POPIAComplianceDashboard initialBranchId={branchSelectValue} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
