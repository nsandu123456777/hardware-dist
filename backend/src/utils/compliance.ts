// Shared compliance-status logic for R.13 analytics + detail surfaces.
//
// Status thresholds (days until expiry):
//   expired  : already past
//   action   : < 30 days  (red)
//   watch    : 30–90 days (amber)
//   ok       : > 90 days  (green)
//   none     : no expiry date on record (gray)

export type ComplianceStatus = 'ok' | 'watch' | 'action' | 'expired' | 'none'

export interface ExpiryStatus {
  status: ComplianceStatus
  daysRemaining: number | null
  expiryAt: string | null
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

export function daysUntil(expiry: Date | string | null | undefined, now: Date = new Date()): number | null {
  if (!expiry) return null
  const d = typeof expiry === 'string' ? new Date(expiry) : expiry
  if (Number.isNaN(d.getTime())) return null
  return Math.ceil((d.getTime() - now.getTime()) / MS_PER_DAY)
}

export function statusFromDays(days: number | null): ComplianceStatus {
  if (days === null) return 'none'
  if (days < 0) return 'expired'
  if (days < 30) return 'action'
  if (days < 90) return 'watch'
  return 'ok'
}

export function expiryStatus(expiry: Date | string | null | undefined, now: Date = new Date()): ExpiryStatus {
  const daysRemaining = daysUntil(expiry, now)
  const expiryAt = expiry ? (typeof expiry === 'string' ? expiry : expiry.toISOString()) : null
  return { status: statusFromDays(daysRemaining), daysRemaining, expiryAt }
}

const SEVERITY: Record<ComplianceStatus, number> = { expired: 4, action: 3, watch: 2, ok: 1, none: 0 }

// Worst status across many — ignores "none" unless everything is none.
export function worstStatus(statuses: ComplianceStatus[]): ComplianceStatus {
  let worst: ComplianceStatus = 'none'
  for (const s of statuses) {
    if (SEVERITY[s] > SEVERITY[worst]) worst = s
  }
  return worst
}

// Header badge label derived from worst status.
export function complianceBadge(status: ComplianceStatus): 'OK' | 'Watch' | 'Action Required' | 'No Data' {
  if (status === 'expired' || status === 'action') return 'Action Required'
  if (status === 'watch') return 'Watch'
  if (status === 'ok') return 'OK'
  return 'No Data'
}

// "Compliant" for the 30-day compliance score = no expiry within the next 30
// days and nothing already expired (i.e. status is ok, watch, or none).
export function isCompliant30(status: ComplianceStatus): boolean {
  return status === 'ok' || status === 'watch' || status === 'none'
}
