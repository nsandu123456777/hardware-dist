/**
 * AutomotiveDashboard.tsx - Dealership-Specific Dashboard
 *
 * This is a specialized dashboard designed for automotive dealership tenants.
 * It provides dealership-specific KPIs and visualizations that differ from
 * the standard CRM dashboard.
 *
 * Key features:
 * - Vehicle inventory overview (total count, in-stock, reserved)
 * - Inventory value tracking
 * - Active deals and pipeline value
 * - Today's scheduled test drives
 * - Sales trend visualization
 * - Pipeline stage distribution
 *
 * Data sources:
 * - useVehicles: Fetches vehicle inventory data
 * - useDeals: Fetches sales deal data
 * - useTodaysTestDrives: Fetches today's scheduled test drives
 *
 * Branch filtering:
 * - Users with multi-branch access see all data
 * - Single-branch users only see their branch's data
 *
 * This component is rendered by DashboardV2 when the tenant has the
 * automotive feature flag enabled.
 */

import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Car, DollarSign, TrendingUp, CalendarCheck, Users, ArrowUpDown, Clock, ChevronRight } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/lib/currency'
import { KPICard } from './KPICard'
import { SalesChart } from './SalesChart'
import { InventoryChart } from './InventoryChart'
import { StageDistributionChart } from './StageDistributionChart'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import { useVehicles } from '@/hooks/api/useVehicles'
import { useDeals } from '@/hooks/api/useDeals'
import { useTodaysTestDrives } from '@/hooks/api/useTestDrives'
import { Loader2 } from 'lucide-react'

/**
 * Shape of greeting data when passed as an object
 * Matches the greeting data from useDashboardV2
 */
interface GreetingData {
  name: string
  timeOfDay: 'morning' | 'afternoon' | 'evening'
}

/**
 * Props for the AutomotiveDashboard component
 *
 * @property greeting - Either a pre-formatted string greeting or a GreetingData object
 *   - String: Used directly as the greeting text
 *   - Object: Formatted to "Good {timeOfDay}, {name}"
 * @property className - Optional additional CSS classes
 */
interface AutomotiveDashboardProps {
  greeting?: string | GreetingData
  className?: string
}

/**
 * AutomotiveDashboard - Main dashboard component for automotive/dealership tenants
 *
 * Layout (top to bottom):
 * 1. Greeting header (optional)
 * 2. KPI grid (4 cards: inventory count, value, deals, test drives)
 * 3. Charts row (sales trend + pipeline distribution)
 * 4. Second row (inventory by status + today's test drives list)
 * 5. Quick action buttons
 *
 * All data is fetched on mount and computed metrics are memoized for performance.
 */
