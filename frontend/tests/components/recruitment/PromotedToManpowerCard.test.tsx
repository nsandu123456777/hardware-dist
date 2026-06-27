// Phase R.6 — "Promoted to Manpower" surface on the candidate detail page.
// Label tracks tenant slug: NSA → "Manpower", others → "Contractor".

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '../../utils/render'
import { PromotedToManpowerCard } from '@/components/recruitment/PromotedToManpowerCard'

let currentSlug: string | null = null

vi.mock('@/store/auth', () => ({
  useAuthStore: <T,>(selector: (state: { currentTenant: { slug: string } | null }) => T) =>
    selector({ currentTenant: currentSlug ? { slug: currentSlug } : null }),
}))

describe('PromotedToManpowerCard', () => {
  beforeEach(() => {
    currentSlug = null
  })

  it('shows "Manpower" copy when the active tenant is NSA', () => {
    currentSlug = 'nsa-security'
    render(
      <PromotedToManpowerCard
        contractorProfileId="cp-99"
        promotedAt="2026-06-13T10:00:00.000Z"
      />
    )
    expect(screen.getByRole('heading', { name: /promoted to manpower/i })).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /view manpower record/i })
    expect(link).toHaveAttribute('href', '/security/contractors/cp-99')
  })

  it('falls back to "Contractor" copy for non-NSA tenants', () => {
    currentSlug = 'acme'
    render(
      <PromotedToManpowerCard
        contractorProfileId="cp-7"
        promotedAt="2026-06-13T10:00:00.000Z"
      />
    )
    expect(screen.getByRole('heading', { name: /promoted to contractor/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /view contractor record/i })).toHaveAttribute(
      'href',
      '/security/contractors/cp-7'
    )
  })

  it('renders the promotion date in a human-readable format', () => {
    currentSlug = 'nsa-security'
    render(
      <PromotedToManpowerCard
        contractorProfileId="cp-99"
        promotedAt="2026-06-13T10:00:00.000Z"
      />
    )
    expect(screen.getByText(/13 Jun 2026/)).toBeInTheDocument()
  })
})
