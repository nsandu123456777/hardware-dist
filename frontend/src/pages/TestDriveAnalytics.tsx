/**
 * Test Drive Analytics Dashboard
 *
 * Comprehensive analytics page for test drive performance tracking.
 * Displays KPIs, time series trends, performance by branch/rep,
 * and source breakdown.
 *
 * @module pages/TestDriveAnalytics
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Phase 4: Reporting Dashboard
 */

import { useState, useMemo } from 'react'
import {
  Car,
  Calendar,
  TrendingUp,
  Users,
  CheckCircle2,
  AlertTriangle,
  UserCircle,
  Link2,
  Target,
  Clock,
  Filter,
  Download,
  ChevronDown,
  RefreshCw,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { PageTitle } from '@/components/ui/page-title'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/lib/currency'
import { KPICard } from '@/components/dashboard'
import { TremorMetricCard, TremorAreaChart, TremorDonutChart, TremorBarList } from '@/components/dashboard'
import {
  useTestDriveDashboard,
  getDateRangeForDays,
  getThisMonthDateRange,
  getLastMonthDateRange,
  formatConversionRate,
  formatTestDriveStatus,
  getConversionRateColor,
  getNoShowRateColor,
  type TestDriveDateRange,
  type PerformanceMetrics,
  type RecentTestDrive,
} from '@/hooks/api/useTestDriveAnalytics'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'

// ============================================================================
// Types
// ============================================================================

/**
 * Date range preset options
 */
type DateRangePreset = '7d' | '30d' | 'this_month' | 'last_month' | '90d'

const DATE_RANGE_OPTIONS: { value: DateRangePreset; label: string }[] = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: '90d', label: 'Last 90 Days' },
]

/**
 * Convert preset to actual date range
 */
function getDateRangeFromPreset(preset: DateRangePreset): TestDriveDateRange {
  switch (preset) {
    case '7d':
      return getDateRangeForDays(7)
    case '30d':
      return getDateRangeForDays(30)
    case 'this_month':
      return getThisMonthDateRange()
    case 'last_month':
      return getLastMonthDateRange()
    case '90d':
      return getDateRangeForDays(90)
    default:
      return getDateRangeForDays(30)
  }
}

// ============================================================================
// Component
// ============================================================================

/**
 * TestDriveAnalytics - Main analytics dashboard page
 *
 * Features:
 * - KPI cards for key metrics (completion rate, no-show rate, conversions)
 * - Time series chart showing test drive trends
 * - Performance breakdown by branch and sales rep
 * - Source analysis (public link vs internal booking)
 * - Lead qualification summary
 * - Recent activity feed
 */