export function AutomotiveDashboard({ greeting, className }: AutomotiveDashboardProps) {
  /**
   * Branch access hook determines data filtering scope
   * - primaryBranchId: The user's primary branch (for single-branch filtering)
   * - canViewAllBranches: Whether user has multi-branch access
   */
  const { primaryBranchId, canViewAllBranches } = useBranchAccess()

  /**
   * Convert greeting to display string
   * Handles both string input (already formatted) and object input (needs formatting)
   */
  // Convert greeting object to string if needed
  const greetingText = useMemo(() => {
    if (typeof greeting === 'string') return greeting
    if (greeting) return `Good ${greeting.timeOfDay}, ${greeting.name}`
    return undefined
  }, [greeting])

  /**
   * Fetch vehicle inventory data
   * - Fetches up to 100 vehicles for dashboard stats
   * - Filtered by branch if user doesn't have multi-branch access
   * - Data used for inventory KPIs and inventory status chart
   */
  // Fetch vehicles for inventory stats
  const { data: vehiclesData, isLoading: vehiclesLoading } = useVehicles({
    page: 1,
    limit: 100,
    branchId: canViewAllBranches ? undefined : primaryBranchId || undefined,
  })

  /**
   * Fetch deals data for sales statistics
   * - Fetches up to 100 most recent deals
   * - Sorted by creation date (newest first)
   * - Used for deal KPIs and pipeline distribution chart
   */
  // Fetch deals for sales stats
  const { data: dealsData, isLoading: dealsLoading } = useDeals({
    page: 1,
    limit: 100,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })

  /**
   * Fetch today's scheduled test drives
   * - Filtered by branch if applicable
   * - Returns only test drives scheduled for current day
   */
  // Fetch today's test drives
  const { data: testDrives, isLoading: testDrivesLoading } = useTodaysTestDrives(
    canViewAllBranches ? undefined : primaryBranchId || undefined
  )

  // Combined loading state - true if any data source is still loading
  const isLoading = vehiclesLoading || dealsLoading || testDrivesLoading

  /**
   * Calculate KPI values from raw data
   *
   * Memoized to avoid recalculation on every render. Only recalculates when
   * vehiclesData, dealsData, or testDrives changes.
   *
   * Computed values:
   * - totalInventory: Sum of in-stock and reserved vehicles
   * - inStock: Vehicles available for sale
   * - reserved: Vehicles with pending sales
   * - inventoryValue: Total price of available inventory
   * - activeDeals: Deals not in Won/Lost stage
   * - totalDealValue: Sum of active deal values
   * - wonDeals: Count of won deals
   * - wonValue: Sum of won deal values
   * - testDrivesToday: Count of today's scheduled test drives
   */
  // Calculate KPIs
  const kpis = useMemo(() => {
    const vehicles = vehiclesData?.data || []
    const deals = dealsData?.data || []

    // Group vehicles by status for inventory breakdown
    // Inventory counts by status
    const inventoryByStatus = vehicles.reduce(
      (acc, v) => {
        acc[v.status] = (acc[v.status] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    // Extract key inventory counts
    const inStock = inventoryByStatus['IN_STOCK'] || 0
    const reserved = inventoryByStatus['RESERVED'] || 0
    const totalInventory = inStock + reserved

    // Sum up the list prices of all available vehicles
    // Calculate total inventory value
    const inventoryValue = vehicles
      .filter((v) => v.status === 'IN_STOCK' || v.status === 'RESERVED')
      .reduce((acc, v) => acc + (v.listPrice || 0), 0)

    // Separate deals by stage for different KPIs
    // Deal stats
    const activeDeals = deals.filter((d) => !['Won', 'Lost'].includes(d.stage?.name || ''))
    const wonDeals = deals.filter((d) => d.stage?.name === 'Won')
    const totalDealValue = activeDeals.reduce((acc, d) => acc + (d.value || 0), 0)
    const wonValue = wonDeals.reduce((acc, d) => acc + (d.value || 0), 0)

    return {
      totalInventory,
      inStock,
      reserved,
      inventoryValue,
      activeDeals: activeDeals.length,
      totalDealValue,
      wonDeals: wonDeals.length,
      wonValue,
      testDrivesToday: testDrives?.length || 0,
    }
  }, [vehiclesData, dealsData, testDrives])

  /**
   * Transform vehicle data for the inventory status donut chart
   * Groups vehicles by status and counts each group
   */
  // Inventory chart data
  const inventoryChartData = useMemo(() => {
    const vehicles = vehiclesData?.data || []
    // Count vehicles per status
    const statusCounts = vehicles.reduce(
      (acc, v) => {
        acc[v.status] = (acc[v.status] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    // Convert to array format expected by chart component
    return Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
    }))
  }, [vehiclesData])

  /**
   * Transform deal data for the pipeline distribution chart
   * Groups deals by stage and calculates total value and count per stage
   */
  // Pipeline distribution chart data
  const pipelineData = useMemo(() => {
    const deals = dealsData?.data || []
    // Use Map to accumulate values per stage
    const stageMap = new Map<string, { value: number; count: number; color: string }>()

    deals.forEach((deal) => {
      if (!deal.stage) return
      // Get existing accumulator or create new one
      const existing = stageMap.get(deal.stage.name) || {
        value: 0,
        count: 0,
        color: deal.stage.color || '#64748b', // Default gray if no color set
      }
      // Update accumulator with this deal's data
      stageMap.set(deal.stage.name, {
        value: existing.value + (deal.value || 0),
        count: existing.count + 1,
        color: existing.color,
      })
    })

    // Convert Map to array for chart consumption
    return Array.from(stageMap.entries()).map(([name, data]) => ({
      name,
      value: data.value,
      count: data.count,
      color: data.color,
    }))
  }, [dealsData])

  /**
   * Generate sales trend data for the last 7 days
   *
   * NOTE: This is currently mock data for demonstration purposes.
   * In production, this would come from a backend API endpoint that
   * aggregates actual sales data by day.
   *
   * Each data point contains:
   * - date: ISO date string
   * - value: Sales value for that day
   * - count: Number of sales for that day
   */
  // Generate mock sales trend data (would come from backend in production)
  const salesTrendData = useMemo(() => {
    // For now, generate mock data for demonstration
    const today = new Date()
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today)
      date.setDate(date.getDate() - (6 - i))
      return {
        date: date.toISOString(),
        value: Math.floor(Math.random() * 500000) + 100000,
        count: Math.floor(Math.random() * 5) + 1,
      }
    })
  }, [])

  /**
   * Loading state - show spinner while any data is loading
   * This prevents partial/inconsistent data from being displayed
   */
  if (isLoading) {
    return (
      <div className={cn('flex items-center justify-center py-20', className)}>
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className={cn('space-y-6', className)}>
      {/* Greeting - Optional header with personalized message */}
      {/* Greeting */}
      {greetingText && (
        <div>
          <h1 className="text-xl font-semibold">{greetingText}</h1>
          <p className="text-sm text-muted-foreground">Here's your dealership overview for today</p>
        </div>
      )}

      {/* KPI Grid - Four key metrics in responsive grid */}
      {/* 1 col mobile, 2 cols tablet, 4 cols desktop */}
      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Inventory - Vehicle count with breakdown */}
        <KPICard
          title="Total Inventory"
          value={kpis.totalInventory}
          subtitle={`${kpis.inStock} in stock, ${kpis.reserved} reserved`}
          icon={Car}
          iconColor="text-blue-600"
        />
        {/* Inventory Value - Total monetary value of stock */}
        <KPICard
          title="Inventory Value"
          value={formatCurrency(kpis.inventoryValue)}
          icon={DollarSign}
          iconColor="text-green-600"
        />
        {/* Active Deals - Pipeline count with total value */}
        <KPICard
          title="Active Deals"
          value={kpis.activeDeals}
          subtitle={formatCurrency(kpis.totalDealValue)}
          icon={TrendingUp}
          iconColor="text-purple-600"
        />
        {/* Test Drives Today - Today's scheduled count */}
        <KPICard
          title="Test Drives Today"
          value={kpis.testDrivesToday}
          icon={CalendarCheck}
          iconColor="text-orange-600"
        />
      </div>

      {/* Charts Row - Sales trend and pipeline distribution side by side */}
      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Line chart showing sales over the last 7 days */}
        <SalesChart data={salesTrendData} title="Sales Trend (Last 7 Days)" height={220} />
        {/* Donut/bar chart showing deal value distribution by stage */}
        <StageDistributionChart data={pipelineData} title="Pipeline Distribution" height={220} showValue />
      </div>

      {/* Second Row - Inventory chart and test drives list */}
      {/* Second Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Inventory by Status - Donut chart showing vehicle status breakdown */}
        {/* Inventory by Status */}
        <InventoryChart data={inventoryChartData} title="Inventory by Status" height={180} />

        {/* Today's Test Drives - List of upcoming test drives */}
        {/* Takes 2 columns on large screens */}
        {/* Today's Test Drives */}
        <div className="rounded-lg border bg-card p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-muted-foreground">Today's Test Drives</h3>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/test-drives">
                View All
                <ChevronRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </div>
          {/* Conditional rendering: show list if test drives exist, otherwise show empty state */}
          {testDrives && testDrives.length > 0 ? (
            <div className="space-y-2">
              {/* Show max 4 test drives on dashboard */}
              {testDrives.slice(0, 4).map((td) => (
                <div key={td.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-3">
                    {/* Clock icon for time-based item */}
                    <div className="flex-shrink-0">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      {/* Guest name */}
                      <p className="text-sm font-medium">{td.guestName}</p>
                      {/* Vehicle details if available */}
                      {td.vehicle && (
                        <p className="text-xs text-muted-foreground">
                          {td.vehicle.year} {td.vehicle.make} {td.vehicle.model}
                        </p>
                      )}
                    </div>
                  </div>
                  {/* Scheduled time badge */}
                  <Badge variant="secondary" className="text-xs">
                    {format(parseISO(td.startTime), 'HH:mm')}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            // Empty state when no test drives scheduled
            <div className="text-center py-8 text-sm text-muted-foreground">
              <CalendarCheck className="h-8 w-8 mx-auto mb-2 opacity-50" />
              No test drives scheduled for today
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions - Navigation shortcuts to key sections */}
      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild>
          <Link to="/vehicles">
            <Car className="h-4 w-4 mr-2" />
            View Inventory
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link to="/deals">
            <TrendingUp className="h-4 w-4 mr-2" />
            View Deals
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link to="/trade-ins">
            <ArrowUpDown className="h-4 w-4 mr-2" />
            Trade-Ins
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link to="/contacts">
            <Users className="h-4 w-4 mr-2" />
            Contacts
          </Link>
        </Button>
      </div>
    </div>
  )
}
