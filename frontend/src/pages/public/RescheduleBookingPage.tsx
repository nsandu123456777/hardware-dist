/**
 * Public Reschedule Booking Page
 *
 * This page allows guests to reschedule their booking using a secure token
 * received via email. No authentication required.
 *
 * Route: /booking/reschedule/:token
 *
 * Features:
 * - Shows current booking details
 * - Date picker for new date
 * - Time slot selection
 * - Confirmation step
 */

import { useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import {
  Calendar,
  Clock,
  User,
  AlertCircle,
  Loader2,
  Check,
  ChevronLeft,
  MapPin,
  Video,
  Phone,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  useBookingByRescheduleToken,
  useRescheduleAvailableSlots,
  useRescheduleBookingByToken,
  type TimeSlot,
} from '@/hooks/api/usePublicBooking'
import { cn } from '@/utils/cn'
import { getBookingPageStyles, type BookingBackgroundTheme } from '@/utils/colors'

// =============================================================================
// Types
// =============================================================================

type RescheduleStep = 'current' | 'date' | 'time' | 'confirmation'

// =============================================================================
// Helpers
// =============================================================================

function formatDate(dateString: string, format: 'short' | 'long' = 'long'): string {
  if (format === 'short') {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  }
  return new Date(dateString).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function formatTime(dateString: string): string {
  return new Date(dateString).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

function formatDateISO(date: Date): string {
  return date.toISOString().split('T')[0]
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

function startOfDay(date: Date): Date {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  return result
}

function getLocationIcon(locationType: string) {
  switch (locationType) {
    case 'video':
      return Video
    case 'phone':
      return Phone
    case 'in_person':
      return MapPin
    default:
      return Video
  }
}

function getLocationLabel(locationType: string, details?: string | null): string {
  switch (locationType) {
    case 'video':
      return details || 'Video call'
    case 'phone':
      return details || 'Phone call'
    case 'in_person':
      return details || 'In person'
    default:
      return 'Meeting'
  }
}

// =============================================================================
// Main Component
// =============================================================================

export default function RescheduleBookingPage() {
  const { token } = useParams<{ token: string }>()
  const [step, setStep] = useState<RescheduleStep>('current')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null)

  // Get user's timezone
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  // Fetch booking details
  const { data: bookingData, isLoading, error, isFetched } = useBookingByRescheduleToken(token || '')

  // Fetch available slots when date is selected
  const { data: slotsData, isLoading: isLoadingSlots } = useRescheduleAvailableSlots(
    token || '',
    selectedDate,
    timezone
  )

  const rescheduleMutation = useRescheduleBookingByToken(token || '')

  // Generate date options (next 30 days)
  // NOTE: useMemo must be called before any early returns (React rules of hooks)
  const dateOptions = useMemo(() => {
    const dates: Date[] = []
    const today = startOfDay(new Date())
    for (let i = 0; i < 30; i++) {
      dates.push(addDays(today, i))
    }
    return dates
  }, [])

  // Handle missing token
  if (!token) {
    return (
      <PublicPageLayout>
        <ErrorState title="Invalid Link" message="This reschedule link appears to be invalid or incomplete." />
      </PublicPageLayout>
    )
  }

  // Loading state
  if (isLoading || !isFetched) {
    return (
      <PublicPageLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="sr-only">Loading booking details...</span>
        </div>
      </PublicPageLayout>
    )
  }

  // Error state
  if (error || !bookingData) {
    const errorMessage =
      (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'This booking could not be found or the link has expired.'
    return (
      <PublicPageLayout>
        <ErrorState title="Booking Not Found" message={errorMessage} />
      </PublicPageLayout>
    )
  }

  const { booking, tenant, host } = bookingData
  const LocationIcon = getLocationIcon(booking.meetingType.locationType)

  // Already cancelled
  if (booking.status === 'cancelled') {
    return (
      <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Booking Cancelled</h1>
          <p className="text-muted-foreground">This booking has been cancelled and cannot be rescheduled.</p>
        </div>
      </PublicPageLayout>
    )
  }

  // Handlers
  const handleStartReschedule = () => {
    setStep('date')
  }

  const handleDateSelect = (date: Date) => {
    setSelectedDate(formatDateISO(date))
    setSelectedSlot(null)
    setStep('time')
  }

  const handleSlotSelect = (slot: TimeSlot) => {
    setSelectedSlot(slot)
  }

  const handleBack = () => {
    if (step === 'date') {
      setStep('current')
      setSelectedDate(null)
      setSelectedSlot(null)
    } else if (step === 'time') {
      setStep('date')
      setSelectedSlot(null)
    }
  }

  const handleConfirm = async () => {
    if (!selectedSlot) return

    try {
      await rescheduleMutation.mutateAsync({
        startTime: selectedSlot.startTime,
        timezone,
      })
      setStep('confirmation')
    } catch {
      // Error handled by mutation state
    }
  }

  // Reschedule success
  if (step === 'confirmation' && rescheduleMutation.isSuccess) {
    const newBooking = rescheduleMutation.data.booking
    return (
      <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <Check className="h-8 w-8 text-green-600" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Meeting Rescheduled!</h1>
          <p className="mb-8 text-muted-foreground">
            Your meeting has been rescheduled. A confirmation email has been sent to {booking.guestEmail}.
          </p>

          {/* Old time (struck through) */}
          <div className="mx-auto max-w-sm rounded-lg bg-destructive/5 p-4 text-left mb-4">
            <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Previous Time</p>
            <div className="text-sm text-muted-foreground line-through">
              {formatDate(booking.startTime)} at {formatTime(booking.startTime)}
            </div>
          </div>

          {/* New time */}
          <div className="mx-auto max-w-sm rounded-lg bg-green-50 p-6 text-left border border-green-200">
            <p className="mb-2 text-xs font-medium uppercase text-green-600">New Time</p>
            <h2 className="mb-4 font-medium">{booking.meetingType.name}</h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>{formatDate(newBooking.startTime)}</span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>
                  {formatTime(newBooking.startTime)} - {formatTime(newBooking.endTime)}
                </span>
              </div>
              {host && (
                <div className="flex items-center gap-3">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span>With {host.name}</span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <LocationIcon className="h-4 w-4 text-muted-foreground" />
                <span>{getLocationLabel(booking.meetingType.locationType, booking.meetingType.locationDetails)}</span>
              </div>
            </div>
          </div>
        </div>
      </PublicPageLayout>
    )
  }

  // Step: Current booking (initial view)
  if (step === 'current') {
    // Check if meeting is in the past
    const isPast = new Date(booking.startTime) < new Date()

    return (
      <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-4">
          <div className="mb-6 text-center">
            <h1 className="mb-2 text-2xl font-semibold">Reschedule Your Meeting</h1>
            <p className="text-muted-foreground">Review your current booking and select a new time.</p>
          </div>

          {/* Current booking details */}
          <div className="mb-6 rounded-lg border p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-medium">{booking.meetingType.name}</h2>
              <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                Current Booking
              </span>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>{formatDate(booking.startTime)}</span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>
                  {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
                </span>
              </div>
              {host && (
                <div className="flex items-center gap-3">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span>With {host.name}</span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <LocationIcon className="h-4 w-4 text-muted-foreground" />
                <span>{getLocationLabel(booking.meetingType.locationType, booking.meetingType.locationDetails)}</span>
              </div>
            </div>

            <div className="mt-4 border-t pt-4">
              <p className="text-sm text-muted-foreground">
                <strong>Guest:</strong> {booking.guestName} ({booking.guestEmail})
              </p>
            </div>
          </div>

          {isPast ? (
            <div className="rounded-lg bg-muted/50 p-4 text-center text-sm text-muted-foreground">
              This meeting has already occurred and cannot be rescheduled.
            </div>
          ) : (
            <Button className="w-full" size="lg" onClick={handleStartReschedule}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Choose a New Time
            </Button>
          )}
        </div>
      </PublicPageLayout>
    )
  }

  // Step: Select date
  if (step === 'date') {
    return (
      <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-4">
          <button
            onClick={handleBack}
            className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>

          <h2 className="mb-2 font-medium">Select a New Date</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Current: {formatDate(booking.startTime, 'short')} at {formatTime(booking.startTime)}
          </p>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-7">
            {dateOptions.map((date) => {
              const isToday = formatDateISO(date) === formatDateISO(new Date())
              const isCurrentDate = formatDateISO(date) === formatDateISO(new Date(booking.startTime))
              return (
                <button
                  key={date.toISOString()}
                  onClick={() => handleDateSelect(date)}
                  className={cn(
                    'rounded-lg border p-3 text-center transition-colors',
                    'hover:border-primary hover:bg-primary/5',
                    isToday && 'border-primary/50',
                    isCurrentDate && 'bg-muted'
                  )}
                >
                  <div className="text-xs text-muted-foreground">
                    {date.toLocaleDateString('en-US', { weekday: 'short' })}
                  </div>
                  <div className="text-lg font-medium">{date.getDate()}</div>
                  <div className="text-xs text-muted-foreground">
                    {date.toLocaleDateString('en-US', { month: 'short' })}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </PublicPageLayout>
    )
  }

  // Step: Select time
  if (step === 'time' && selectedDate) {
    return (
      <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-4">
          <button
            onClick={handleBack}
            className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to dates
          </button>

          <h2 className="mb-2 font-medium">{formatDate(selectedDate)}</h2>
          <p className="mb-4 text-sm text-muted-foreground">Timezone: {timezone}</p>

          {isLoadingSlots ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : !slotsData?.slots || slotsData.slots.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">
              <p>No available times on this date.</p>
              <button onClick={handleBack} className="mt-2 text-primary hover:underline">
                Choose another date
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 mb-6">
                {slotsData.slots.map((slot) => (
                  <button
                    key={slot.startTime}
                    onClick={() => handleSlotSelect(slot)}
                    className={cn(
                      'rounded-lg border p-3 text-center font-medium transition-colors',
                      'hover:border-primary hover:bg-primary/5',
                      selectedSlot?.startTime === slot.startTime && 'border-primary bg-primary/10'
                    )}
                  >
                    {formatTime(slot.startTime)}
                  </button>
                ))}
              </div>

              {selectedSlot && (
                <div className="border-t pt-4">
                  {/* Summary */}
                  <div className="mb-4 rounded-lg bg-muted/50 p-4">
                    <p className="mb-2 text-sm font-medium">New Time Selected:</p>
                    <div className="flex items-center gap-3 text-sm">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>{formatDate(selectedSlot.startTime)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-sm">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {formatTime(selectedSlot.startTime)} - {formatTime(selectedSlot.endTime)}
                      </span>
                    </div>
                  </div>

                  {/* Error message */}
                  {rescheduleMutation.isError && (
                    <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                      {(rescheduleMutation.error as { response?: { data?: { message?: string } } })?.response?.data
                        ?.message || 'Failed to reschedule. Please try again.'}
                    </div>
                  )}

                  <Button className="w-full" size="lg" onClick={handleConfirm} disabled={rescheduleMutation.isPending}>
                    {rescheduleMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Rescheduling...
                      </>
                    ) : (
                      'Confirm New Time'
                    )}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </PublicPageLayout>
    )
  }

  // Fallback
  return null
}

// =============================================================================
// Sub-components
// =============================================================================

interface PublicPageLayoutProps {
  children: React.ReactNode
  tenantName?: string
  brandColor?: string
  backgroundTheme?: BookingBackgroundTheme
}

function PublicPageLayout({ children, tenantName, brandColor, backgroundTheme = 'light' }: PublicPageLayoutProps) {
  // Apply isolated booking page theme - completely separate from app theme system
  const pageStyles = getBookingPageStyles(backgroundTheme, brandColor)

  return (
    <div className="min-h-screen" style={pageStyles}>
      <div className="mx-auto max-w-xl px-4 py-10">
        <div
          className="rounded-xl border p-6 shadow-sm sm:p-8"
          style={{
            backgroundColor: 'var(--booking-card-background)',
            borderColor: 'var(--booking-border)',
          }}
        >
          {children}
        </div>
        <p className="mt-6 text-center text-xs" style={{ color: 'var(--booking-muted-foreground)' }}>
          {tenantName ? `${tenantName} - ` : ''}Powered by Zorah CRM
        </p>
      </div>
    </div>
  )
}

interface ErrorStateProps {
  title: string
  message: string
}

function ErrorState({ title, message }: ErrorStateProps) {
  return (
    <div className="py-12 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
        <AlertCircle className="h-8 w-8 text-destructive" />
      </div>
      <h1 className="mb-2 text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{message}</p>
    </div>
  )
}
