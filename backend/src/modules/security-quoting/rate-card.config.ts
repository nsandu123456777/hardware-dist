// Hardcoded ZAR rate card for the NSA demo.
//
// Structured as a runtime-replaceable record so the post-demo plan (CSV
// upload → tenant.settings.security.rateCard) can swap this for a per-tenant
// versioned card without touching consumers. Right now there's exactly one
// version — `v1-demo`. See DEMO_TO_PRODUCTION_GAP.md item #1.
//
// Rules:
//   - hourlyRate is gross ZAR per personnel per hour, before multipliers.
//   - minimumShiftHours is the floor: a 4-hour booking still bills 12h if
//     minimumShiftHours=12. Captured in `notes`.
//   - sundayMultiplier and publicHolidayMultiplier apply to the hourly rate
//     when ANY day in the booking window falls on the corresponding day.
//   - vatRatePercent is applied per line item (line.taxRate). Quote service
//     computes the total VAT amount at quote-creation time — we surface a
//     preview number from rate-card.service for the API response only.

import type { ContractorRoleValue } from '../security-assignments/security-assignments.schema.js'

export interface RoleRate {
  hourlyRate: number // ZAR per personnel-hour, before multipliers
  minimumShiftHours: number // billing floor per personnel
  /** Human label used in line-item descriptions. */
  label: string
}

export interface RateCard {
  version: string
  currency: 'ZAR'
  vatRatePercent: number // 15 in SA
  sundayMultiplier: number
  publicHolidayMultiplier: number
  vehicleRatePerKm: number
  roles: Record<ContractorRoleValue, RoleRate>
}

export const RATE_CARD: RateCard = {
  version: 'v1-demo',
  currency: 'ZAR',
  vatRatePercent: 15,
  sundayMultiplier: 1.25,
  publicHolidayMultiplier: 1.5,
  vehicleRatePerKm: 8,
  roles: {
    armed_guard: { hourlyRate: 250, minimumShiftHours: 12, label: 'Armed guard' },
    unarmed_guard: { hourlyRate: 150, minimumShiftHours: 12, label: 'Unarmed guard' },
    close_protection: { hourlyRate: 650, minimumShiftHours: 8, label: 'Close protection officer' },
    tactical: { hourlyRate: 850, minimumShiftHours: 12, label: 'Tactical operator' },
    driver: { hourlyRate: 450, minimumShiftHours: 8, label: 'Driver (CPO-qualified)' },
    escort: { hourlyRate: 550, minimumShiftHours: 8, label: 'Escort vehicle operator' },
  },
}

/**
 * SA public holiday detection for the demo. Hardcoded list of 2026 dates.
 * Real production hardening: pull from a SA holiday calendar source (gap #1
 * extension).
 */
const PUBLIC_HOLIDAYS_2026 = new Set<string>([
  '2026-01-01', // New Year's Day
  '2026-03-21', // Human Rights Day
  '2026-04-03', // Good Friday
  '2026-04-06', // Family Day
  '2026-04-27', // Freedom Day
  '2026-05-01', // Workers' Day
  '2026-06-16', // Youth Day
  '2026-08-10', // National Women's Day (observed)
  '2026-09-24', // Heritage Day
  '2026-12-16', // Day of Reconciliation
  '2026-12-25', // Christmas Day
  '2026-12-26', // Day of Goodwill
])

export function isPublicHoliday(d: Date): boolean {
  const iso = d.toISOString().slice(0, 10)
  return PUBLIC_HOLIDAYS_2026.has(iso)
}

/** Sundays: JS getUTCDay() returns 0 for Sunday. */
export function isSunday(d: Date): boolean {
  return d.getUTCDay() === 0
}