export default function TestDriveAnalytics() {
  // State for filters
  const [dateRangePreset, setDateRangePreset] = useState<DateRangePreset>('30d')

  // Branch filter with smart defaults:
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const { selectValue: branchSelectValue, handleSelectChange: handleBranchChange } = useBranchFilter()

  // Calculate actual date range from preset
  const dateRange = useMemo(() => getDateRangeFromPreset(dateRangePreset), [dateRangePreset])

  // Fetch dashboard data
  const { data: dashboard, isLoading, isError, refetch, isFetching } = useTestDriveDashboard(dateRange)

  // Fetch branches for filter
  const { data: branchesData } = useBranches({ page: 1, limit: 100 })
  const branches = branchesData?.data || []

  // Transform time series data for charts
  const timeSeriesChartData = useMemo(() => {
    if (!dashboard?.timeSeries) return []
    return dashboard.timeSeries.map((point) => ({
      date: format(parseISO(point.date), 'MMM d'),
      Total: point.total,
      Completed: point.completed,
      'No Shows': point.noShows,
      Conversions: point.conversions,
    }))
  }, [dashboard?.timeSeries])

  // Transform source breakdown for donut chart
  const sourceChartData = useMemo(() => {
    if (!dashboard?.bySource) return []
    return dashboard.bySource.map((source) => ({
      name: source.label,
      value: source.count,
    }))
  }, [dashboard?.bySource])

  // Transform branch performance for bar list
  const branchBarListData = useMemo(() => {
    if (!dashboard?.byBranch) return []
    return dashboard.byBranch.map((branch) => ({
      name: branch.name,
      value: branch.total,
    }))
  }, [dashboard?.byBranch])

  // Transform rep performance for bar list
  const repBarListData = useMemo(() => {
    if (!dashboard?.byRep) return []
    return dashboard.byRep.slice(0, 10).map((rep) => ({
      name: rep.name,
      value: rep.total,
    }))
  }, [dashboard?.byRep])

  // Loading state
  if (isLoading) {
    return (
      <PageContainer className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </PageContainer>
    )
  }

  // Error state
  if (isError) {
    return (
      <PageContainer className="flex flex-col items-center justify-center py-20 gap-4">
        <AlertTriangle className="h-12 w-12 text-destructive" />
        <p className="text-muted-foreground">Failed to load analytics data</p>
        <Button onClick={() => refetch()} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </PageContainer>
    )
  }

  const kpis = dashboard?.kpis

  return (
    <PageContainer className="space-y-6">
      {/* Header with filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageTitle
          title="Test Drive Analytics"
          description="Performance metrics and insights for test drive bookings"
        />
        <div className="flex items-center gap-2">
          {/* Date Range Filter */}
          <Select value={dateRangePreset} onValueChange={(v) => setDateRangePreset(v as DateRangePreset)}>
            <SelectTrigger className="w-[160px]">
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

          {/* Branch Filter - defaults to user's primary branch for non-corporate users */}
          {branches.length > 1 && (
            <Select value={branchSelectValue} onValueChange={handleBranchChange}>
              <SelectTrigger className="w-[180px]">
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

          {/* Refresh Button */}
          <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
          </Button>

          {/* Export Dropdown */}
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

      {/* Tabs for different views */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="sources">Sources</TabsTrigger>
        </TabsList>

        {/* ================================================================
            Overview Tab - KPIs and trends
            ================================================================ */}
        <TabsContent value="overview" className="space-y-6">
          {/* Primary KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TremorMetricCard title="Total Test Drives" value={kpis?.total ?? 0} icon={Car} />
            <TremorMetricCard
              title="Completion Rate"
              value={`${kpis?.completionRate?.toFixed(1) ?? 0}%`}
              deltaType={
                kpis?.completionRate && kpis.completionRate >= 80
                  ? 'increase'
                  : kpis?.completionRate && kpis.completionRate >= 60
                    ? 'unchanged'
                    : 'decrease'
              }
              icon={CheckCircle2}
            />
            <TremorMetricCard
              title="No-Show Rate"
              value={`${kpis?.noShowRate?.toFixed(1) ?? 0}%`}
              deltaType={
                kpis?.noShowRate && kpis.noShowRate <= 10
                  ? 'increase'
                  : kpis?.noShowRate && kpis.noShowRate <= 20
                    ? 'unchanged'
                    : 'decrease'
              }
              icon={AlertTriangle}
            />
            <TremorMetricCard
              title="Conversion Rate"
              value={`${kpis?.conversionRate?.toFixed(1) ?? 0}%`}
              deltaType={
                kpis?.conversionRate && kpis.conversionRate >= 20
                  ? 'increase'
                  : kpis?.conversionRate && kpis.conversionRate >= 10
                    ? 'unchanged'
                    : 'decrease'
              }
              icon={TrendingUp}
            />
          </div>

          {/* Secondary KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title="Deals Created"
              value={kpis?.dealsCreated ?? 0}
              subtitle={formatCurrency(kpis?.dealValue ?? 0)}
              icon={Target}
              iconColor="text-green-600"
            />
            <KPICard
              title="Avg Lead Time"
              value={`${kpis?.avgLeadTime?.toFixed(1) ?? 0}h`}
              subtitle="Booking to test drive"
              icon={Clock}
              iconColor="text-blue-600"
            />
            <KPICard
              title="Public Bookings"
              value={`${kpis?.publicBookingRate?.toFixed(0) ?? 0}%`}
              subtitle="Via shareable link"
              icon={Link2}
              iconColor="text-purple-600"
            />
            <KPICard
              title="Scheduled"
              value={kpis?.scheduled ?? 0}
              subtitle="Upcoming test drives"
              icon={Calendar}
              iconColor="text-orange-600"
            />
          </div>

          {/* Time Series Chart */}
          <TremorAreaChart
            title="Test Drive Trends"
            data={timeSeriesChartData}
            index="date"
            categories={['Total', 'Completed', 'No Shows', 'Conversions']}
            colors={['indigo', 'emerald', 'rose', 'amber']}
            valueFormatter={(v) => `${v}`}
          />

          {/* Status Breakdown */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-lg border bg-card p-4">
              <h3 className="text-sm font-medium text-muted-foreground mb-4">Status Breakdown</h3>
              <div className="space-y-3">
                <StatusItem
                  label="Completed"
                  count={kpis?.completed ?? 0}
                  total={kpis?.total ?? 1}
                  color="bg-green-500"
                />
                <StatusItem
                  label="Scheduled"
                  count={kpis?.scheduled ?? 0}
                  total={kpis?.total ?? 1}
                  color="bg-blue-500"
                />
                <StatusItem
                  label="No Shows"
                  count={kpis?.noShows ?? 0}
                  total={kpis?.total ?? 1}
                  color="bg-orange-500"
                />
                <StatusItem
                  label="Cancelled"
                  count={kpis?.cancelled ?? 0}
                  total={kpis?.total ?? 1}
                  color="bg-red-500"
                />
              </div>
            </div>

            {/* Recent Activity */}
            <div className="rounded-lg border bg-card p-4 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-muted-foreground">Recent Test Drives</h3>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/test-drives">View All</Link>
                </Button>
              </div>
              <RecentTestDrivesList testDrives={dashboard?.recentTestDrives ?? []} />
            </div>
          </div>
        </TabsContent>

        {/* ================================================================
            Performance Tab - Branch and Rep breakdowns
            ================================================================ */}
        <TabsContent value="performance" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* By Branch */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Performance by Branch</h3>
              <TremorBarList
                title="Test Drives by Branch"
                data={branchBarListData}
                valueFormatter={(v) => `${v} test drives`}
                color="indigo"
              />
              <PerformanceTable data={dashboard?.byBranch ?? []} entityLabel="Branch" />
            </div>

            {/* By Rep */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Performance by Sales Rep</h3>
              <TremorBarList
                title="Test Drives by Rep (Top 10)"
                data={repBarListData}
                valueFormatter={(v) => `${v} test drives`}
                color="emerald"
              />
              <PerformanceTable data={dashboard?.byRep ?? []} entityLabel="Sales Rep" />
            </div>
          </div>
        </TabsContent>

        {/* ================================================================
            Sources Tab - Booking source analysis
            ================================================================ */}
        <TabsContent value="sources" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Source Donut Chart */}
            <TremorDonutChart
              title="Bookings by Source"
              data={sourceChartData}
              valueFormatter={(v) => `${v} bookings`}
              colors={['indigo', 'emerald', 'amber', 'rose']}
            />

            {/* Source Details */}
            <div className="rounded-lg border bg-card p-4">
              <h3 className="text-sm font-medium text-muted-foreground mb-4">Source Performance</h3>
              <div className="space-y-4">
                {dashboard?.bySource?.map((source) => (
                  <div key={source.source} className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                    <div className="flex items-center gap-3">
                      <SourceIcon source={source.source} />
                      <div>
                        <p className="text-sm font-medium">{source.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {source.count} bookings ({source.percentage.toFixed(1)}%)
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={cn('text-sm font-semibold', getConversionRateColor(source.conversionRate))}>
                        {formatConversionRate(source.conversionRate)}
                      </p>
                      <p className="text-xs text-muted-foreground">Conversion</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Source insights */}
          <div className="rounded-lg border bg-card p-4">
            <h3 className="text-sm font-medium text-muted-foreground mb-4">Source Insights</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <InsightCard
                title="Best Converting Source"
                value={
                  dashboard?.bySource?.reduce((best, curr) => (curr.conversionRate > best.conversionRate ? curr : best))
                    ?.label ?? 'N/A'
                }
                subtitle="Highest conversion rate"
                icon={TrendingUp}
              />
              <InsightCard
                title="Highest Volume Source"
                value={
                  dashboard?.bySource?.reduce((best, curr) => (curr.count > best.count ? curr : best))?.label ?? 'N/A'
                }
                subtitle="Most bookings"
                icon={Users}
              />
              <InsightCard
                title="Public Link Usage"
                value={`${kpis?.publicBookingRate?.toFixed(0) ?? 0}%`}
                subtitle="Of total bookings"
                icon={Link2}
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}

// ============================================================================
// Sub-Components
// ============================================================================

/**
 * Status breakdown item with progress bar
 */
function StatusItem({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const percentage = total > 0 ? (count / total) * 100 : 0

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium">
          {count} ({percentage.toFixed(0)}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div className={cn('h-2 rounded-full', color)} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  )
}

/**
 * Recent test drives list
 */
function RecentTestDrivesList({ testDrives }: { testDrives: RecentTestDrive[] }) {
  if (testDrives.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-muted-foreground">
        <Car className="h-8 w-8 mx-auto mb-2 opacity-50" />
        No recent test drives
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {testDrives.slice(0, 5).map((td) => {
        const { label, color } = formatTestDriveStatus(td.status)
        return (
          <div key={td.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <Clock className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">{td.guestName}</p>
                <p className="text-xs text-muted-foreground">
                  {td.vehicleInfo} - {td.branchName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge className={cn('text-xs', color)}>{label}</Badge>
              {td.dealCreated && (
                <Badge variant="outline" className="text-xs text-green-600">
                  Deal
                </Badge>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Performance metrics table
 */
function PerformanceTable({ data, entityLabel }: { data: PerformanceMetrics[]; entityLabel: string }) {
  if (data.length === 0) {
    return <div className="text-center py-4 text-sm text-muted-foreground">No data available</div>
  }

  return (
    <div className="rounded-lg border overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="px-3 py-2 text-left font-medium">{entityLabel}</th>
            <th className="px-3 py-2 text-right font-medium">Total</th>
            <th className="px-3 py-2 text-right font-medium">No-Show</th>
            <th className="px-3 py-2 text-right font-medium">Conv.</th>
          </tr>
        </thead>
        <tbody>
          {data.slice(0, 5).map((item) => (
            <tr key={item.id} className="border-t">
              <td className="px-3 py-2 font-medium truncate max-w-[150px]">{item.name}</td>
              <td className="px-3 py-2 text-right">{item.total}</td>
              <td className={cn('px-3 py-2 text-right', getNoShowRateColor(item.noShowRate))}>
                {item.noShowRate.toFixed(0)}%
              </td>
              <td className={cn('px-3 py-2 text-right', getConversionRateColor(item.conversionRate))}>
                {formatConversionRate(item.conversionRate)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Source icon component
 */
function SourceIcon({ source }: { source: string }) {
  switch (source) {
    case 'public_link':
      return <Link2 className="h-5 w-5 text-purple-600" />
    case 'staff':
      return <UserCircle className="h-5 w-5 text-blue-600" />
    case 'inbox':
      return <Users className="h-5 w-5 text-green-600" />
    default:
      return <Car className="h-5 w-5 text-gray-600" />
  }
}

/**
 * Insight card for source analysis
 */
function InsightCard({
  title,
  value,
  subtitle,
  icon: Icon,
}: {
  title: string
  value: string
  subtitle: string
  icon: React.ElementType
}) {
  return (
    <div className="p-4 rounded-lg bg-muted/30">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">{title}</span>
      </div>
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </div>
  )
}
