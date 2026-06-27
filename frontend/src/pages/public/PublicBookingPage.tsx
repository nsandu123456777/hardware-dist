/**
 * Public Booking Page
 *
 * This page is accessible without authentication and allows external guests
 * to book meetings with a tenant's users.
 *
 * Route: /book/:tenantSlug/:meetingSlug
 *
 * Features:
 * - Three-step wizard: Date -> Time -> Details
 * - Mobile-responsive design
 * - Timezone-aware slot display
 * - Form validation with clear error messages
 * - Loading and error states
 * - Booking confirmation display
 */

import { useState, useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Calendar,
  Clock,
  User,
  Users,
  Mail,
  Phone,
  FileText,
  Check,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Video,
  Plus,
  Minus,
  DollarSign,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  usePublicMeetingType,
  usePublicAvailableSlots,
  useCreatePublicBooking,
  usePublicBookingPricePreview,
  type TimeSlot,
  type AttendeeDetail,
} from '@/hooks/api/usePublicBooking'
import { cn } from '@/utils/cn'
import { getBookingPageStyles, type BookingBackgroundTheme } from '@/utils/colors'

// =============================================================================
// Types
// =============================================================================

type BookingStep = 'date' | 'time' | 'details' | 'confirmation'

interface FormData {
  guestName: string
  guestEmail: string
  guestPhone: string
  guestNotes: string
  numberOfAttendees: number
  attendeeDetails: AttendeeDetail[]
}

interface FormErrors {
  guestName?: string
  guestEmail?: string
  attendeeDetails?: { [index: number]: { name?: string; email?: string } }
}

// =============================================================================
// Helpers
// =============================================================================

