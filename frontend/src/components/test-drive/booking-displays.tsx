/**
 * Test Drive Booking Display Components
 *
 * Display-only components for test drive booking pages.
 *
 * @module components/test-drive/booking-displays
 */

import { Calendar, Clock, User, MapPin, Check, Car, Building2, Phone, Mail } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import type { PublicTestDriveSalesRep, TestDriveBookingConfirmation } from '@/hooks/api/usePublicTestDriveBooking'

// =============================================================================
// Helper Functions
// =============================================================================

function formatCurrency(amount: number, currency: string = 'ZAR'): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

// =============================================================================
// Sales Rep Card
// =============================================================================

export interface SalesRepCardProps {
  salesRep: PublicTestDriveSalesRep
}

export function SalesRepCard({ salesRep }: SalesRepCardProps) {
  return (
    <div className="mb-6 flex items-center gap-4 rounded-xl border bg-primary/5 p-5">
      <Avatar className="h-16 w-16">
        <AvatarImage src={salesRep.avatar || undefined} alt={`${salesRep.firstName} ${salesRep.lastName}`} />
        <AvatarFallback className="text-lg">{getInitials(salesRep.firstName, salesRep.lastName)}</AvatarFallback>
      </Avatar>
      <div>
        <p className="text-sm text-muted-foreground">Your dedicated sales consultant</p>
        <p className="text-lg font-semibold">
          {salesRep.firstName} {salesRep.lastName}
        </p>
      </div>
    </div>
  )
}

// =============================================================================
// Vehicle Info Card
// =============================================================================

export interface VehicleInfoCardProps {
  vehicle: {
    year: number
    make: string
    model: string
    variant?: string | null
    salePrice?: number | null
    listPrice?: number | null
    currency?: string
    exteriorColor?: string | null
    mileage?: number | null
    primaryImage?: {
      url: string
      thumbnailUrl?: string | null
    } | null
  }
  branch: {
    name: string
    address?: string | null
    city?: string | null
    province?: string | null
    phone?: string | null
    email?: string | null
  }
  durationMinutes: number
}

export function VehicleInfoCard({ vehicle, branch, durationMinutes }: VehicleInfoCardProps) {
  const price = vehicle.salePrice || vehicle.listPrice

  return (
    <>
      {/* Vehicle Image */}
      {vehicle.primaryImage && (
        <div className="mb-6 aspect-video w-full overflow-hidden rounded-xl bg-muted">
          <img
            src={vehicle.primaryImage.thumbnailUrl || vehicle.primaryImage.url}
            alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {/* Vehicle Details */}
      <div className="mb-6">
        <h1 className="mb-1 text-2xl font-semibold">
          {vehicle.year} {vehicle.make} {vehicle.model}
        </h1>
        {vehicle.variant && <p className="mb-3 text-muted-foreground">{vehicle.variant}</p>}

        {price && (
          <p className="mb-4 text-2xl font-bold text-primary">{formatCurrency(price, vehicle.currency || 'ZAR')}</p>
        )}

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1">
            <Clock className="h-3.5 w-3.5" />
            <span>{durationMinutes} min</span>
          </div>
          {vehicle.exteriorColor && (
            <div className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1">
              <Car className="h-3.5 w-3.5" />
              <span>{vehicle.exteriorColor}</span>
            </div>
          )}
          {vehicle.mileage && (
            <div className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1">
              <span>{vehicle.mileage.toLocaleString()} km</span>
            </div>
          )}
        </div>
      </div>

      {/* Branch Info */}
      <div className="rounded-xl border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="font-medium">{branch.name}</h3>
            {branch.address && (
              <p className="mt-1 text-sm text-muted-foreground">
                {branch.address}
                {branch.city && `, ${branch.city}`}
                {branch.province && `, ${branch.province}`}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              {branch.phone && (
                <a href={`tel:${branch.phone}`} className="flex items-center gap-1.5 text-primary hover:underline">
                  <Phone className="h-3.5 w-3.5" />
                  {branch.phone}
                </a>
              )}
              {branch.email && (
                <a href={`mailto:${branch.email}`} className="flex items-center gap-1.5 text-primary hover:underline">
                  <Mail className="h-3.5 w-3.5" />
                  {branch.email}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

// =============================================================================
// Booking Confirmation
// =============================================================================

export interface BookingConfirmationProps {
  booking: TestDriveBookingConfirmation
  formatDate: (date: Date) => string
  formatTime: (isoString: string) => string
  onBookAnother?: () => void
}

export function BookingConfirmation({ booking, formatDate, formatTime, onBookAnother }: BookingConfirmationProps) {
  return (
    <div className="py-8 text-center">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
        <Check className="h-8 w-8 text-green-600" />
      </div>
      <h1 className="mb-2 text-2xl font-semibold">Test Drive Booked!</h1>
      <p className="mb-8 text-muted-foreground">You'll receive a confirmation email at {booking.guestEmail}</p>

      <div className="mx-auto max-w-sm rounded-lg bg-muted/50 p-6 text-left">
        <h2 className="mb-4 font-medium">
          {booking.vehicle.year} {booking.vehicle.make} {booking.vehicle.model}
        </h2>
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-3">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span>{formatDate(new Date(booking.startTime))}</span>
          </div>
          <div className="flex items-center gap-3">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span>
              {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <span>{booking.branch.name}</span>
          </div>
          {booking.salesRep && (
            <div className="flex items-center gap-3">
              <User className="h-4 w-4 text-muted-foreground" />
              <span>
                With {booking.salesRep.firstName} {booking.salesRep.lastName}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 space-y-2 text-sm text-muted-foreground">
        <p>Please bring your driver's license and arrive 10 minutes early.</p>
        {onBookAnother && (
          <p>
            Need to make changes?{' '}
            <button onClick={onBookAnother} className="text-primary hover:underline">
              Book another time
            </button>
          </p>
        )}
      </div>
    </div>
  )
}

// =============================================================================
// Selected Slot Summary
// =============================================================================

export interface SelectedSlotSummaryProps {
  date: Date
  startTime: string
  endTime: string
  durationMinutes: number
  formatDate: (date: Date) => string
  formatTime: (isoString: string) => string
  salesRep?: PublicTestDriveSalesRep | null
}

export function SelectedSlotSummary({
  date,
  startTime,
  endTime,
  durationMinutes,
  formatDate,
  formatTime,
  salesRep,
}: SelectedSlotSummaryProps) {
  return (
    <div className="mb-6 rounded-lg bg-primary/5 p-4">
      <div className="flex items-center gap-3 text-sm font-medium">
        <Calendar className="h-4 w-4 text-primary" />
        <span>{formatDate(date)}</span>
      </div>
      <div className="mt-2 flex items-center gap-3 text-sm">
        <Clock className="h-4 w-4 text-primary" />
        <span>
          {formatTime(startTime)} - {formatTime(endTime)} ({durationMinutes} min)
        </span>
      </div>
      {salesRep && (
        <div className="mt-2 flex items-center gap-3 text-sm">
          <User className="h-4 w-4 text-primary" />
          <span>
            With {salesRep.firstName} {salesRep.lastName}
          </span>
        </div>
      )}
    </div>
  )
}
