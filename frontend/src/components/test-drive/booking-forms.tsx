/**
 * Test Drive Booking Form Components
 *
 * Extracted form sections from PublicTestDriveBookingPage for better
 * maintainability and potential reuse.
 *
 * @module components/test-drive/booking-forms
 */

import { IdCard, ShieldCheck, HelpCircle, User } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { DatePicker } from '@/components/ui/date-picker'
import { cn } from '@/utils/cn'
import {
  SA_LICENSE_CODES,
  PURCHASE_TIMELINE_OPTIONS,
  FINANCING_PREFERENCE_OPTIONS,
  VEHICLE_CONDITION_OPTIONS,
  MARKETING_SOURCE_OPTIONS,
  type MarketingSource,
} from '@/hooks/api/usePublicTestDriveBooking'

// =============================================================================
// Types
// =============================================================================

export interface FormFieldProps<T = string> {
  value: T
  onChange: (value: T) => void
  error?: string
  disabled?: boolean
}

export interface TestDriveSettings {
  licenseCapture?: {
    requireLicenseNumber?: boolean
    requireLicenseCode?: boolean
    requireExpiryDate?: boolean
    blockExpiredLicense?: boolean
  }
  indemnity?: {
    requireAcceptance?: boolean
    termsVersion?: string
    termsUrl?: string
  }
  preDriveSurvey?: {
    showPurchaseTimeline?: boolean
    showFinancingPreference?: boolean
    showTradeInQuestion?: boolean
    showMarketingAttribution?: boolean
  }
}

// =============================================================================
// Helper Functions
// =============================================================================

function isLicenseExpired(expiryDateStr: string): boolean {
  if (!expiryDateStr) return false
  const expiryDate = new Date(expiryDateStr)
  return expiryDate < new Date()
}

// =============================================================================
// Contact Information Section
// =============================================================================

export interface ContactInfoFormProps {
  name: string
  email: string
  phone: string
  onNameChange: (value: string) => void
  onEmailChange: (value: string) => void
  onPhoneChange: (value: string) => void
  nameError?: string
  emailError?: string
}

