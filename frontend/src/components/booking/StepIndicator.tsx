/**
 * Step Indicator Component
 *
 * Visual indicator for multi-step wizards/booking flows.
 * Shows step number, label, and completion state.
 *
 * @module components/booking/StepIndicator
 */

import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface StepIndicatorProps {
  /** Step number (1-based) */
  step: number
  /** Step label text */
  label: string
  /** Whether this step is currently active */
  active: boolean
  /** Whether this step is completed */
  completed: boolean
}

export function StepIndicator({ step, label, active, completed }: StepIndicatorProps) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium transition-colors',
          active && 'bg-primary text-primary-foreground',
          completed && 'bg-primary/20 text-primary',
          !active && !completed && 'bg-muted text-muted-foreground'
        )}
      >
        {completed ? <Check className="h-3 w-3" /> : step}
      </div>
      <span
        className={cn(
          'text-sm transition-colors',
          active && 'font-medium text-foreground',
          completed && 'text-muted-foreground',
          !active && !completed && 'text-muted-foreground/50'
        )}
      >
        {label}
      </span>
    </div>
  )
}

export interface StepIndicatorBarProps {
  /** Array of step configurations */
  steps: Array<{ label: string }>
  /** Currently active step index (0-based) */
  currentStep: number
  /** Separator element between steps */
  separator?: React.ReactNode
}

/**
 * Step indicator bar with multiple steps and separators
 */
export function StepIndicatorBar({ steps, currentStep, separator }: StepIndicatorBarProps) {
  const defaultSeparator = (
    <svg className="h-4 w-4 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
    </svg>
  )

  return (
    <div className="flex items-center gap-2">
      {steps.map((step, index) => (
        <div key={index} className="flex items-center gap-2">
          <StepIndicator
            step={index + 1}
            label={step.label}
            active={index === currentStep}
            completed={index < currentStep}
          />
          {index < steps.length - 1 && (separator || defaultSeparator)}
        </div>
      ))}
    </div>
  )
}

export default StepIndicator
