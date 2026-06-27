// Phase R.6 — recruitment lineage block on the contractor detail page.

import { describe, it, expect } from 'vitest'
import { render, screen } from '../../utils/render'
import { RecruitmentHistorySection } from '@/components/security-contractors/RecruitmentHistorySection'
import type { ContractorRecruitmentSource } from '@/types/contractor'

function buildSource(overrides: Partial<ContractorRecruitmentSource> = {}): ContractorRecruitmentSource {
  return {
    candidateId: 'cand-42',
    candidateFullName: 'Lerato Promoted',
    promotedAt: '2026-06-13T10:00:00.000Z',
    assessmentGroup: {
      id: 'grp-14',
      groupNumber: 14,
      selectedDate: '2026-06-12T08:00:00.000Z',
      shootingRangeName: 'Brakpan Range',
    },
    ...overrides,
  }
}

describe('RecruitmentHistorySection', () => {
  it('renders the candidate name as a link to the recruitment record', () => {
    render(<RecruitmentHistorySection source={buildSource()} />)
    expect(screen.getByRole('heading', { name: /recruitment history/i })).toBeInTheDocument()
    const candidateLink = screen.getByRole('link', { name: /lerato promoted/i })
    expect(candidateLink).toHaveAttribute('href', '/recruitment/candidates/cand-42')
  })

  it('summarises the assessment group with number, range, and date', () => {
    render(<RecruitmentHistorySection source={buildSource()} />)
    // The assessment summary fuses three fields into one line; assert all
    // three pieces show up somewhere in the rendered text.
    expect(screen.getByText(/Group #14/)).toBeInTheDocument()
    expect(screen.getByText(/Brakpan Range/)).toBeInTheDocument()
    expect(screen.getByText(/12 Jun 2026/)).toBeInTheDocument()
  })

  it('skips the assessment row when no group is on the lineage', () => {
    render(<RecruitmentHistorySection source={buildSource({ assessmentGroup: null })} />)
    expect(screen.queryByText(/Group #/)).not.toBeInTheDocument()
  })

  it('exposes a deep-link to the full recruitment record', () => {
    render(<RecruitmentHistorySection source={buildSource()} />)
    const fullLink = screen.getByRole('link', { name: /view full recruitment record/i })
    expect(fullLink).toHaveAttribute('href', '/recruitment/candidates/cand-42')
  })
})
