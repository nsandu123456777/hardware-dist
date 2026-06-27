/**
 * Reports.tsx - Automotive Reports Page
 *
 * Provides comprehensive reporting and analytics for automotive dealership operations.
 * Includes sales performance, inventory analysis, and dealership-specific KPIs.
 */

import { lazy, Suspense } from 'react'
import { PageLoader } from '@/components/ui/page-loader'

const AutomotiveReports = lazy(() => import('@/pages/AutomotiveReports'))

export default function Reports() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AutomotiveReports />
    </Suspense>
  )
}
