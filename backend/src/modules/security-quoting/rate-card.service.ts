// Rate-card pricing service. Pure functions over RATE_CARD config — no
// database access, no side effects. Returns line items in the shape
// quoteService.create() accepts (see modules/quotes/quote.schema.ts:
// quoteLineItemSchema).

import type { ContractorRoleValue } from '../security-assignments/security-assignments.schema.js'
import { RATE_CARD, isPublicHoliday, isSunday, type RateCard } from './rate-card.config.js'

export interface PriceRequestInput {
  roleType: ContractorRoleValue
  personnelCount: number
  hours: number
  /** Optional window — used to detect Sunday + public holiday surcharges. */
  startDate?: Date | null
  endDate?: Date | null
  /** Optional add-on: charges per kilometre (R8/km in v1-demo). */
  vehicleKm?: number | null
}

// Mirror of the QuoteLineItemInput shape (modules/quotes/quote.schema.ts).
// We type it locally so this module doesn't import from quotes — keeps
// rate-card decoupled from any specific consumer.
export interface RateCardLineItem {
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  sortOrder: number
  itemType: 'service' | 'fee' | 'addon'
}

export interface PriceResult {
  lineItems: RateCardLineItem[]
  /** Sum of (qty × unitPrice) across line items, before VAT. */
  subtotal: number
  vatAmount: number
  total: number
  /** Human-readable adjustment trail surfaced to the operator. */
  notes: string[]
  /** Echo of the rate card version for diagnostics. */
  rateCardVersion: string
  currency: 'ZAR'
}

/**
 * Determine which adjustment (if any) applies to a booking window.
 * Public holiday takes precedence over Sunday.
 *
 * Returns a multiplier (1 = no adjustment) and the note string to log.
 */
function detectMultiplier(
  card: RateCard,
  startDate: Date | null | undefined,
  endDate: Date | null | undefined
): { multiplier: number; note: string | null } {
  if (!startDate) return { multiplier: 1, note: null }

  // Iterate each UTC day in the window. Cap at 14 days so a pathological
  // window doesn't burn cycles; in practice security bookings are short.
  const days: Date[] = []
  const end = endDate ?? startDate
  const cursor = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()))
  const stopAt = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()))
  while (cursor <= stopAt && days.length < 14) {
    days.push(new Date(cursor))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  if (days.some(isPublicHoliday)) {
    return {
      multiplier: card.publicHolidayMultiplier,
      note: `Public holiday rate applied: ${card.publicHolidayMultiplier}× base rate`,
    }
  }
  if (days.some(isSunday)) {
    return {
      multiplier: card.sundayMultiplier,
      note: `Sunday rate applied: ${card.sundayMultiplier}× base rate`,
    }
  }
  return { multiplier: 1, note: null }
}

/**
 * Round a money amount to 2 decimal places (banker's rounding not needed for
 * a demo). Used so line-item unit prices show cleanly on the PDF.
 */
function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Pure pricing function. Given a parsed quote request shape, return the
 * line items + totals + an adjustment-trail.
 *
 * Errors thrown:
 *   - personnelCount < 1
 *   - hours < 1
 *   - roleType not in RATE_CARD.roles (caller should validate first)
 */
export function priceForRequest(input: PriceRequestInput, card: RateCard = RATE_CARD): PriceResult {
  const role = card.roles[input.roleType]
  if (!role) {
    throw new Error(`Unknown role: ${input.roleType}`)
  }
  if (input.personnelCount < 1) throw new Error('personnelCount must be at least 1')
  if (input.hours < 1) throw new Error('hours must be at least 1')

  const notes: string[] = []

  // Apply minimum-shift floor
  const billedHours = Math.max(input.hours, role.minimumShiftHours)
  if (billedHours > input.hours) {
    notes.push(
      `Minimum shift applied: ${role.minimumShiftHours}h billed for ${input.hours}h requested (${role.label})`
    )
  }

  // Apply day-of-week / holiday surcharge
  const { multiplier, note: surchargeNote } = detectMultiplier(card, input.startDate, input.endDate)
  if (surchargeNote) notes.push(surchargeNote)

  const effectiveHourlyRate = round2(role.hourlyRate * multiplier)
  const unitPrice = round2(effectiveHourlyRate * billedHours)
  const personnelDesc =
    input.personnelCount === 1 ? `${role.label}` : `${role.label} × ${input.personnelCount}`
  const description = `${personnelDesc} — ${billedHours}h shift @ R${effectiveHourlyRate}/h`

  const lineItems: RateCardLineItem[] = [
    {
      description,
      quantity: input.personnelCount,
      unitPrice,
      discount: 0,
      taxRate: card.vatRatePercent,
      sortOrder: 0,
      itemType: 'service',
    },
  ]

  if (input.vehicleKm && input.vehicleKm > 0) {
    const vehicleUnitPrice = card.vehicleRatePerKm
    lineItems.push({
      description: `Vehicle deployment — ${input.vehicleKm} km @ R${vehicleUnitPrice}/km`,
      quantity: input.vehicleKm,
      unitPrice: vehicleUnitPrice,
      discount: 0,
      taxRate: card.vatRatePercent,
      sortOrder: 1,
      itemType: 'fee',
    })
  }

  // Preview totals — quoteService recomputes on insert; we surface these
  // for the API response so the frontend can render a price preview.
  let subtotal = 0
  let vatAmount = 0
  for (const li of lineItems) {
    const lineSubtotal = li.quantity * li.unitPrice
    subtotal += lineSubtotal
    vatAmount += lineSubtotal * (li.taxRate / 100)
  }

  return {
    lineItems,
    subtotal: round2(subtotal),
    vatAmount: round2(vatAmount),
    total: round2(subtotal + vatAmount),
    notes,
    rateCardVersion: card.version,
    currency: card.currency,
  }
}
