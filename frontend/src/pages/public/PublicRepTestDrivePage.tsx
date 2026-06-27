/**
 * Public Rep-Specific Test Drive Booking Page
 *
 * Route: /test-drive/:tenantSlug/rep/:repId/:vehicleId
 *
 * This page is accessible without authentication and allows customers
 * to book test drives via a link sent by a specific sales rep.
 * The booking is automatically assigned to that rep.
 */

import { useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import {
  usePublicRepTestDrivePageData,
  usePublicRepTestDriveSlots,
  useCreatePublicRepTestDriveBooking,
} from '@/hooks/api/usePublicTestDriveBooking'
import { PublicTestDriveBookingPage } from '@/components/test-drive/PublicTestDriveBookingPage'

export default function PublicRepTestDrivePage() {
  const { tenantSlug, repId, vehicleId } = useParams<{
    tenantSlug: string
    repId: string
    vehicleId: string
  }>()

  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  const validParams = Boolean(tenantSlug && repId && vehicleId)

  const {
    data: pageData,
    isLoading: isLoadingPage,
    error: pageError,
    isError: isPageError,
    isFetched: isPageFetched,
  } = usePublicRepTestDrivePageData(tenantSlug || '', repId || '', vehicleId || '')

  const { data: slotsData, isLoading: isLoadingSlots } = usePublicRepTestDriveSlots(
    tenantSlug || '',
    repId || '',
    vehicleId || '',
    selectedDate,
    timezone,
    pageData?.settings?.defaultDuration
  )

  const createBooking = useCreatePublicRepTestDriveBooking(tenantSlug || '', repId || '', vehicleId || '')

  // Handle missing params
  if (!validParams) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center">
        <div className="rounded-xl border bg-background p-8 text-center max-w-md">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Invalid Booking Link</h1>
          <p className="text-muted-foreground">This booking link appears to be incomplete or malformed.</p>
        </div>
      </div>
    )
  }

  return (
    <PublicTestDriveBookingPage
      mode="rep"
      pageData={pageData || null}
      salesRep={pageData?.salesRep}
      slotsData={slotsData}
      isLoadingPage={isLoadingPage}
      isLoadingSlots={isLoadingSlots}
      isPageError={isPageError}
      isPageFetched={isPageFetched}
      pageError={pageError as Error | null}
      createBooking={createBooking}
      timezone={timezone}
      selectedDate={selectedDate}
      onDateSelect={setSelectedDate}
    />
  )
}
