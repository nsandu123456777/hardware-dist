import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StageSection } from '@/components/trade-in-detail/workflow/StageSection'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

// Helper to create stage info
function createStageInfo(overrides: Partial<StageInfo> = {}): StageInfo {
  return {
    id: 'intake',
    label: 'Intake',
    number: 1,
    isActive: false,
    isComplete: false,
    isLocked: false,
    lockReason: undefined,
    requirements: [],
    completedCount: 0,
    totalCount: 5,
    ...overrides,
  }
}

describe('StageSection', () => {
  it('renders stage label and number', () => {
    const stage = createStageInfo({ label: 'Intake', number: 1 })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByText('Intake')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
  })

  it('renders children content', () => {
    const stage = createStageInfo()

    render(
      <StageSection stage={stage}>
        <div data-testid="test-content">Test Content</div>
      </StageSection>
    )

    expect(screen.getByTestId('test-content')).toBeInTheDocument()
    expect(screen.getByText('Test Content')).toBeInTheDocument()
  })

  it('shows completion count when not locked', () => {
    const stage = createStageInfo({
      completedCount: 3,
      totalCount: 5,
      isLocked: false,
    })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByText('3 of 5 complete')).toBeInTheDocument()
  })

  it('shows "Complete" badge when stage is complete', () => {
    const stage = createStageInfo({
      isComplete: true,
      completedCount: 5,
      totalCount: 5,
    })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByText('Complete')).toBeInTheDocument()
  })

  it('shows "Locked" badge when stage is locked', () => {
    const stage = createStageInfo({ isLocked: true })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByText('Locked')).toBeInTheDocument()
  })

  it('shows lock reason in locked content', () => {
    const stage = createStageInfo({
      isLocked: true,
      lockReason: 'Complete Intake first',
    })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByText('Complete Intake first')).toBeInTheDocument()
  })

  it('shows required items to unlock', () => {
    const stage = createStageInfo({
      isLocked: true,
      requirements: [
        { field: 'offeredValue', label: 'Offered Value', met: false },
        { field: 'photos', label: 'Photos', met: false },
      ],
    })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByText('Required to unlock:')).toBeInTheDocument()
    expect(screen.getByText('• Offered Value')).toBeInTheDocument()
    expect(screen.getByText('• Photos')).toBeInTheDocument()
  })

  it('shows required count for active incomplete stage', () => {
    const stage = createStageInfo({
      isActive: true,
      completedCount: 3,
      totalCount: 5,
    })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByText('2 required')).toBeInTheDocument()
  })

  it('applies aria-label for accessibility', () => {
    const stage = createStageInfo({ label: 'Appraisal', number: 2 })

    render(
      <StageSection stage={stage}>
        <div>Content</div>
      </StageSection>
    )

    expect(screen.getByRole('region', { name: 'Stage 2: Appraisal' })).toBeInTheDocument()
  })
})
