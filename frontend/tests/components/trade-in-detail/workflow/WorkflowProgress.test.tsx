import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { WorkflowProgress } from '@/components/trade-in-detail/workflow/WorkflowProgress'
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
    totalCount: 0,
    ...overrides,
  }
}

describe('WorkflowProgress', () => {
  const defaultStages: StageInfo[] = [
    createStageInfo({ id: 'intake', label: 'Intake', number: 1, isActive: true }),
    createStageInfo({ id: 'appraisal', label: 'Appraisal', number: 2, isLocked: true }),
    createStageInfo({ id: 'approval', label: 'Approval', number: 3, isLocked: true }),
    createStageInfo({ id: 'finance', label: 'Finance', number: 4, isLocked: true }),
    createStageInfo({ id: 'completion', label: 'Completion', number: 5, isLocked: true }),
  ]

  it('renders progress text correctly', () => {
    render(
      <WorkflowProgress
        stages={defaultStages}
        currentStageNumber={1}
        progressPercent={20}
        saveStatus="idle"
      />
    )

    expect(screen.getByText('Progress')).toBeInTheDocument()
    expect(screen.getByText('Stage 1 of 5')).toBeInTheDocument()
  })

  it('renders progress bar with correct width', () => {
    const { container } = render(
      <WorkflowProgress
        stages={defaultStages}
        currentStageNumber={2}
        progressPercent={40}
        saveStatus="idle"
      />
    )

    const progressBar = container.querySelector('[style*="width: 40%"]')
    expect(progressBar).toBeInTheDocument()
  })

  it('renders all stage pills', () => {
    render(
      <WorkflowProgress
        stages={defaultStages}
        currentStageNumber={1}
        progressPercent={20}
        saveStatus="idle"
      />
    )

    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
  })

  it('shows checkmark for completed stages', () => {
    const stagesWithComplete = [
      createStageInfo({ id: 'intake', label: 'Intake', number: 1, isComplete: true }),
      ...defaultStages.slice(1),
    ]

    const { container } = render(
      <WorkflowProgress
        stages={stagesWithComplete}
        currentStageNumber={2}
        progressPercent={40}
        saveStatus="idle"
      />
    )

    // Check for SVG (checkmark icon) in the completed stage pill
    const completedPill = container.querySelector('.bg-green-100')
    expect(completedPill).toBeInTheDocument()
  })

  it('displays "Saving..." status', () => {
    render(
      <WorkflowProgress
        stages={defaultStages}
        currentStageNumber={1}
        progressPercent={20}
        saveStatus="saving"
      />
    )

    expect(screen.getByText('Saving...')).toBeInTheDocument()
  })

  it('displays "Saved" status', () => {
    render(
      <WorkflowProgress
        stages={defaultStages}
        currentStageNumber={1}
        progressPercent={20}
        saveStatus="saved"
      />
    )

    expect(screen.getByText('Saved')).toBeInTheDocument()
  })

  it('displays error status', () => {
    render(
      <WorkflowProgress
        stages={defaultStages}
        currentStageNumber={1}
        progressPercent={20}
        saveStatus="error"
      />
    )

    expect(screen.getByText('Save failed')).toBeInTheDocument()
  })

  it('hides save status when idle', () => {
    render(
      <WorkflowProgress
        stages={defaultStages}
        currentStageNumber={1}
        progressPercent={20}
        saveStatus="idle"
      />
    )

    expect(screen.queryByText('Saving...')).not.toBeInTheDocument()
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
    expect(screen.queryByText('Save failed')).not.toBeInTheDocument()
  })
})
