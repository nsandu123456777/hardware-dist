import { describe, it, expect } from 'vitest'
import { render, screen } from '../../utils/render'
import { GroupLifecycleStepper } from '@/components/recruitment/GroupLifecycleStepper'
import type { AssessmentGroupStatus } from '@/types/assessment-groups'

function stateOf(stepKey: AssessmentGroupStatus): string | null {
  const node = document.querySelector(`[data-step="${stepKey}"] [data-state]`)
  return node?.getAttribute('data-state') ?? null
}

describe('GroupLifecycleStepper', () => {
  it('marks only "forming" as current at status=forming', () => {
    render(<GroupLifecycleStepper status="forming" />)
    expect(stateOf('forming')).toBe('current')
    expect(stateOf('range_contacted')).toBe('pending')
    expect(stateOf('confirmed')).toBe('pending')
    expect(stateOf('completed')).toBe('pending')
  })

  it('marks "range_contacted" as current and prior step as completed', () => {
    render(<GroupLifecycleStepper status="range_contacted" />)
    expect(stateOf('forming')).toBe('completed')
    expect(stateOf('range_contacted')).toBe('current')
    expect(stateOf('confirmed')).toBe('pending')
  })

  it('collapses date_selected into the "Confirmed" position', () => {
    render(<GroupLifecycleStepper status="date_selected" />)
    expect(stateOf('range_contacted')).toBe('completed')
    expect(stateOf('confirmed')).toBe('current')
    expect(stateOf('completed')).toBe('pending')
  })

  it('marks all happy-path steps as completed at status=completed', () => {
    render(<GroupLifecycleStepper status="completed" />)
    expect(stateOf('forming')).toBe('completed')
    expect(stateOf('range_contacted')).toBe('completed')
    expect(stateOf('confirmed')).toBe('completed')
    expect(stateOf('completed')).toBe('current')
  })

  it('renders the cancelled interrupt line and dims all happy-path steps', () => {
    render(<GroupLifecycleStepper status="cancelled" />)
    expect(screen.getByTestId('group-lifecycle-cancelled')).toBeInTheDocument()
    expect(screen.getByText(/Group cancelled/i)).toBeInTheDocument()
    // No step should be current or completed when cancelled.
    expect(stateOf('forming')).toBe('pending')
    expect(stateOf('range_contacted')).toBe('pending')
    expect(stateOf('confirmed')).toBe('pending')
    expect(stateOf('completed')).toBe('pending')
  })
})
