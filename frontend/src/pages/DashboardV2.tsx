/**
 * DashboardV2.tsx - Automotive Dashboard
 *
 * The main dashboard for the Zorah Automotive platform, optimized for
 * dealership operations including vehicle inventory, sales pipeline,
 * and dealership-specific KPIs.
 */

import { PageContainer } from '@/components/layout'
import { Loader2 } from 'lucide-react'
import { useDashboardV2 } from '@/hooks/api'
import { AutomotiveDashboard } from '@/components/dashboard'

/**
 * DashboardV2 - Automotive dealership dashboard
 *
 * Provides specialized views for dealership operations including:
 * - Vehicle inventory tracking
 * - Sales pipeline specific to automotive
 * - Dealership-specific KPIs
 */
export default function DashboardV2() {
  const { data, isLoading, error } = useDashboardV2()

  if (error) {
    return (
      <PageContainer className="flex items-center justify-center">
        <div className="text-center">
          <p className="text-destructive mb-2">Failed to load dashboard</p>
          <p className="text-sm text-muted-foreground">{error.message}</p>
        </div>
      </PageContainer>
    )
  }

  if (isLoading || !data) {
    return (
      <PageContainer className="flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <AutomotiveDashboard greeting={data.greeting} />
    </PageContainer>
  )
}
