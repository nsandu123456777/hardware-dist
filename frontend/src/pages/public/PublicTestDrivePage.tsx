/**
 * Public Test Drive Booking Page
 *
 * Route: /test-drive/:tenantSlug/:branchSlug/:vehicleSlug
 *
 * This page is accessible without authentication and allows customers
 * to book test drives for vehicles at dealership branches.
 * The booking is auto-assigned to a sales rep via branch strategy.
 */

import { useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import {
  usePublicTestDrivePageData,
  usePublicTestDriveSlots,
  useCreatePublicTestDriveBooking,
} from '@/hooks/api/usePublicTestDriveBooking'
import { PublicTestDriveBookingPage } from '@/components/test-drive/PublicTestDriveBookingPage'

export default function PublicTestDrivePage() {
  const { tenantSlug, branchSlug, vehicleSlug } = useParams<{
    tenantSlug: string
    branchSlug: string
    vehicleSlug: string
  }>()

  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  const validSlugs = Boolean(tenantSlug && branchSlug && vehicleSlug)

  const {
    data: pageData,
    isLoading: isLoadingPage,
    error: pageError,
    isError: isPageError,
    isFetched: isPageFetched,
  } = usePublicTestDrivePageData(tenantSlug || '', branchSlug || '', vehicleSlug || '')

  const { data: slotsData, isLoading: isLoadingSlots } = usePublicTestDriveSlots(
    tenantSlug || '',
    branchSlug || '',
    vehicleSlug || '',
    selectedDate,
    timezone,
    pageData?.settings?.defaultDuration
  )

  const createBooking = useCreatePublicTestDriveBooking(tenantSlug || '', branchSlug || '', vehicleSlug || '')

  // Handle missing slugs
  if (!validSlugs) {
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
      mode="public"
      pageData={pageData || null}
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
