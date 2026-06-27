// Phase R.6 — tenant-aware entity labels.
//
// Mirrors the Phase 8.6 pipeline-aware Jobs/Deals pattern, but keyed off
// tenant slug instead of pipeline name. The underlying data model is still
// ContractorProfile; only the user-visible label changes.
//
// For the NSA tenant (slug = 'nsa-security') we say "Manpower"; every other
// tenant keeps "Contractor". Reads tenant slug from the auth store so the
// hook stays synchronous and doesn't introduce a loading state.

import { useAuthStore } from '@/store/auth'

const NSA_TENANT_SLUG = 'nsa-security'

export interface TenantLabels {
  /** Lowercase singular — used in mid-sentence copy ("Add manpower"). */
  contractorLabel: string
  /** Title-case singular — used in headings, buttons, page titles. */
  contractorLabelCap: string
  /** Plural — used in list page titles, counts, empty states. */
  contractorLabelPlural: string
  /** Lowercase singular for lead/inquiry copy. */
  leadLabel: string
  /** Title-case singular for lead/inquiry copy. */
  leadLabelCap: string
  /** Plural for lead/inquiry copy. */
  leadLabelPlural: string
  /** True when the active tenant is NSA. Exposed so callers can also adjust
   * adjacent copy (toasts, ARIA labels) without duplicating the slug check. */
  isManpowerTenant: boolean
}

const NSA_LABELS: TenantLabels = {
  contractorLabel: 'manpower',
  contractorLabelCap: 'Manpower',
  contractorLabelPlural: 'Manpower',
  leadLabel: 'inquiry',
  leadLabelCap: 'Inquiry',
  leadLabelPlural: 'Inquiries',
  isManpowerTenant: true,
}

const DEFAULT_LABELS: TenantLabels = {
  contractorLabel: 'contractor',
  contractorLabelCap: 'Contractor',
  contractorLabelPlural: 'Contractors',
  leadLabel: 'lead',
  leadLabelCap: 'Lead',
  leadLabelPlural: 'Leads',
  isManpowerTenant: false,
}

export function useTenantLabels(): TenantLabels {
  const slug = useAuthStore((state) => state.currentTenant?.slug)
  return slug === NSA_TENANT_SLUG ? NSA_LABELS : DEFAULT_LABELS
}
