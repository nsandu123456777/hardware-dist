/**
 * Public Test Drive Booking Page Component
 *
 * Unified component for both public and rep-specific test drive booking flows.
 * Uses extracted sub-components for better maintainability.
 *
 * Modes:
 * - 'public': General booking link, auto-assigns rep via branch strategy
 * - 'rep': Rep-specific link, pre-assigns to the rep who sent it
 *
 * @module components/test-drive/PublicTestDriveBookingPage
 */

import { useState, useEffect } from 'react'
import { Loader2, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { PublicPageLayout } from '@/components/layout'
import { StepIndicator } from '@/components/booking'
import { DateSelectionGrid, TimeSlotGrid } from '@/components/booking'
import {
  formatTestDriveDate,
  formatTestDriveTime,
  formatDateISO,
  type TestDriveTimeSlot,
  type PreDriveSurveyInput,
  type TradeInDetails,
  type MarketingSource,
  type PublicTestDrivePageResponse,
  type PublicTestDriveSalesRep,
  type TestDriveBookingConfirmation,
  type CreatePublicTestDriveBookingInput,
} from '@/hooks/api/usePublicTestDriveBooking'
import type { UseMutationResult } from '@tanstack/react-query'
import { ContactInfoForm, DriversLicenseForm, IndemnityForm, TradeInForm, PreDriveSurveyForm } from './booking-forms'
import { SalesRepCard, VehicleInfoCard, BookingConfirmation, SelectedSlotSummary } from './booking-displays'

// =============================================================================
// Types
// =============================================================================

type BookingStep = 'date' | 'time' | 'details' | 'confirmation'

interface FormData {
  guestName: string
  guestEmail: string
  guestPhone: string
  guestNotes: string
  licenseNumber: string
  licenseCode: string
  licenseExpiry: string
  isLearnerLicense: boolean
  indemnityAccepted: boolean
  purchaseTimeline: string
  financingPreference: string
  hasTradeIn: boolean
  tradeInYear: string
  tradeInMake: string
  tradeInModel: string
  tradeInMileage: string
  tradeInCondition: string
  additionalNotes: string
  marketingSource: MarketingSource | ''
  marketingSourceOther: string
}

interface FormErrors {
  guestName?: string
  guestEmail?: string
  guestPhone?: string
  licenseNumber?: string
  licenseCode?: string
  licenseExpiry?: string
  indemnityAccepted?: string
  tradeInYear?: string
  tradeInMake?: string
  tradeInModel?: string
}

const INITIAL_FORM_DATA: FormData = {
  guestName: '',
  guestEmail: '',
  guestPhone: '',
  guestNotes: '',
  licenseNumber: '',
  licenseCode: '',
  licenseExpiry: '',
  isLearnerLicense: false,
  indemnityAccepted: false,
  purchaseTimeline: '',
  financingPreference: '',
  hasTradeIn: false,
  tradeInYear: '',
  tradeInMake: '',
  tradeInModel: '',
  tradeInMileage: '',
  tradeInCondition: '',
  additionalNotes: '',
  marketingSource: '',
  marketingSourceOther: '',
}

// =============================================================================
// Props
// =============================================================================

export interface PublicTestDriveBookingPageProps {
  mode: 'public' | 'rep'
  pageData: PublicTestDrivePageResponse | null
  salesRep?: PublicTestDriveSalesRep | null
  slotsData: TestDriveTimeSlot[] | undefined
  isLoadingPage: boolean
  isLoadingSlots: boolean
  isPageError: boolean
  isPageFetched: boolean
  pageError: Error | null
  createBooking: UseMutationResult<TestDriveBookingConfirmation, Error, CreatePublicTestDriveBookingInput, unknown>
  timezone: string
  selectedDate: string | null
  onDateSelect: (date: string) => void
}

// =============================================================================
// Helper Functions
// =============================================================================

function isLicenseExpired(expiryDateStr: string): boolean {
  if (!expiryDateStr) return false
  return new Date(expiryDateStr) < new Date()
}

// =============================================================================
// Main Component
// =============================================================================

export function PublicTestDriveBookingPage({
  mode,
  pageData,
  salesRep,
  slotsData,
  isLoadingPage,
  isLoadingSlots,
  isPageError,
  isPageFetched,
  pageError,
  createBooking,
  timezone,
  selectedDate,
  onDateSelect,
}: PublicTestDriveBookingPageProps) {
  const [step, setStep] = useState<BookingStep>('date')
  const [selectedSlot, setSelectedSlot] = useState<TestDriveTimeSlot | null>(null)
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM_DATA)
  const [formErrors, setFormErrors] = useState<FormErrors>({})

  const maxAdvanceDays = pageData?.settings?.maxAdvance ?? 30

  // Update page title when data loads
  useEffect(() => {
    if (pageData) {
      const { vehicle, branch } = pageData
      const repSuffix = mode === 'rep' && salesRep ? ` with ${salesRep.firstName}` : ''
      document.title = `${vehicle.year} ${vehicle.make} ${vehicle.model} Test Drive${repSuffix} | ${branch.name}`
    }
  }, [pageData, mode, salesRep])

  // Loading state
  if (isLoadingPage || !isPageFetched) {
    return (
      <PublicPageLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="sr-only">Loading booking page...</span>
        </div>
      </PublicPageLayout>
    )
  }

  // Error state
  if (isPageError || !pageData) {
    const errorTitle = mode === 'rep' ? 'Booking Link Expired' : 'Vehicle Not Available'
    const errorMessage =
      mode === 'rep'
        ? 'This booking link may have expired or the vehicle is no longer available.'
        : 'This vehicle may no longer be available for test drives.'

    return (
      <PublicPageLayout>
        <div className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="mb-2 text-2xl font-semibold">{errorTitle}</h1>
          <p className="text-muted-foreground">{errorMessage}</p>
          {pageError && (
            <p className="mt-2 text-sm text-muted-foreground">
              {pageError.message || 'An error occurred while loading the booking page.'}
            </p>
          )}
        </div>
      </PublicPageLayout>
    )
  }

  const { tenant, branch, vehicle, settings } = pageData
  const logoUrl = tenant.branding?.logo

  // Handlers
  function handleDateSelect(date: Date): void {
    onDateSelect(formatDateISO(date))
    setSelectedSlot(null)
    setStep('time')
  }

  function handleSlotSelect(slot: TestDriveTimeSlot): void {
    setSelectedSlot(slot)
    setStep('details')
  }

  function handleBack(): void {
    if (step === 'time') {
      setStep('date')
      onDateSelect('')
    } else if (step === 'details') {
      setStep('time')
      setSelectedSlot(null)
    }
  }

  function updateFormData(field: keyof FormData, value: string | boolean): void {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function validateForm(): boolean {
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

    if (settings?.licenseCapture?.requireLicenseNumber && !formData.licenseNumber.trim()) {
      errors.licenseNumber = 'License number is required'
    }

    if (settings?.licenseCapture?.requireLicenseCode && !formData.licenseCode) {
      errors.licenseCode = 'License code is required'
    }

    if (settings?.licenseCapture?.requireExpiryDate && !formData.licenseExpiry) {
      errors.licenseExpiry = 'License expiry date is required'
    } else if (formData.licenseExpiry && settings?.licenseCapture?.blockExpiredLicense) {
      if (isLicenseExpired(formData.licenseExpiry)) {
        errors.licenseExpiry = 'Your license has expired. Please renew before booking.'
      }
    }

    if (settings?.indemnity?.requireAcceptance && !formData.indemnityAccepted) {
      errors.indemnityAccepted = 'You must accept the indemnity terms to book a test drive'
    }

    if (formData.hasTradeIn) {
      if (!formData.tradeInYear) errors.tradeInYear = 'Year is required'
      if (!formData.tradeInMake.trim()) errors.tradeInMake = 'Make is required'
      if (!formData.tradeInModel.trim()) errors.tradeInModel = 'Model is required'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!validateForm() || !selectedSlot) return

    const surveyResponses: PreDriveSurveyInput = {}

    if (formData.purchaseTimeline) {
      surveyResponses.purchaseTimeline = formData.purchaseTimeline as PreDriveSurveyInput['purchaseTimeline']
    }
    if (formData.financingPreference) {
      surveyResponses.financingPreference = formData.financingPreference as PreDriveSurveyInput['financingPreference']
    }
    if (formData.hasTradeIn !== undefined) {
      surveyResponses.hasTradeIn = formData.hasTradeIn
      if (formData.hasTradeIn && formData.tradeInYear && formData.tradeInMake && formData.tradeInModel) {
        const tradeInDetails: TradeInDetails = {
          year: parseInt(formData.tradeInYear, 10),
          make: formData.tradeInMake.trim(),
          model: formData.tradeInModel.trim(),
        }
        if (formData.tradeInMileage) tradeInDetails.mileage = parseInt(formData.tradeInMileage, 10)
        if (formData.tradeInCondition)
          tradeInDetails.condition = formData.tradeInCondition as TradeInDetails['condition']
        surveyResponses.tradeInDetails = tradeInDetails
      }
    }
    if (formData.additionalNotes) surveyResponses.additionalNotes = formData.additionalNotes.trim()

    try {
      await createBooking.mutateAsync({
        startTime: selectedSlot.start,
        duration: settings.defaultDuration,
        timezone,
        guestName: formData.guestName.trim(),
        guestEmail: formData.guestEmail.trim().toLowerCase(),
        guestPhone: formData.guestPhone.trim() || undefined,
        guestNotes: formData.guestNotes.trim() || undefined,
        licenseNumber: formData.licenseNumber.trim(),
        licenseCode: formData.licenseCode,
        licenseExpiry: formData.licenseExpiry,
        isLearnerLicense: formData.isLearnerLicense,
        indemnityAccepted: true,
        indemnityVersion: settings.indemnity.termsVersion,
        marketingSource: formData.marketingSource || undefined,
        marketingSourceOther: formData.marketingSource === 'OTHER' ? formData.marketingSourceOther.trim() : undefined,
        surveyResponses: Object.keys(surveyResponses).length > 0 ? surveyResponses : undefined,
      })
      setStep('confirmation')
    } catch {
      // Error handled by mutation state
    }
  }

  function handleBookAnother(): void {
    setStep('date')
    onDateSelect('')
    setSelectedSlot(null)
    setFormData(INITIAL_FORM_DATA)
    setFormErrors({})
    createBooking.reset()
  }

  // Confirmation step
  if (step === 'confirmation' && createBooking.isSuccess) {
    const booking = createBooking.data as TestDriveBookingConfirmation
    document.title = `Booking Confirmed | ${vehicle.year} ${vehicle.make} ${vehicle.model} Test Drive`
    return (
      <PublicPageLayout logoUrl={logoUrl} tenantName={tenant.name}>
        <BookingConfirmation
          booking={booking}
          formatDate={formatTestDriveDate}
          formatTime={formatTestDriveTime}
          onBookAnother={handleBookAnother}
        />
      </PublicPageLayout>
    )
  }

  const learnerLicenseNote =
    mode === 'rep' && salesRep
      ? `Note: ${salesRep.firstName} will accompany you during the test drive as a licensed driver.`
      : 'Note: A licensed driver (our sales representative) will accompany you during the test drive.'

  return (
    <PublicPageLayout logoUrl={logoUrl} tenantName={tenant.name} wide>
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left Column - Vehicle & Branch Info */}
        <div className="lg:sticky lg:top-8 lg:self-start">
          {mode === 'rep' && salesRep && <SalesRepCard salesRep={salesRep} />}
          <VehicleInfoCard vehicle={vehicle} branch={branch} durationMinutes={settings.defaultDuration} />
        </div>

        {/* Right Column - Booking Wizard */}
        <div>
          {/* Step Indicator */}
          <div className="mb-6 flex items-center gap-2 text-sm">
            <StepIndicator step={1} label="Date" active={step === 'date'} completed={step !== 'date'} />
            <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
            <StepIndicator
              step={2}
              label="Time"
              active={step === 'time'}
              completed={step === 'details' || step === 'confirmation'}
            />
            <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
            <StepIndicator step={3} label="Details" active={step === 'details'} completed={step === 'confirmation'} />
          </div>

          {/* Step: Select Date */}
          {step === 'date' && (
            <div className="rounded-xl border bg-background p-6">
              <h2 className="mb-4 text-lg font-medium">Select a Date</h2>
              {mode === 'rep' && salesRep && (
                <p className="mb-4 text-sm text-muted-foreground">Choose a day to meet with {salesRep.firstName}</p>
              )}
              <DateSelectionGrid maxDays={maxAdvanceDays} onSelectDate={handleDateSelect} />
            </div>
          )}

          {/* Step: Select Time */}
          {step === 'time' && selectedDate && (
            <div className="rounded-xl border bg-background p-6">
              <button
                onClick={handleBack}
                className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
                Back to dates
              </button>

              <h2 className="mb-2 text-lg font-medium">{formatTestDriveDate(new Date(selectedDate))}</h2>
              <p className="mb-4 text-sm text-muted-foreground">
                {mode === 'rep' && salesRep
                  ? `Showing ${salesRep.firstName}'s available times`
                  : `Timezone: ${timezone}`}
              </p>

              <TimeSlotGrid
                slots={slotsData}
                isLoading={isLoadingSlots}
                onSelectSlot={handleSlotSelect}
                formatTime={formatTestDriveTime}
                emptyMessage={
                  mode === 'rep' && salesRep
                    ? `${salesRep.firstName} has no available times on this date.`
                    : 'No available times on this date.'
                }
                emptyAction={{ label: 'Choose another date', onClick: handleBack }}
              />
            </div>
          )}

          {/* Step: Guest Details Form */}
          {step === 'details' && selectedSlot && (
            <div className="rounded-xl border bg-background p-6">
              <button
                onClick={handleBack}
                className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
                Back to times
              </button>

              <SelectedSlotSummary
                date={new Date(selectedSlot.start)}
                startTime={selectedSlot.start}
                endTime={selectedSlot.end}
                durationMinutes={settings.defaultDuration}
                formatDate={formatTestDriveDate}
                formatTime={formatTestDriveTime}
                salesRep={mode === 'rep' ? salesRep : undefined}
              />

              <form onSubmit={handleSubmit} className="space-y-6">
                <ContactInfoForm
                  name={formData.guestName}
                  email={formData.guestEmail}
                  phone={formData.guestPhone}
                  onNameChange={(v) => updateFormData('guestName', v)}
                  onEmailChange={(v) => updateFormData('guestEmail', v)}
                  onPhoneChange={(v) => updateFormData('guestPhone', v)}
                  nameError={formErrors.guestName}
                  emailError={formErrors.guestEmail}
                />

                <DriversLicenseForm
                  licenseNumber={formData.licenseNumber}
                  licenseCode={formData.licenseCode}
                  licenseExpiry={formData.licenseExpiry}
                  isLearnerLicense={formData.isLearnerLicense}
                  onLicenseNumberChange={(v) => updateFormData('licenseNumber', v)}
                  onLicenseCodeChange={(v) => updateFormData('licenseCode', v)}
                  onLicenseExpiryChange={(v) => updateFormData('licenseExpiry', v)}
                  onIsLearnerLicenseChange={(v) => updateFormData('isLearnerLicense', v)}
                  licenseNumberError={formErrors.licenseNumber}
                  licenseCodeError={formErrors.licenseCode}
                  licenseExpiryError={formErrors.licenseExpiry}
                  learnerLicenseNote={learnerLicenseNote}
                />

                <IndemnityForm
                  accepted={formData.indemnityAccepted}
                  onAcceptedChange={(v) => updateFormData('indemnityAccepted', v)}
                  error={formErrors.indemnityAccepted}
                  termsVersion={settings.indemnity.termsVersion}
                  termsUrl={settings.indemnity.termsUrl}
                />

                <PreDriveSurveyForm
                  settings={settings.preDriveSurvey}
                  purchaseTimeline={formData.purchaseTimeline}
                  financingPreference={formData.financingPreference}
                  marketingSource={formData.marketingSource}
                  marketingSourceOther={formData.marketingSourceOther}
                  onPurchaseTimelineChange={(v) => updateFormData('purchaseTimeline', v)}
                  onFinancingPreferenceChange={(v) => updateFormData('financingPreference', v)}
                  onMarketingSourceChange={(v) => updateFormData('marketingSource', v)}
                  onMarketingSourceOtherChange={(v) => updateFormData('marketingSourceOther', v)}
                  tradeInForm={
                    <TradeInForm
                      hasTradeIn={formData.hasTradeIn}
                      year={formData.tradeInYear}
                      make={formData.tradeInMake}
                      model={formData.tradeInModel}
                      mileage={formData.tradeInMileage}
                      condition={formData.tradeInCondition}
                      onHasTradeInChange={(v) => updateFormData('hasTradeIn', v)}
                      onYearChange={(v) => updateFormData('tradeInYear', v)}
                      onMakeChange={(v) => updateFormData('tradeInMake', v)}
                      onModelChange={(v) => updateFormData('tradeInModel', v)}
                      onMileageChange={(v) => updateFormData('tradeInMileage', v)}
                      onConditionChange={(v) => updateFormData('tradeInCondition', v)}
                      yearError={formErrors.tradeInYear}
                      makeError={formErrors.tradeInMake}
                      modelError={formErrors.tradeInModel}
                    />
                  }
                />

                {/* Additional Notes */}
                <div className="space-y-2">
                  <Label htmlFor="guestNotes">Additional Notes (optional)</Label>
                  <Textarea
                    id="guestNotes"
                    value={formData.guestNotes}
                    onChange={(e) => updateFormData('guestNotes', e.target.value)}
                    className="min-h-[80px]"
                    placeholder="Anything you'd like us to know..."
                  />
                </div>

                {/* Error Message */}
                {createBooking.isError && (
                  <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                    {(createBooking.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                      'Failed to create booking. Please try again.'}
                  </div>
                )}

                {/* Submit Button */}
                <Button type="submit" className="w-full" size="lg" disabled={createBooking.isPending}>
                  {createBooking.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Booking...
                    </>
                  ) : (
                    'Confirm Test Drive'
                  )}
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
    </PublicPageLayout>
  )
}