function formatDate(date: Date, format: 'short' | 'long' = 'long'): string {
  if (format === 'short') {
    return date.toLocaleDateString('en-ZA', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  }
  return date.toLocaleDateString('en-ZA', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString('en-ZA', {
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

export default function PublicBookingPage() {
  const { tenantSlug, meetingSlug } = useParams<{
    tenantSlug: string
    meetingSlug: string
  }>()

  // State
  const [step, setStep] = useState<BookingStep>('date')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null)
  const [selectedDuration, setSelectedDuration] = useState<number | null>(null) // Custom duration if allowed
  const [formData, setFormData] = useState<FormData>({
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    guestNotes: '',
    numberOfAttendees: 1,
    attendeeDetails: [],
  })
  const [formErrors, setFormErrors] = useState<FormErrors>({})

  // Get user's timezone
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  // Ensure we have valid slugs before making API calls
  const validSlugs = Boolean(tenantSlug && meetingSlug)

  // API queries - only run when we have valid slugs
  const {
    data: meetingData,
    isLoading: isLoadingMeeting,
    error: meetingError,
    isError: isMeetingError,
    isFetched: isMeetingFetched,
  } = usePublicMeetingType(tenantSlug || '', meetingSlug || '')

  const { data: slotsData, isLoading: isLoadingSlots } = usePublicAvailableSlots(
    tenantSlug || '',
    meetingSlug || '',
    selectedDate,
    timezone,
    selectedDuration || undefined // Pass custom duration for slot generation
  )

  const createBooking = useCreatePublicBooking(tenantSlug || '', meetingSlug || '')

  // Price preview for paid appointments (only enabled when applicable)
  const showPricing =
    meetingData?.meetingType?.bookingMode === 'appointment' && meetingData?.meetingType?.hasProduct === true
  const effectiveDurationForPricing = selectedDuration || meetingData?.meetingType?.duration || 60

  const { data: pricePreview, isLoading: isLoadingPrice } = usePublicBookingPricePreview(
    tenantSlug || '',
    meetingSlug || '',
    {
      duration: effectiveDurationForPricing,
      numberOfAttendees: formData.numberOfAttendees,
    },
    showPricing && step === 'details' // Only fetch when on details step with pricing enabled
  )

  // Generate date options based on maxAdvance setting (default 60 days)
  // NOTE: useMemo must be called before any early returns (React rules of hooks)
  const maxAdvanceDays = meetingData?.meetingType?.maxAdvance ?? 60
  const dateOptions = useMemo(() => {
    const dates: Date[] = []
    const today = startOfDay(new Date())
    for (let i = 0; i < maxAdvanceDays; i++) {
      dates.push(addDays(today, i))
    }
    return dates
  }, [maxAdvanceDays])

  // Handle missing slugs
  if (!validSlugs) {
    return (
      <PublicPageLayout>
        <div className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Invalid Booking Link</h1>
          <p className="text-muted-foreground">This booking link appears to be incomplete or malformed.</p>
        </div>
      </PublicPageLayout>
    )
  }

  // Handlers
  const handleDateSelect = (date: Date) => {
    setSelectedDate(formatDateISO(date))
    setSelectedSlot(null)
    setStep('time')
  }

  const handleSlotSelect = (slot: TimeSlot) => {
    setSelectedSlot(slot)
    setStep('details')
  }

  const handleBack = () => {
    if (step === 'time') {
      setStep('date')
      setSelectedDate(null)
    } else if (step === 'details') {
      setStep('time')
      setSelectedSlot(null)
    }
  }

  // Handler for changing number of attendees
  const handleAttendeeCountChange = (newCount: number) => {
    const minAttendees = meetingData?.meetingType?.minAttendees ?? 1
    const maxAttendees = meetingData?.meetingType?.maxAttendees ?? 1

    // Clamp to valid range
    const clampedCount = Math.max(minAttendees, Math.min(maxAttendees, newCount))

    // Update attendee details array (excluding primary guest who uses guestName/guestEmail)
    const additionalAttendeesNeeded = clampedCount - 1
    let newDetails = [...formData.attendeeDetails]

    if (additionalAttendeesNeeded > newDetails.length) {
      // Add empty slots
      while (newDetails.length < additionalAttendeesNeeded) {
        newDetails.push({ name: '', email: '' })
      }
    } else if (additionalAttendeesNeeded < newDetails.length) {
      // Remove excess slots
      newDetails = newDetails.slice(0, additionalAttendeesNeeded)
    }

    setFormData((prev) => ({
      ...prev,
      numberOfAttendees: clampedCount,
      attendeeDetails: newDetails,
    }))
    // Clear attendee errors when count changes
    setFormErrors((prev) => ({ ...prev, attendeeDetails: undefined }))
  }

  // Handler for updating individual attendee details
  const handleAttendeeDetailChange = (index: number, field: 'name' | 'email' | 'phone', value: string) => {
    setFormData((prev) => ({
      ...prev,
      attendeeDetails: prev.attendeeDetails.map((attendee, i) =>
        i === index ? { ...attendee, [field]: value } : attendee
      ),
    }))
  }

  const validateForm = (): boolean => {
    const errors: FormErrors = {}

    if (!formData.guestName.trim()) {
      errors.guestName = 'Name is required'
    } else if (formData.guestName.trim().length < 2) {
      errors.guestName = 'Name must be at least 2 characters'
    }

    if (!formData.guestEmail.trim()) {
      errors.guestEmail = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.guestEmail.trim())) {
      errors.guestEmail = 'Please enter a valid email address'
    }

    // Validate attendee details (for additional attendees beyond the primary guest)
    if (formData.numberOfAttendees > 1) {
      const attendeeErrors: FormErrors['attendeeDetails'] = {}
      formData.attendeeDetails.forEach((attendee, index) => {
        const fieldErrors: { name?: string; email?: string } = {}
        if (!attendee.name?.trim()) {
          fieldErrors.name = 'Name is required'
        }
        if (!attendee.email?.trim()) {
          fieldErrors.email = 'Email is required'
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(attendee.email.trim())) {
          fieldErrors.email = 'Please enter a valid email'
        }
        if (Object.keys(fieldErrors).length > 0) {
          attendeeErrors[index] = fieldErrors
        }
      })
      if (Object.keys(attendeeErrors).length > 0) {
        errors.attendeeDetails = attendeeErrors
      }
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm() || !selectedSlot) return

    try {
      await createBooking.mutateAsync({
        guestName: formData.guestName.trim(),
        guestEmail: formData.guestEmail.trim().toLowerCase(),
        guestPhone: formData.guestPhone.trim() || undefined,
        guestNotes: formData.guestNotes.trim() || undefined,
        startTime: selectedSlot.startTime,
        timezone,
        // Pass custom duration if selected
        actualDuration: selectedDuration || undefined,
        // Pass attendee information
        numberOfAttendees: formData.numberOfAttendees,
        attendeeDetails:
          formData.numberOfAttendees > 1
            ? formData.attendeeDetails.map((a) => ({
                name: a.name.trim(),
                email: a.email.trim().toLowerCase(),
                phone: a.phone?.trim() || undefined,
              }))
            : undefined,
      })
      setStep('confirmation')
    } catch {
      // Error is handled by mutation state
    }
  }

  const handleBookAnother = () => {
    setStep('date')
    setSelectedDate(null)
    setSelectedSlot(null)
    setSelectedDuration(null)
    setFormData({
      guestName: '',
      guestEmail: '',
      guestPhone: '',
      guestNotes: '',
      numberOfAttendees: 1,
      attendeeDetails: [],
    })
    setFormErrors({})
    createBooking.reset()
  }

  // Loading state - show while fetching or before first fetch completes
  if (isLoadingMeeting || !isMeetingFetched) {
    return (
      <PublicPageLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="sr-only">Loading booking page...</span>
        </div>
      </PublicPageLayout>
    )
  }

  // Error state - meeting not found or API error
  if (isMeetingError || !meetingData) {
    return (
      <PublicPageLayout>
        <div className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Booking Page Not Found</h1>
          <p className="text-muted-foreground">This booking link may be invalid or no longer active.</p>
          {meetingError && (
            <p className="mt-2 text-sm text-muted-foreground">
              {(meetingError as Error)?.message || 'An error occurred while loading the booking page.'}
            </p>
          )}
        </div>
      </PublicPageLayout>
    )
  }

  const { tenant, meetingType, host } = meetingData
  const LocationIcon = getLocationIcon(meetingType.locationType)

  // Determine the effective duration to display (custom or default)
  const effectiveDuration = selectedDuration || meetingType.duration

  // Check if we should show duration picker
  const showDurationPicker =
    meetingType.allowCustomDuration && meetingType.durationOptions && meetingType.durationOptions.length > 0

  // Confirmation step
  if (step === 'confirmation' && createBooking.isSuccess) {
    const booking = createBooking.data
    return (
      <PublicPageLayout tenantName={tenant.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
        <div className="py-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <Check className="h-8 w-8 text-green-600" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">Booking Confirmed!</h1>
          <p className="mb-8 text-muted-foreground">You'll receive a confirmation email at {booking.guestEmail}</p>

          <div className="mx-auto max-w-sm rounded-lg bg-muted/50 p-6 text-left">
            <h2 className="mb-4 font-medium">{meetingType.name}</h2>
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
              {host && (
                <div className="flex items-center gap-3">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span>With {host.name}</span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <LocationIcon className="h-4 w-4 text-muted-foreground" />
                <span>{getLocationLabel(meetingType.locationType, meetingType.locationDetails)}</span>
              </div>
              {formData.numberOfAttendees > 1 && (
                <div className="flex items-center gap-3">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span>{formData.numberOfAttendees} attendees</span>
                </div>
              )}
            </div>
            {/* Price info for paid appointments */}
            {showPricing && pricePreview && pricePreview.calculatedPrice > 0 && (
              <div className="mt-4 pt-4 border-t space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Price</span>
                  <span className="font-medium">
                    {new Intl.NumberFormat('en-ZA', {
                      style: 'currency',
                      currency: pricePreview.currency || 'ZAR',
                    }).format(pricePreview.calculatedPrice)}
                  </span>
                </div>
                {pricePreview.depositAmount && pricePreview.depositAmount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Deposit Required</span>
                    <span className="font-medium text-primary">
                      {new Intl.NumberFormat('en-ZA', {
                        style: 'currency',
                        currency: pricePreview.currency || 'ZAR',
                      }).format(pricePreview.depositAmount)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <p className="mt-8 text-sm text-muted-foreground">
            Need to make changes?{' '}
            <button onClick={handleBookAnother} className="text-primary hover:underline">
              Book another time
            </button>
          </p>
        </div>
      </PublicPageLayout>
    )
  }

  return (
    <PublicPageLayout tenantName={tenant.name} brandColor={host?.brandColor} backgroundTheme={host?.backgroundTheme}>
      {/* Back to all services link */}
      <Link
        to={`/book/${tenantSlug}`}
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to all services
      </Link>

      {/* Meeting Info Header */}
      <div className="mb-8">
        <p className="mb-1 text-sm text-muted-foreground">{tenant.name}</p>
        <h1 className="mb-2 text-2xl font-semibold">{meetingType.name}</h1>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            <span>{effectiveDuration} min</span>
          </div>
          {host && (
            <div className="flex items-center gap-1.5">
              <User className="h-4 w-4" />
              <span>{host.name}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <LocationIcon className="h-4 w-4" />
            <span>{getLocationLabel(meetingType.locationType, meetingType.locationDetails)}</span>
          </div>
        </div>
        {meetingType.description && <p className="mt-4 text-muted-foreground">{meetingType.description}</p>}
      </div>

      {/* Duration Picker (shown before date selection when custom durations are allowed) */}
      {showDurationPicker && step === 'date' && (
        <div className="mb-6 rounded-lg border bg-muted/30 p-4">
          <Label className="mb-3 block text-sm font-medium">Select Duration</Label>
          <div className="flex flex-wrap gap-2">
            {meetingType.durationOptions!.map((option) => (
              <button
                key={option.duration}
                type="button"
                onClick={() => setSelectedDuration(option.duration)}
                className={cn(
                  'rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
                  'hover:border-primary hover:bg-primary/5',
                  (selectedDuration === option.duration ||
                    (!selectedDuration && option.duration === meetingType.duration)) &&
                    'border-primary bg-primary/10 text-primary'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step Indicator */}
      <div className="mb-6 flex items-center gap-2 text-sm">
        <StepIndicator label="Select Date" active={step === 'date'} completed={step !== 'date'} />
        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
        <StepIndicator
          label="Select Time"
          active={step === 'time'}
          completed={step === 'details' || step === 'confirmation'}
        />
        <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
        <StepIndicator label="Your Details" active={step === 'details'} completed={step === 'confirmation'} />
      </div>

      {/* Step: Select Date */}
      {step === 'date' && (
        <div>
          <h2 className="mb-4 font-medium">Select a Date</h2>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-7">
            {dateOptions.map((date) => {
              const isToday = formatDateISO(date) === formatDateISO(new Date())
              return (
                <button
                  key={date.toISOString()}
                  onClick={() => handleDateSelect(date)}
                  className={cn(
                    'rounded-lg border p-3 text-center transition-colors',
                    'hover:border-primary hover:bg-primary/5',
                    isToday && 'border-primary/50'
                  )}
                >
                  <div className="text-xs text-muted-foreground">
                    {date.toLocaleDateString('en-ZA', { weekday: 'short' })}
                  </div>
                  <div className="text-lg font-medium">{date.getDate()}</div>
                  <div className="text-xs text-muted-foreground">
                    {date.toLocaleDateString('en-ZA', { month: 'short' })}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Step: Select Time */}
      {step === 'time' && selectedDate && (
        <div>
          <button
            onClick={handleBack}
            className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to dates
          </button>

          <h2 className="mb-2 font-medium">{formatDate(new Date(selectedDate))}</h2>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Timezone: {timezone}</span>
            {showDurationPicker && (
              <>
                <span className="text-muted-foreground/40">•</span>
                <span>Duration: {effectiveDuration} min</span>
              </>
            )}
          </div>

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
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slotsData.slots.map((slot) => (
                <button
                  key={slot.startTime}
                  onClick={() => handleSlotSelect(slot)}
                  className={cn(
                    'rounded-lg border p-3 text-center font-medium transition-colors',
                    'hover:border-primary hover:bg-primary/5'
                  )}
                >
                  {formatTime(slot.startTime)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step: Guest Details Form */}
      {step === 'details' && selectedSlot && (
        <div>
          <button
            onClick={handleBack}
            className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to times
          </button>

          {/* Selected slot summary */}
          <div className="mb-6 rounded-lg bg-muted/50 p-4">
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>{formatDate(new Date(selectedSlot.startTime))}</span>
            </div>
            <div className="mt-2 flex items-center gap-3 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>
                {formatTime(selectedSlot.startTime)} - {formatTime(selectedSlot.endTime)} ({effectiveDuration} min)
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="guestName">Your Name *</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="guestName"
                  type="text"
                  value={formData.guestName}
                  onChange={(e) => setFormData((prev) => ({ ...prev, guestName: e.target.value }))}
                  className={cn('pl-10', formErrors.guestName && 'border-destructive')}
                  placeholder="John Doe"
                />
              </div>
              {formErrors.guestName && <p className="text-sm text-destructive">{formErrors.guestName}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestEmail">Email Address *</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="guestEmail"
                  type="email"
                  value={formData.guestEmail}
                  onChange={(e) => setFormData((prev) => ({ ...prev, guestEmail: e.target.value }))}
                  className={cn('pl-10', formErrors.guestEmail && 'border-destructive')}
                  placeholder="john@example.com"
                />
              </div>
              {formErrors.guestEmail && <p className="text-sm text-destructive">{formErrors.guestEmail}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestPhone">Phone Number (optional)</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="guestPhone"
                  type="tel"
                  value={formData.guestPhone}
                  onChange={(e) => setFormData((prev) => ({ ...prev, guestPhone: e.target.value }))}
                  className="pl-10"
                  placeholder="+27 12 345 6789"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestNotes">Additional Notes (optional)</Label>
              <div className="relative">
                <FileText className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Textarea
                  id="guestNotes"
                  value={formData.guestNotes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, guestNotes: e.target.value }))}
                  className="min-h-[100px] pl-10"
                  placeholder="Anything you'd like to discuss..."
                />
              </div>
            </div>

            {/* Attendee count selector - only show when multiple attendees are allowed */}
            {meetingType.maxAttendees > 1 && (
              <AttendeeCountSelector
                value={formData.numberOfAttendees}
                min={meetingType.minAttendees}
                max={meetingType.maxAttendees}
                onChange={handleAttendeeCountChange}
              />
            )}

            {/* Additional attendee details - show when more than 1 attendee */}
            {formData.numberOfAttendees > 1 && (
              <AttendeeDetailsForm
                attendees={formData.attendeeDetails}
                errors={formErrors.attendeeDetails}
                onChange={handleAttendeeDetailChange}
              />
            )}

            {/* Price summary - show for paid appointments with linked products */}
            {showPricing && (
              <PriceSummary
                price={pricePreview?.calculatedPrice ?? 0}
                deposit={pricePreview?.depositAmount ?? null}
                currency={pricePreview?.currency ?? 'ZAR'}
                productName={pricePreview?.productName ?? null}
                isLoading={isLoadingPrice}
                attendeeCount={formData.numberOfAttendees}
              />
            )}

            {createBooking.isError && (
              <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                {(createBooking.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                  'Failed to create booking. Please try again.'}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={createBooking.isPending}>
              {createBooking.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Booking...
                </>
              ) : (
                'Confirm Booking'
              )}
            </Button>
          </form>
        </div>
      )}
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
        {/* Brand color accent stripe at top */}
        {brandColor && <div className="h-1.5 rounded-t-xl -mb-1 bg-primary" />}
        <div
          className={cn('rounded-xl border p-6 shadow-sm sm:p-8', brandColor && 'rounded-t-none')}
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

interface StepIndicatorProps {
  label: string
  active: boolean
  completed: boolean
}

function StepIndicator({ label, active, completed }: StepIndicatorProps) {
  return (
    <span
      className={cn(
        'transition-colors',
        active && 'font-medium text-primary',
        completed && 'text-muted-foreground',
        !active && !completed && 'text-muted-foreground/50'
      )}
    >
      {label}
    </span>
  )
}

// =============================================================================
// Attendee Components
// =============================================================================

interface AttendeeCountSelectorProps {
  value: number
  min: number
  max: number
  onChange: (count: number) => void
}

function AttendeeCountSelector({ value, min, max, onChange }: AttendeeCountSelectorProps) {
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <Users className="h-4 w-4 text-muted-foreground" />
        Number of Attendees
      </Label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-lg border transition-colors',
            'hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed'
          )}
          aria-label="Decrease attendees"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[3rem] text-center text-lg font-semibold">{value}</span>
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-lg border transition-colors',
            'hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed'
          )}
          aria-label="Increase attendees"
        >
          <Plus className="h-4 w-4" />
        </button>
        <span className="text-sm text-muted-foreground">(max {max})</span>
      </div>
    </div>
  )
}

interface AttendeeDetailsFormProps {
  attendees: AttendeeDetail[]
  errors?: { [index: number]: { name?: string; email?: string } }
  onChange: (index: number, field: 'name' | 'email' | 'phone', value: string) => void
}

function AttendeeDetailsForm({ attendees, errors, onChange }: AttendeeDetailsFormProps) {
  if (attendees.length === 0) return null

  return (
    <div className="space-y-4">
      <Label className="block text-sm font-medium">Additional Attendee Details</Label>
      <p className="text-sm text-muted-foreground -mt-2">Please provide details for each additional attendee</p>
      {attendees.map((attendee, index) => (
        <div key={index} className="rounded-lg border bg-muted/30 p-4 space-y-3">
          <p className="text-sm font-medium text-muted-foreground">Attendee {index + 2}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`attendee-${index}-name`} className="text-sm">
                Name *
              </Label>
              <Input
                id={`attendee-${index}-name`}
                type="text"
                value={attendee.name}
                onChange={(e) => onChange(index, 'name', e.target.value)}
                placeholder="John Doe"
                className={cn(errors?.[index]?.name && 'border-destructive')}
              />
              {errors?.[index]?.name && <p className="text-xs text-destructive">{errors[index].name}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor={`attendee-${index}-email`} className="text-sm">
                Email *
              </Label>
              <Input
                id={`attendee-${index}-email`}
                type="email"
                value={attendee.email}
                onChange={(e) => onChange(index, 'email', e.target.value)}
                placeholder="john@example.com"
                className={cn(errors?.[index]?.email && 'border-destructive')}
              />
              {errors?.[index]?.email && <p className="text-xs text-destructive">{errors[index].email}</p>}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

interface PriceSummaryProps {
  price: number
  deposit: number | null
  currency: string
  productName: string | null
  isLoading: boolean
  attendeeCount: number
}

function PriceSummary({ price, deposit, currency, productName, isLoading, attendeeCount }: PriceSummaryProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: currency || 'ZAR',
    }).format(amount)
  }

  if (isLoading) {
    return (
      <div className="rounded-lg border bg-muted/30 p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Calculating price...
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <DollarSign className="h-4 w-4 text-muted-foreground" />
        Price Summary
      </div>
      {productName && <p className="text-sm text-muted-foreground">{productName}</p>}
      <div className="space-y-1">
        {attendeeCount > 1 && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Attendees</span>
            <span>{attendeeCount}</span>
          </div>
        )}
        <div className="flex justify-between text-sm font-medium">
          <span>Total</span>
          <span className="text-lg">{formatCurrency(price)}</span>
        </div>
        {deposit && deposit > 0 && (
          <div className="flex justify-between text-sm pt-2 border-t mt-2">
            <span className="text-muted-foreground">Deposit Required</span>
            <span className="font-medium text-primary">{formatCurrency(deposit)}</span>
          </div>
        )}
      </div>
    </div>
  )
}
