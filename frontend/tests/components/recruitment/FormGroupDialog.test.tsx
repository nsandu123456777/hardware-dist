import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, within } from '../../utils/render'
import { FormGroupDialog } from '@/components/recruitment/FormGroupDialog'
import type { ShootingRange } from '@/types/shooting-ranges'
import type { RecruitmentCandidate } from '@/types/recruitment'

// Mock the useCandidates hook so we can hand the dialog a deterministic pool
// without spinning up an API. The mutation hook returns a stable mock that we
// can introspect.
const formGroupMock = vi.fn()

vi.mock('@/hooks/api/useRecruitment', () => ({
  useCandidates: () => ({
    data: { items: makeCandidates(8), pagination: { total: 8 } },
    isLoading: false,
  }),
}))

vi.mock('@/hooks/api/useAssessmentGroups', () => ({
  useFormGroup: () => ({
    mutateAsync: formGroupMock,
    isPending: false,
  }),
}))

function makeCandidates(n: number): RecruitmentCandidate[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `cand-${i + 1}`,
    tenantId: 't-1',
    status: 'awaiting_assessment' as const,
    statusChangedAt: '2026-05-10T10:00:00Z',
    statusChangedBy: 'u-1',
    email: `c${i + 1}@test.local`,
    fullName: `Candidate ${i + 1}`,
    phone: null,
    contactId: null,
    sourceConversationId: null,
    sourceMessageId: null,
    extractedData: null,
    aiModel: null,
    aiConfidence: null,
    checklistResult: null,
    checklistScore: 12,
    rejectionReason: null,
    doNotUseReason: null,
    promotedContractorProfileId: null,
    promotedAt: null,
    createdAt: '2026-05-10T09:00:00Z',
    updatedAt: '2026-05-10T10:00:00Z',
  }))
}

const RANGE: ShootingRange = {
  id: 'r-1',
  tenantId: 't-1',
  name: 'Brakpan Range',
  contactEmail: 'brakpan@test.local',
  contactPhone: null,
  capacity: 6,
  active: true,
  notes: null,
  lastAssignedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

describe('FormGroupDialog — Step 1 selection validation', () => {
  beforeEach(() => {
    formGroupMock.mockReset()
  })

  it('disables Next until exactly 6 candidates are selected', () => {
    render(<FormGroupDialog open onOpenChange={() => {}} ranges={[RANGE]} />)

    const nextButton = screen.getByRole('button', { name: /next/i })
    expect(nextButton).toBeDisabled()
    expect(screen.getByText(/0 of 6 selected/i)).toBeInTheDocument()

    // Select 5 candidates — still disabled.
    const checkboxes = screen.getAllByRole('checkbox')
    for (let i = 0; i < 5; i++) fireEvent.click(checkboxes[i])
    expect(screen.getByText(/5 of 6 selected/i)).toBeInTheDocument()
    expect(nextButton).toBeDisabled()

    // Select a 6th — Next enables.
    fireEvent.click(checkboxes[5])
    expect(screen.getByText(/6 of 6 selected/i)).toBeInTheDocument()
    expect(nextButton).toBeEnabled()
  })

  it('caps selection at 6 — extra checkboxes are disabled after cap', () => {
    render(<FormGroupDialog open onOpenChange={() => {}} ranges={[RANGE]} />)
    const checkboxes = screen.getAllByRole('checkbox')
    for (let i = 0; i < 6; i++) fireEvent.click(checkboxes[i])
    // 7th and 8th remain unchecked and disabled.
    expect(checkboxes[6]).not.toBeChecked()
    expect(checkboxes[6]).toBeDisabled()
    expect(checkboxes[7]).toBeDisabled()
  })

  it('blocks Step 2 with a "no active ranges" message when ranges list is empty', () => {
    render(<FormGroupDialog open onOpenChange={() => {}} ranges={[]} />)

    // Select 6 to advance.
    const checkboxes = screen.getAllByRole('checkbox')
    for (let i = 0; i < 6; i++) fireEvent.click(checkboxes[i])
    fireEvent.click(screen.getByRole('button', { name: /next/i }))

    const step2 = screen.getByTestId('form-group-step-2')
    expect(within(step2).getByText(/No active shooting ranges/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled()
  })
})
