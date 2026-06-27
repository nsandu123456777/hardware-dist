import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '../../utils/render'
import { CandidateStatusActions } from '@/components/recruitment/CandidateStatusActions'
import type { RecruitmentCandidate, RecruitmentCandidateStatus } from '@/types/recruitment'

// The hooks call /api endpoints. We don't need to actually invoke them in
// these tests — just stub them so the component renders without throwing.
vi.mock('@/hooks/api/useRecruitment', () => ({
  useTransitionCandidate: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateCandidate: () => ({ mutate: vi.fn(), isPending: false }),
}))

function buildCandidate(status: RecruitmentCandidateStatus, overrides: Partial<RecruitmentCandidate> = {}): RecruitmentCandidate {
  return {
    id: 'c-1',
    tenantId: 't-1',
    status,
    statusChangedAt: '2026-05-20T10:00:00Z',
    statusChangedBy: 'u-1',
    email: 'cand@test.local',
    fullName: 'Test Candidate',
    phone: null,
    contactId: null,
    sourceConversationId: null,
    sourceMessageId: null,
    extractedData: null,
    aiModel: null,
    aiConfidence: null,
    checklistResult: null,
    checklistScore: null,
    rejectionReason: null,
    doNotUseReason: null,
    promotedContractorProfileId: null,
    promotedAt: null,
    createdAt: '2026-05-20T09:00:00Z',
    updatedAt: '2026-05-20T10:00:00Z',
    ...overrides,
  }
}

describe('CandidateStatusActions', () => {
  it('pending_review renders the three triage actions', () => {
    render(<CandidateStatusActions candidate={buildCandidate('pending_review')} />)
    expect(screen.getByRole('button', { name: /approve & call in/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /flag for review/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^reject$/i })).toBeInTheDocument()
  })

  it('flagged_for_review surfaces override + reject only', () => {
    render(<CandidateStatusActions candidate={buildCandidate('flagged_for_review')} />)
    expect(screen.getByRole('button', { name: /override & approve/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^reject$/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /flag for review/i })).not.toBeInTheDocument()
  })

  it('called_in offers fingerprint clearance + criminal record', () => {
    render(<CandidateStatusActions candidate={buildCandidate('called_in')} />)
    expect(screen.getByRole('button', { name: /mark fingerprint cleared/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /mark criminal record found/i })).toBeInTheDocument()
    // Triage actions are NOT shown for called_in.
    expect(screen.queryByRole('button', { name: /approve & call in/i })).not.toBeInTheDocument()
  })

  it('terminal rejected state shows read-only copy with the rejection reason', () => {
    render(
      <CandidateStatusActions
        candidate={buildCandidate('rejected', { rejectionReason: 'Failed background check' })}
      />
    )
    expect(screen.getByText(/No actions available/i)).toBeInTheDocument()
    expect(screen.getByText(/Failed background check/i)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('awaiting_assessment shows the R.5 placeholder hint', () => {
    render(<CandidateStatusActions candidate={buildCandidate('awaiting_assessment')} />)
    expect(screen.getByText(/Awaiting assessment group formation/i)).toBeInTheDocument()
  })

  it('passed_assessment includes a manpower link when the contractor profile exists', () => {
    render(
      <CandidateStatusActions
        candidate={buildCandidate('passed_assessment', { promotedContractorProfileId: 'cp-99' })}
      />
    )
    const link = screen.getByRole('link', { name: /view contractor/i })
    expect(link).toHaveAttribute('href', '/security/contractors/cp-99')
  })
})
