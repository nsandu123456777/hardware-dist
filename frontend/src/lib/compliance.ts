import type { ComplianceStatus } from '@/types/analytics'

export const COMPLIANCE_STYLE: Record<ComplianceStatus, { label: string; text: string; bg: string; dot: string }> = {
  ok: { label: 'OK', text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30', dot: 'bg-emerald-500' },
  watch: { label: 'Watch', text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-900/30', dot: 'bg-amber-500' },
  action: { label: 'Action', text: 'text-red-700 dark:text-red-400', bg: 'bg-red-100 dark:bg-red-900/30', dot: 'bg-red-500' },
  expired: { label: 'Expired', text: 'text-red-50 dark:text-red-100', bg: 'bg-red-700 dark:bg-red-800', dot: 'bg-red-900' },
  none: { label: 'No data', text: 'text-muted-foreground', bg: 'bg-muted', dot: 'bg-muted-foreground/40' },
}

export function statusFromDays(days: number | null): ComplianceStatus {
  if (days === null) return 'none'
  if (days < 0) return 'expired'
  if (days < 30) return 'action'
  if (days < 90) return 'watch'
  return 'ok'
}

export function headerBadge(status: ComplianceStatus): { label: string; text: string; bg: string } {
  if (status === 'expired' || status === 'action')
    return { label: 'Action Required', text: 'text-red-700 dark:text-red-400', bg: 'bg-red-100 dark:bg-red-900/30' }
  if (status === 'watch') return { label: 'Watch', text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-900/30' }
  if (status === 'ok') return { label: 'OK', text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30' }
  return { label: 'No Data', text: 'text-muted-foreground', bg: 'bg-muted' }
}

export function worstStatus(statuses: ComplianceStatus[]): ComplianceStatus {
  const sev: Record<ComplianceStatus, number> = { expired: 4, action: 3, watch: 2, ok: 1, none: 0 }
  let worst: ComplianceStatus = 'none'
  for (const s of statuses) if (sev[s] > sev[worst]) worst = s
  return worst
}

export function formatExpiry(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function daysLabel(days: number | null): string {
  if (days === null) return '—'
  if (days < 0) return `${Math.abs(days)}d ago`
  return `${days}d`
}
