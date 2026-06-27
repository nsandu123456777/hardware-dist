/**
 * Promotion Validation Rules
 * Business logic validation for promotional offers
 */

import type { OfferDetails, TargetingCriteria } from './promotion.schema.js'

export interface ValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
}

/**
 * Validate offer details for business logic correctness
 */
export function validateOfferDetails(offerDetails: OfferDetails): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  // Validate percentage discounts
  if (offerDetails.type === 'percentage_discount') {
    if (offerDetails.value <= 0 || offerDetails.value > 100) {
      errors.push('Percentage discount must be between 0 and 100')
    }
    if (offerDetails.value > 50) {
      warnings.push('Discount over 50% may require additional approval')
    }
  }

  // Validate fixed discounts
  if (
    offerDetails.type === 'fixed_discount' ||
    offerDetails.type === 'trade_in_bonus' ||
    offerDetails.type === 'cash_back'
  ) {
    if (offerDetails.value <= 0) {
      errors.push('Discount amount must be positive')
    }
    if (offerDetails.value > 100000) {
      warnings.push('Large discount amount (>R100,000) may require executive approval')
    }
  }

  // Validate finance specials
  if (offerDetails.type === 'finance_special') {
    if (offerDetails.value < 0 || offerDetails.value > 30) {
      errors.push('Finance interest rate must be between 0% and 30%')
    }
  }

  // Validate minimum purchase vs maximum discount
  if (offerDetails.minimumPurchase && offerDetails.maximumDiscount) {
    if (offerDetails.type === 'percentage_discount') {
      const maxPossible = (offerDetails.minimumPurchase * offerDetails.value) / 100
      if (maxPossible > offerDetails.maximumDiscount) {
        warnings.push(
          `Maximum discount (R${offerDetails.maximumDiscount}) is lower than potential discount on minimum purchase (R${maxPossible.toFixed(2)})`
        )
      }
    }
  }

  // Validate terms and restrictions are provided
  if (!offerDetails.terms || offerDetails.terms.trim().length === 0) {
    warnings.push('No terms and conditions specified')
  }

  if (!offerDetails.description || offerDetails.description.trim().length === 0) {
    errors.push('Offer description is required')
  }

  // Validate combinability rules
  if (offerDetails.combinableWith && offerDetails.excludesWith) {
    const overlap = offerDetails.combinableWith.filter((id) => offerDetails.excludesWith?.includes(id))
    if (overlap.length > 0) {
      errors.push(`Offers cannot be both combinable and exclusive: ${overlap.join(', ')}`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Validate date range for promotion
 */
export function validateDateRange(validFrom: Date, validUntil: Date): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const now = new Date()

  // Check valid until is after valid from
  if (validUntil <= validFrom) {
    errors.push('End date must be after start date')
  }

  // Check if dates are in the past
  if (validFrom < now) {
    warnings.push('Start date is in the past')
  }

  // Check if promotion duration is too short
  const durationDays = (validUntil.getTime() - validFrom.getTime()) / (1000 * 60 * 60 * 24)
  if (durationDays < 1) {
    warnings.push('Promotion duration is less than 1 day')
  }

  // Check if promotion is too long
  if (durationDays > 365) {
    warnings.push('Promotion duration exceeds 1 year')
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Validate targeting criteria
 */
export function validateTargeting(targeting?: TargetingCriteria): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!targeting) {
    warnings.push('No targeting criteria specified - offer will apply to all customers')
    return { valid: true, errors, warnings }
  }

  // Validate price range
  if (targeting.priceRange) {
    const { min, max } = targeting.priceRange
    if (min !== undefined && max !== undefined && min > max) {
      errors.push('Price range minimum cannot be greater than maximum')
    }
    if (min !== undefined && min < 0) {
      errors.push('Price range minimum cannot be negative')
    }
  }

  // Validate age range
  if (targeting.demographics?.ageRange) {
    const { min, max } = targeting.demographics.ageRange
    if (min !== undefined && max !== undefined && min > max) {
      errors.push('Age range minimum cannot be greater than maximum')
    }
    if (min !== undefined && (min < 18 || min > 120)) {
      errors.push('Age minimum must be between 18 and 120')
    }
    if (max !== undefined && (max < 18 || max > 120)) {
      errors.push('Age maximum must be between 18 and 120')
    }
  }

  // Check if targeting is too narrow
  let criteriaCount = 0
  if (targeting.vehicleTypes && targeting.vehicleTypes.length > 0) criteriaCount++
  if (targeting.priceRange && (targeting.priceRange.min || targeting.priceRange.max)) criteriaCount++
  if (targeting.customerSegments && targeting.customerSegments.length > 0) criteriaCount++
  if (targeting.demographics?.ageRange) criteriaCount++
  if (targeting.demographics?.locations && targeting.demographics.locations.length > 0) criteriaCount++

  if (criteriaCount === 0) {
    warnings.push('No effective targeting criteria - offer will apply broadly')
  } else if (criteriaCount >= 4) {
    warnings.push('Multiple targeting criteria may result in very small audience')
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Validate entire promotion
 */
export function validatePromotion(
  offerDetails: OfferDetails,
  validFrom: Date,
  validUntil: Date,
  targeting?: TargetingCriteria,
  maxRedemptions?: number
): ValidationResult {
  const offerResult = validateOfferDetails(offerDetails)
  const dateResult = validateDateRange(validFrom, validUntil)
  const targetingResult = validateTargeting(targeting)

  const errors = [...offerResult.errors, ...dateResult.errors, ...targetingResult.errors]
  const warnings = [...offerResult.warnings, ...dateResult.warnings, ...targetingResult.warnings]

  // Validate max redemptions
  if (maxRedemptions !== undefined && maxRedemptions <= 0) {
    errors.push('Maximum redemptions must be positive')
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Check if promotion requires approval based on business rules
 */
export function requiresApproval(
  offerDetails: OfferDetails,
  maxRedemptions?: number
): {
  required: boolean
  reasons: string[]
} {
  const reasons: string[] = []

  // High value discounts require approval
  if (offerDetails.type === 'percentage_discount' && offerDetails.value > 25) {
    reasons.push('Discount exceeds 25%')
  }

  if ((offerDetails.type === 'fixed_discount' || offerDetails.type === 'cash_back') && offerDetails.value > 50000) {
    reasons.push('Discount amount exceeds R50,000')
  }

  if (offerDetails.type === 'trade_in_bonus' && offerDetails.value > 30000) {
    reasons.push('Trade-in bonus exceeds R30,000')
  }

  // Unlimited redemptions require approval
  if (!maxRedemptions) {
    reasons.push('Unlimited redemptions')
  }

  // Large redemption limits require approval
  if (maxRedemptions && maxRedemptions > 1000) {
    reasons.push('High redemption limit (>1000)')
  }

  // Finance specials with very low rates require approval
  if (offerDetails.type === 'finance_special' && offerDetails.value < 5) {
    reasons.push('Finance rate below 5%')
  }

  return {
    required: reasons.length > 0,
    reasons,
  }
}
