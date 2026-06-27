/**
 * Tenant Booking Landing Page
 *
 * Public page showing all available meeting types for a tenant.
 * Accessed via /book/:tenantSlug
 *
 * Features:
 * - Lists all active meeting types for the tenant
 * - Shows host names, durations, and descriptions
 * - Links to individual booking pages
 * - Mobile-responsive design
 * - Tenant branding support (logo, accent color)
 */

import { useParams, useNavigate } from 'react-router-dom'
import { Calendar, Clock, Video, Phone, MapPin, ArrowRight, Loader2 } from 'lucide-react'
import { usePublicTenantBookingPage, type PublicMeetingTypeListItem } from '@/hooks/api/usePublicBooking'
import { cn } from '@/utils/cn'
import { getBookingPageStyles, type BookingBackgroundTheme } from '@/utils/colors'
import type { TenantBranding } from '@/types/branding'

const LOCATION_ICONS = {
  video: Video,
  phone: Phone,
  in_person: MapPin,
} as const

const LOCATION_LABELS = {
  video: 'Video call',
  phone: 'Phone call',
  in_person: 'In person',
} as const

function MeetingTypeCard({
  meeting,
  tenantSlug,
  themeConfig,
}: {
  meeting: PublicMeetingTypeListItem
  tenantSlug: string
  themeConfig: { cardBackground: string; border: string }
}) {
  const navigate = useNavigate()
  const LocationIcon = LOCATION_ICONS[meeting.locationType]

  // Use meeting's own color for the dot (the color chosen when creating the meeting type)
  // This is intentionally the meeting type's color, NOT the host's brand color
  const meetingDotColor = meeting.color

  return (
    <button
      onClick={() => navigate(`/book/${tenantSlug}/${meeting.slug}`)}
      className={cn(
        'group flex w-full items-start gap-4 rounded-xl border p-6 text-left shadow-sm transition-all',
        'hover:shadow-md hover:border-primary/50'
      )}
      style={{
        backgroundColor: themeConfig.cardBackground,
        borderColor: themeConfig.border,
      }}
    >
      {/* Color accent - uses the meeting type's color */}
      <div
        className="mt-1 h-3 w-3 shrink-0 rounded-full"
        style={{ backgroundColor: meetingDotColor || 'hsl(var(--primary))' }}
      />

      {/* Content */}
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">{meeting.name}</h3>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {meeting.duration} min
          </span>
          <span className="flex items-center gap-1">
            <LocationIcon className="h-4 w-4" />
            {LOCATION_LABELS[meeting.locationType]}
          </span>
        </div>

        {meeting.description && (
          <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{meeting.description}</p>
        )}

        <p className="mt-3 text-sm text-muted-foreground/70">with {meeting.hostName}</p>
      </div>

      {/* Arrow */}
      <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-primary" />
    </button>
  )
}

export default function TenantBookingPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>()
  const { data, isLoading, error, isFetched } = usePublicTenantBookingPage(tenantSlug || '')

  // Loading state
  if (isLoading || !isFetched) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading booking page...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <Calendar className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Page Not Found</h1>
          <p className="mt-2 text-muted-foreground">This booking page doesn't exist or is no longer available.</p>
          <p className="mt-4 text-sm text-muted-foreground/70">
            Please check the URL or contact the person who shared this link.
          </p>
        </div>
      </div>
    )
  }

  const { tenant, meetingTypes } = data
  const branding = tenant.branding as TenantBranding | null
  const accentColor = branding?.accentColor
  const logoUrl = branding?.logo

  // Get the first meeting type's host background theme (all meeting types from same tenant
  // should use their host's theme settings)
  const firstMeetingTheme = meetingTypes[0]?.hostBackgroundTheme as BookingBackgroundTheme | undefined

  // No meeting types available
  if (meetingTypes.length === 0) {
    return (
      <div
        className="flex min-h-screen items-center justify-center px-4"
        style={getBookingPageStyles('light', accentColor)}
      >
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-warning/10">
            <Calendar className="h-8 w-8 text-warning" />
          </div>
          <h1 className="text-2xl font-bold">No Meetings Available</h1>
          <p className="mt-2" style={{ color: 'var(--booking-muted-foreground)' }}>
            {tenant.name} hasn't set up any booking links yet.
          </p>
          <p className="mt-4 text-sm" style={{ color: 'var(--booking-muted-foreground)', opacity: 0.7 }}>
            Please contact them directly to schedule a meeting.
          </p>
        </div>
      </div>
    )
  }

  // Apply isolated booking page theme - completely separate from app theme system
  const pageStyles = getBookingPageStyles(firstMeetingTheme || 'light', accentColor)
  const themeConfig = {
    cardBackground: 'var(--booking-card-background)',
    border: 'var(--booking-border)',
  }

  return (
    <div className="min-h-screen" style={pageStyles}>
      {/* Header */}
      <header
        className="border-b"
        style={{
          backgroundColor: 'var(--booking-card-background)',
          borderColor: 'var(--booking-border)',
        }}
      >
        <div className="mx-auto max-w-3xl px-4 py-8 text-center">
          {/* Tenant logo or fallback icon */}
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`${tenant.name} logo`}
              className="mx-auto mb-4 h-16 w-16 rounded-full object-cover"
            />
          ) : (
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Calendar className="h-8 w-8 text-primary" />
            </div>
          )}
          <h1 className="text-2xl font-bold">{tenant.name}</h1>
          <p className="mt-2" style={{ color: 'var(--booking-muted-foreground)' }}>
            Select a meeting type to book an appointment
          </p>
        </div>
      </header>

      {/* Meeting types list */}
      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="space-y-4">
          {meetingTypes.map((meeting) => (
            <MeetingTypeCard key={meeting.id} meeting={meeting} tenantSlug={tenantSlug!} themeConfig={themeConfig} />
          ))}
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center">
          <p className="text-xs" style={{ color: 'var(--booking-muted-foreground)', opacity: 0.7 }}>
            Powered by Zorah CRM
          </p>
        </footer>
      </main>
    </div>
  )
}
