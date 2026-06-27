import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { WorkflowField, WorkflowFieldGrid, WorkflowFieldFull } from '@/components/trade-in-detail/workflow/WorkflowField'

describe('WorkflowField', () => {
  it('renders label and children', () => {
    render(
      <WorkflowField label="Test Field">
        <input data-testid="test-input" />
      </WorkflowField>
    )

    expect(screen.getByText('Test Field')).toBeInTheDocument()
    expect(screen.getByTestId('test-input')).toBeInTheDocument()
  })

  it('shows required asterisk when required and not complete', () => {
    render(
      <WorkflowField label="Required Field" required complete={false}>
        <input />
      </WorkflowField>
    )

    expect(screen.getByText('*')).toBeInTheDocument()
  })

  it('hides required asterisk when complete', () => {
    render(
      <WorkflowField label="Required Field" required complete>
        <input />
      </WorkflowField>
    )

    expect(screen.queryByText('*')).not.toBeInTheDocument()
  })

  it('shows error message when provided', () => {
    render(
      <WorkflowField label="Field" error="This field is invalid">
        <input />
      </WorkflowField>
    )

    expect(screen.getByText('This field is invalid')).toBeInTheDocument()
  })

  it('shows description when no error', () => {
    render(
      <WorkflowField label="Field" description="Help text">
        <input />
      </WorkflowField>
    )

    expect(screen.getByText('Help text')).toBeInTheDocument()
  })

  it('hides description when error is shown', () => {
    render(
      <WorkflowField label="Field" description="Help text" error="Error message">
        <input />
      </WorkflowField>
    )

    expect(screen.queryByText('Help text')).not.toBeInTheDocument()
    expect(screen.getByText('Error message')).toBeInTheDocument()
  })

  it('applies htmlFor attribute to label', () => {
    render(
      <WorkflowField label="Field" htmlFor="my-input">
        <input id="my-input" />
      </WorkflowField>
    )

    const label = screen.getByText('Field')
    expect(label).toHaveAttribute('for', 'my-input')
  })

  it('applies locked styles when locked', () => {
    const { container } = render(
      <WorkflowField label="Locked Field" locked>
        <input data-testid="input" />
      </WorkflowField>
    )

    // Check that locked content wrapper has opacity class
    const contentWrapper = container.querySelector('.pointer-events-none')
    expect(contentWrapper).toBeInTheDocument()
  })
})

describe('WorkflowFieldGrid', () => {
  it('renders children in grid layout', () => {
    render(
      <WorkflowFieldGrid>
        <div data-testid="child-1">Child 1</div>
        <div data-testid="child-2">Child 2</div>
      </WorkflowFieldGrid>
    )

    expect(screen.getByTestId('child-1')).toBeInTheDocument()
    expect(screen.getByTestId('child-2')).toBeInTheDocument()
  })

  it('applies grid classes', () => {
    const { container } = render(
      <WorkflowFieldGrid>
        <div>Content</div>
      </WorkflowFieldGrid>
    )

    expect(container.firstChild).toHaveClass('grid')
  })
})

describe('WorkflowFieldFull', () => {
  it('renders children', () => {
    render(
      <WorkflowFieldFull>
        <div data-testid="full-content">Full Width Content</div>
      </WorkflowFieldFull>
    )

    expect(screen.getByTestId('full-content')).toBeInTheDocument()
  })

  it('applies column span class', () => {
    const { container } = render(
      <WorkflowFieldFull>
        <div>Content</div>
      </WorkflowFieldFull>
    )

    expect(container.firstChild).toHaveClass('sm:col-span-2')
  })
})
