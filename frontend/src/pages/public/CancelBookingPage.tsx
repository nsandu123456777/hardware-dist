/**
 * Public Cancel Booking Page
 *
 * This page allows guests to cancel their booking using a secure token
 * received via email. No authentication required.
 *
 * Route: /booking/cancel/:token
 */

import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Calendar, Clock, User, AlertCircle, Loader2, Check, XCircle, MapPin, Video, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useBookingByCancelToken, useCancelBookingByToken } from '@/hooks/api/usePublicBooking'
import { getBookingPageStyles, type BookingBackgroundTheme } from '@/utils/colors'

// =============================================================================
// Helpers
// =============================================================================

function formatDate(dateString: string): string {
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

export default function CancelBookingPage() {
  const { token } = useParams<{ token: string }>()
  const [reason, setReason] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)

  // Fetch booking details
  const { data: bookingData, isLoading, error, isFetched } = useBookingByCancelToken(token || '')

  const cancelMutation = useCancelBookingByToken(token || '')

  // Handle missing token
  if (!token) {
    return (
      <PublicPageLayout>
        <ErrorState title="Invalid Link" message="This cancellation link appears to be invalid or incomplete." />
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
            <XCircle className="h-8 w-8 text-muted-foreground" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Already Cancelled</h1>
          <p className="text-muted-foreground">This booking has already been cancelled.</p>
        </div>
      </PublicPageLayout>
    )
  }

  // Cancellation success
  if (cancelMutation.isSuccess) {
    return (
      <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <Check className="h-8 w-8 text-green-600" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Booking Cancelled</h1>
          <p className="mb-8 text-muted-foreground">
            Your meeting has been cancelled. A confirmation email has been sent to {booking.guestEmail}.
          </p>

          <div className="mx-auto max-w-sm rounded-lg bg-muted/50 p-6 text-left">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-medium text-muted-foreground line-through">{booking.meetingType.name}</h2>
              <span className="rounded-full bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive">
                Cancelled
              </span>
            </div>
            <div className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4" />
                <span className="line-through">{formatDate(booking.startTime)}</span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4" />
                <span className="line-through">
                  {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-8 text-sm text-muted-foreground">
            {host?.name && tenant?.slug && booking.meetingType.slug ? (
              <>
                Want to reschedule?{' '}
                <a href={`/book/${tenant.slug}/${booking.meetingType.slug}`} className="text-primary hover:underline">
                  Book a new time
                </a>
              </>
            ) : (
              'If you need to book a new meeting, please contact the host.'
            )}
          </p>
        </div>
      </PublicPageLayout>
    )
  }

  // Confirmation dialog
  if (showConfirm) {
    return (
      <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-4">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
            <h1 className="mb-2 text-2xl font-semibold">Cancel This Meeting?</h1>
            <p className="text-muted-foreground">
              This action cannot be undone. {host?.name} will be notified of the cancellation.
            </p>
          </div>

          {/* Meeting details */}
          <div className="mb-6 rounded-lg bg-muted/50 p-4">
            <h2 className="mb-3 font-medium">{booking.meetingType.name}</h2>
            <div className="space-y-2 text-sm">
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
            </div>
          </div>

          {/* Reason input */}
          <div className="mb-6 space-y-2">
            <Label htmlFor="reason">Reason for cancellation (optional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Let the host know why you're cancelling..."
              className="min-h-[80px]"
            />
          </div>

          {/* Error message */}
          {cancelMutation.isError && (
            <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {(cancelMutation.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                'Failed to cancel booking. Please try again.'}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowConfirm(false)}
              disabled={cancelMutation.isPending}
            >
              Go Back
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => cancelMutation.mutate(reason || undefined)}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                'Yes, Cancel Meeting'
              )}
            </Button>
          </div>
        </div>
      </PublicPageLayout>
    )
  }

  // Main view - show booking details with cancel option
  return (
    <PublicPageLayout tenantName={tenant?.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
      <div className="py-4">
        <div className="mb-6 text-center">
          <h1 className="mb-2 text-2xl font-semibold">Cancel Your Meeting</h1>
          <p className="text-muted-foreground">Review your meeting details below before cancelling.</p>
        </div>

        {/* Meeting details */}
        <div className="mb-6 rounded-lg border p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-medium">{booking.meetingType.name}</h2>
            <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">Confirmed</span>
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

        {/* Check if meeting is in the past */}
        {new Date(booking.startTime) < new Date() ? (
          <div className="rounded-lg bg-muted/50 p-4 text-center text-sm text-muted-foreground">
            This meeting has already occurred and cannot be cancelled.
          </div>
        ) : (
          <Button variant="destructive" className="w-full" size="lg" onClick={() => setShowConfirm(true)}>
            Cancel This Meeting
          </Button>
        )}
      </div>
    </PublicPageLayout>
  )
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
