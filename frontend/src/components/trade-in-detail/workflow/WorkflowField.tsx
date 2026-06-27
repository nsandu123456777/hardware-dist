/**
 * WorkflowField Component
 *
 * Field wrapper with required/complete indicators and lock state.
 */

import type { ReactNode } from 'react'
import { Check, AlertCircle, Lock } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Label } from '@/components/ui/label'

interface WorkflowFieldProps {
  label: string
  htmlFor?: string
  required?: boolean
  complete?: boolean
  locked?: boolean
  error?: string
  description?: string
  children: ReactNode
  className?: string
}

export function WorkflowField({
  label,
  htmlFor,
  required,
  complete,
  locked,
  error,
  description,
  children,
  className,
}: WorkflowFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between">
        <Label htmlFor={htmlFor} className={cn('text-sm', locked && 'text-muted-foreground')}>
          {label}
          {required && !complete && <span className="text-destructive ml-0.5">*</span>}
        </Label>

        {/* Status Indicator */}
        <FieldStatusIndicator complete={complete} locked={locked} required={required} />
      </div>

      {/* Field Content */}
      <div className={cn(locked && 'opacity-60 pointer-events-none')}>{children}</div>

      {/* Description or Error */}
      {error && (
        <p className="text-xs text-destructive flex items-center gap-1">
          <AlertCircle className="h-3 w-3" />
          {error}
        </p>
      )}
      {!error && description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
  )
}

function FieldStatusIndicator({
  complete,
  locked,
  required,
}: {
  complete?: boolean
  locked?: boolean
  required?: boolean
}) {
  if (locked) {
    return <Lock className="h-3.5 w-3.5 text-muted-foreground" />
  }

  if (complete) {
    return <Check className="h-3.5 w-3.5 text-green-600" />
  }

  if (required) {
    return <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
  }

  return null
}

/**
 * Grid layout for workflow fields
 */
export function WorkflowFieldGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-4', className)}>{children}</div>
}

/**
 * Full-width field that spans the grid
 */
export function WorkflowFieldFull({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('sm:col-span-2', className)}>{children}</div>
}
