// Phase R.6 — tenant-aware label hook. NSA tenant gets "Manpower" copy;
// every other tenant keeps "Contractor".
//
// We mock the auth store rather than calling setState because the persist
// middleware needs localStorage, which isn't set up in this jsdom config.

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useTenantLabels } from '@/hooks/useTenantLabels'

let currentSlug: string | null = null

vi.mock('@/store/auth', () => ({
  useAuthStore: <T,>(selector: (state: { currentTenant: { slug: string } | null }) => T) =>
    selector({ currentTenant: currentSlug ? { slug: currentSlug } : null }),
}))

describe('useTenantLabels', () => {
  beforeEach(() => {
    currentSlug = null
  })

  it('returns Manpower labels for the NSA tenant', () => {
    currentSlug = 'nsa-security'
    const { result } = renderHook(() => useTenantLabels())
    expect(result.current).toEqual({
      contractorLabel: 'manpower',
      contractorLabelCap: 'Manpower',
      contractorLabelPlural: 'Manpower',
      isManpowerTenant: true,
    })
  })

  it('returns Contractor labels for any non-NSA tenant', () => {
    currentSlug = 'acme-corp'
    const { result } = renderHook(() => useTenantLabels())
    expect(result.current).toEqual({
      contractorLabel: 'contractor',
      contractorLabelCap: 'Contractor',
      contractorLabelPlural: 'Contractors',
      isManpowerTenant: false,
    })
  })

  it('falls back to Contractor labels when no tenant is set', () => {
    currentSlug = null
    const { result } = renderHook(() => useTenantLabels())
    expect(result.current.isManpowerTenant).toBe(false)
    expect(result.current.contractorLabelCap).toBe('Contractor')
  })
})
