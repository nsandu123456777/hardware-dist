/**
 * InsightsTab
 *
 * Displays market comparison data for a specific vehicle.
 * Shows pricing position relative to market listings from Carfind.co.za.
 */

import { Skeleton } from '@/components/ui/skeleton'
import { useVehicleMarketComparison, useScanVehicleMarket } from '@/hooks/api/useMarketingHub'
import { MarketComparisonCard } from './MarketComparisonCard'

interface InsightsTabProps {
  vehicleId: string
}

/**
 * InsightsTab - Main component
 */
export function InsightsTab({ vehicleId }: InsightsTabProps) {
  // Fetch market comparison for this vehicle
  const { data: comparisonData, isLoading: isLoadingComparison } = useVehicleMarketComparison(vehicleId)

  const scanMarket = useScanVehicleMarket()

  // Loading state
  if (isLoadingComparison) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Market Comparison Section */}
      <MarketComparisonCard
        comparison={comparisonData?.comparison || null}
        isLoading={isLoadingComparison}
        onScan={() => scanMarket.mutate(vehicleId)}
        isScanning={scanMarket.isPending}
        message={comparisonData?.message}
      />
    </div>
  )
}
