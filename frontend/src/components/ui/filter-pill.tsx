import * as React from 'react'
import { Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FilterPillProps {
  label: string
  value?: string | string[]
  icon?: React.ReactNode
  onClick: () => void
  onClear?: () => void
  className?: string
}

/**
 * FilterPill - Stripe-style filter button with dotted border
 *
 * Features:
 * - Dotted border when inactive, solid when active/hovered
 * - Plus icon prefix when no value
 * - Shows value and X to clear when active
 * - Supports single value or array of values
 */
export function FilterPill({ label, value, icon, onClick, onClear, className }: FilterPillProps) {
  const hasValue = value !== undefined && value !== '' && (Array.isArray(value) ? value.length > 0 : true)
  const displayValue = Array.isArray(value) ? value.join(', ') : value

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onClear?.()
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        hasValue
          ? 'border-2 border-primary text-primary font-medium'
          : 'border border-dashed border-gray-300 text-gray-500 font-normal hover:bg-gray-100',
        className
      )}
    >
      {/* Icon or Plus in circle */}
      {hasValue ? (
        icon || null
      ) : (
        <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-gray-300">
          <Plus className="h-2 w-2" />
        </span>
      )}

      {/* Label */}
      <span>{label}</span>

      {/* Value display */}
      {hasValue && displayValue && (
        <>
          <span className="text-primary/60">:</span>
          <span className="max-w-[120px] truncate">{displayValue}</span>
        </>
      )}

      {/* Clear button */}
      {hasValue && onClear && (
        <span
          role="button"
          tabIndex={0}
          onClick={handleClear}
          onKeyDown={(e) => e.key === 'Enter' && handleClear(e as unknown as React.MouseEvent)}
          className="ml-0.5 rounded-full p-0.5 hover:bg-primary/20"
        >
          <X className="h-3 w-3" />
        </span>
      )}
    </button>
  )
}

interface FilterPillGroupProps {
  children: React.ReactNode
  className?: string
}

/**
 * FilterPillGroup - Container for filter pills with consistent spacing
 */
export function FilterPillGroup({ children, className }: FilterPillGroupProps) {
  return <div className={cn('flex flex-wrap items-center gap-2', className)}>{children}</div>
}
