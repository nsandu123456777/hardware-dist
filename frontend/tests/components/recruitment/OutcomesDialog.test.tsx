import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, within } from '../../utils/render'
import { OutcomesDialog } from '@/components/recruitment/OutcomesDialog'
import type { AssessmentGroupMember } from '@/types/assessment-groups'

const recordOutcomes = vi.fn()

vi.mock('@/hooks/api/useAssessmentGroups', () => ({
  useRecordOutcomes: () => ({
    mutateAsync: recordOutcomes,
    isPending: false,
  }),
}))

function members(n: number): AssessmentGroupMember[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `m-${i + 1}`,
    candidateId: `c-${i + 1}`,
    candidateName: `Member ${i + 1}`,
    candidateEmail: `m${i + 1}@test.local`,
    outcome: 'pending' as const,
    outcomeNotes: null,
    recordedAt: null,
    recordedBy: null,
  }))
}

describe('OutcomesDialog', () => {
  beforeEach(() => {
    recordOutcomes.mockReset()
  })

  it('renders one row per member with both Passed and Failed radio choices', () => {
    render(<OutcomesDialog open onOpenChange={() => {}} groupId="g-1" groupNumber={3} members={members(6)} />)
    const rows = screen.getAllByTestId(/outcomes-row-c-/)
    expect(rows).toHaveLength(6)
    for (const row of rows) {
      expect(within(row).getByText('Passed')).toBeInTheDocument()
      expect(within(row).getByText('Failed')).toBeInTheDocument()
    }
  })

  it('keeps the Submit button disabled until every member has an outcome', () => {
    render(<OutcomesDialog open onOpenChange={() => {}} groupId="g-1" groupNumber={3} members={members(3)} />)
    const submit = screen.getByRole('button', { name: /submit outcomes/i })
    expect(submit).toBeDisabled()

    const rows = screen.getAllByTestId(/outcomes-row-c-/)
    // Mark first two — still missing the third.
    fireEvent.click(within(rows[0]).getByText('Passed'))
    fireEvent.click(within(rows[1]).getByText('Failed'))
    expect(submit).toBeDisabled()

    // Mark the third — Submit enables.
    fireEvent.click(within(rows[2]).getByText('Passed'))
    expect(submit).toBeEnabled()
  })

  it('shows the amber failure warning whenever at least one member is marked failed', () => {
    render(<OutcomesDialog open onOpenChange={() => {}} groupId="g-1" groupNumber={3} members={members(3)} />)
    expect(screen.queryByTestId('outcomes-failed-warning')).not.toBeInTheDocument()

    const rows = screen.getAllByTestId(/outcomes-row-c-/)
    fireEvent.click(within(rows[0]).getByText('Failed'))

    const warning = screen.getByTestId('outcomes-failed-warning')
    expect(warning).toBeInTheDocument()
    expect(warning).toHaveTextContent(/1 candidate marked failed/i)
    expect(warning).toHaveTextContent(/Do Not Use/i)

    fireEvent.click(within(rows[1]).getByText('Failed'))
    expect(screen.getByTestId('outcomes-failed-warning')).toHaveTextContent(/2 candidates marked failed/i)
  })
})