export function ContactInfoForm({
  name,
  email,
  phone,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  nameError,
  emailError,
}: ContactInfoFormProps) {
  return (
    <div className="space-y-4">
      <h3 className="flex items-center gap-2 font-medium">
        <User className="h-4 w-4" />
        Contact Information
      </h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="guestName">Your Name *</Label>
          <Input
            id="guestName"
            type="text"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            className={cn(nameError && 'border-destructive')}
            placeholder="John Doe"
          />
          {nameError && <p className="text-sm text-destructive">{nameError}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="guestEmail">Email Address *</Label>
          <Input
            id="guestEmail"
            type="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            className={cn(emailError && 'border-destructive')}
            placeholder="john@example.com"
          />
          {emailError && <p className="text-sm text-destructive">{emailError}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="guestPhone">Phone Number (optional)</Label>
        <Input
          id="guestPhone"
          type="tel"
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="+27 12 345 6789"
        />
      </div>
    </div>
  )
}

// =============================================================================
// Driver's License Section (South Africa Specific)
// =============================================================================

export interface DriversLicenseFormProps {
  licenseNumber: string
  licenseCode: string
  licenseExpiry: string
  isLearnerLicense: boolean
  onLicenseNumberChange: (value: string) => void
  onLicenseCodeChange: (value: string) => void
  onLicenseExpiryChange: (value: string) => void
  onIsLearnerLicenseChange: (value: boolean) => void
  licenseNumberError?: string
  licenseCodeError?: string
  licenseExpiryError?: string
  /** Note to display when learner license is checked */
  learnerLicenseNote?: string
}

export function DriversLicenseForm({
  licenseNumber,
  licenseCode,
  licenseExpiry,
  isLearnerLicense,
  onLicenseNumberChange,
  onLicenseCodeChange,
  onLicenseExpiryChange,
  onIsLearnerLicenseChange,
  licenseNumberError,
  licenseCodeError,
  licenseExpiryError,
  learnerLicenseNote = 'A licensed driver will accompany you during the test drive.',
}: DriversLicenseFormProps) {
  const showExpiryWarning = licenseExpiry && isLicenseExpired(licenseExpiry) && !licenseExpiryError

  return (
    <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
      <h3 className="flex items-center gap-2 font-medium">
        <IdCard className="h-4 w-4" />
        Driver's License
        <span className="text-xs text-muted-foreground">(Required by law)</span>
      </h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="licenseNumber">License Number *</Label>
          <Input
            id="licenseNumber"
            type="text"
            value={licenseNumber}
            onChange={(e) => onLicenseNumberChange(e.target.value)}
            className={cn(licenseNumberError && 'border-destructive')}
            placeholder="License number"
          />
          {licenseNumberError && <p className="text-sm text-destructive">{licenseNumberError}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="licenseCode">License Code *</Label>
          <select
            id="licenseCode"
            value={licenseCode}
            onChange={(e) => onLicenseCodeChange(e.target.value)}
            className={cn(
              'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              licenseCodeError && 'border-destructive'
            )}
          >
            <option value="">Select code...</option>
            {SA_LICENSE_CODES.map((code) => (
              <option key={code.value} value={code.value}>
                {code.label}
              </option>
            ))}
          </select>
          {licenseCodeError && <p className="text-sm text-destructive">{licenseCodeError}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="licenseExpiry">Expiry Date *</Label>
        <DatePicker
          id="licenseExpiry"
          value={licenseExpiry}
          onChange={(date) => onLicenseExpiryChange(date || '')}
          className={cn(licenseExpiryError && 'border-destructive')}
          placeholder="Select expiry date"
          minDate={new Date()}
        />
        {licenseExpiryError && <p className="text-sm text-destructive">{licenseExpiryError}</p>}
        {showExpiryWarning && <p className="text-sm text-amber-600">Warning: Your license appears to be expired.</p>}
      </div>

      <div className="flex items-center space-x-2">
        <Checkbox
          id="isLearnerLicense"
          checked={isLearnerLicense}
          onCheckedChange={(checked) => onIsLearnerLicenseChange(!!checked)}
        />
        <Label htmlFor="isLearnerLicense" className="text-sm font-normal">
          This is a learner's license
        </Label>
      </div>
      {isLearnerLicense && <p className="text-xs text-muted-foreground">{learnerLicenseNote}</p>}
    </div>
  )
}

// =============================================================================
// Indemnity Section
// =============================================================================

export interface IndemnityFormProps {
  accepted: boolean
  onAcceptedChange: (value: boolean) => void
  error?: string
  termsVersion?: string
  termsUrl?: string
}

export function IndemnityForm({ accepted, onAcceptedChange, error, termsUrl }: IndemnityFormProps) {
  return (
    <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
      <h3 className="flex items-center gap-2 font-medium">
        <ShieldCheck className="h-4 w-4" />
        Indemnity Agreement
      </h3>

      <div className="space-y-3">
        <div className="flex items-start space-x-3">
          <Checkbox
            id="indemnityAccepted"
            checked={accepted}
            onCheckedChange={(checked) => onAcceptedChange(!!checked)}
            className={cn(error && 'border-destructive')}
          />
          <div className="space-y-1">
            <Label htmlFor="indemnityAccepted" className="text-sm font-normal leading-relaxed">
              I accept the{' '}
              {termsUrl ? (
                <a href={termsUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  indemnity terms and conditions
                </a>
              ) : (
                <span className="text-primary">indemnity terms and conditions</span>
              )}{' '}
              and acknowledge that I am responsible for any damage to the vehicle during the test drive. *
            </Label>
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  )
}

// =============================================================================
// Trade-In Form
// =============================================================================

export interface TradeInFormProps {
  hasTradeIn: boolean
  year: string
  make: string
  model: string
  mileage: string
  condition: string
  onHasTradeInChange: (value: boolean) => void
  onYearChange: (value: string) => void
  onMakeChange: (value: string) => void
  onModelChange: (value: string) => void
  onMileageChange: (value: string) => void
  onConditionChange: (value: string) => void
  yearError?: string
  makeError?: string
  modelError?: string
}

export function TradeInForm({
  hasTradeIn,
  year,
  make,
  model,
  mileage,
  condition,
  onHasTradeInChange,
  onYearChange,
  onMakeChange,
  onModelChange,
  onMileageChange,
  onConditionChange,
  yearError,
  makeError,
  modelError,
}: TradeInFormProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center space-x-2">
        <Checkbox id="hasTradeIn" checked={hasTradeIn} onCheckedChange={(checked) => onHasTradeInChange(!!checked)} />
        <Label htmlFor="hasTradeIn" className="text-sm font-normal">
          I have a vehicle to trade in
        </Label>
      </div>

      {hasTradeIn && (
        <div className="ml-6 space-y-3 rounded-lg border bg-background p-4">
          <p className="text-sm text-muted-foreground">Tell us about your trade-in:</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="tradeInYear" className="text-xs">
                Year *
              </Label>
              <Input
                id="tradeInYear"
                type="number"
                value={year}
                onChange={(e) => onYearChange(e.target.value)}
                className={cn('h-9', yearError && 'border-destructive')}
                placeholder="2020"
                min="1900"
                max={new Date().getFullYear() + 1}
              />
              {yearError && <p className="text-xs text-destructive">{yearError}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="tradeInMake" className="text-xs">
                Make *
              </Label>
              <Input
                id="tradeInMake"
                type="text"
                value={make}
                onChange={(e) => onMakeChange(e.target.value)}
                className={cn('h-9', makeError && 'border-destructive')}
                placeholder="Toyota"
              />
              {makeError && <p className="text-xs text-destructive">{makeError}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="tradeInModel" className="text-xs">
                Model *
              </Label>
              <Input
                id="tradeInModel"
                type="text"
                value={model}
                onChange={(e) => onModelChange(e.target.value)}
                className={cn('h-9', modelError && 'border-destructive')}
                placeholder="Corolla"
              />
              {modelError && <p className="text-xs text-destructive">{modelError}</p>}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="tradeInMileage" className="text-xs">
                Mileage (km)
              </Label>
              <Input
                id="tradeInMileage"
                type="number"
                value={mileage}
                onChange={(e) => onMileageChange(e.target.value)}
                className="h-9"
                placeholder="85000"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tradeInCondition" className="text-xs">
                Condition
              </Label>
              <select
                id="tradeInCondition"
                value={condition}
                onChange={(e) => onConditionChange(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="">Select...</option>
                {VEHICLE_CONDITION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================================================
// Pre-Drive Survey Form
// =============================================================================

export interface PreDriveSurveyFormProps {
  settings: TestDriveSettings['preDriveSurvey']
  purchaseTimeline: string
  financingPreference: string
  marketingSource: MarketingSource | ''
  marketingSourceOther: string
  onPurchaseTimelineChange: (value: string) => void
  onFinancingPreferenceChange: (value: string) => void
  onMarketingSourceChange: (value: string) => void
  onMarketingSourceOtherChange: (value: string) => void
  /** Trade-in form to embed (passed as children or separate component) */
  tradeInForm?: React.ReactNode
}

export function PreDriveSurveyForm({
  settings,
  purchaseTimeline,
  financingPreference,
  marketingSource,
  marketingSourceOther,
  onPurchaseTimelineChange,
  onFinancingPreferenceChange,
  onMarketingSourceChange,
  onMarketingSourceOtherChange,
  tradeInForm,
}: PreDriveSurveyFormProps) {
  const hasAnyQuestion =
    settings?.showPurchaseTimeline ||
    settings?.showFinancingPreference ||
    settings?.showTradeInQuestion ||
    settings?.showMarketingAttribution

  if (!hasAnyQuestion) return null

  return (
    <div className="space-y-4">
      <h3 className="flex items-center gap-2 font-medium">
        <HelpCircle className="h-4 w-4" />A Few Quick Questions
        <span className="text-xs text-muted-foreground">(Optional)</span>
      </h3>

      {settings?.showPurchaseTimeline && (
        <div className="space-y-2">
          <Label htmlFor="purchaseTimeline">When are you looking to purchase?</Label>
          <select
            id="purchaseTimeline"
            value={purchaseTimeline}
            onChange={(e) => onPurchaseTimelineChange(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">Select...</option>
            {PURCHASE_TIMELINE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {settings?.showFinancingPreference && (
        <div className="space-y-2">
          <Label htmlFor="financingPreference">How do you plan to pay?</Label>
          <select
            id="financingPreference"
            value={financingPreference}
            onChange={(e) => onFinancingPreferenceChange(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">Select...</option>
            {FINANCING_PREFERENCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {settings?.showTradeInQuestion && tradeInForm}

      {settings?.showMarketingAttribution && (
        <div className="space-y-2">
          <Label htmlFor="marketingSource">How did you hear about us?</Label>
          <select
            id="marketingSource"
            value={marketingSource}
            onChange={(e) => onMarketingSourceChange(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">Select...</option>
            {MARKETING_SOURCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {marketingSource === 'OTHER' && (
            <Input
              id="marketingSourceOther"
              type="text"
              value={marketingSourceOther}
              onChange={(e) => onMarketingSourceOtherChange(e.target.value)}
              placeholder="Please specify..."
              className="mt-2"
            />
          )}
        </div>
      )}
    </div>
  )
}
