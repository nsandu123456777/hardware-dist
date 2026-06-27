import * as React from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { cn } from '@/utils/cn'

type ViewMode = 'grid' | 'list'

export interface ViewToggleProps {
  /** Current view mode */
  value: ViewMode
  /** Callback when view mode changes */
  onChange: (value: ViewMode) => void
  /** Additional className for the container */
  className?: string
  /** Optional custom icons - defaults to LayoutGrid and List */
  icons?: {
    grid?: React.ReactNode
    list?: React.ReactNode
  }
  /** Optional aria label for the toggle group */
  ariaLabel?: string
}

/**
 * View toggle for switching between grid and list views.
 * Features a smooth sliding indicator animation.
 */
function ViewToggle({
  value,
  onChange,
  className,
  icons,
  ariaLabel = 'Toggle view mode',
}: ViewToggleProps): JSX.Element {
  const gridIcon = icons?.grid ?? <LayoutGrid className="h-3.5 w-3.5" />
  const listIcon = icons?.list ?? <List className="h-3.5 w-3.5" />

  return (
    <div
      className={cn('relative flex rounded-lg border bg-muted/50 p-0.5', className)}
      role="group"
      aria-label={ariaLabel}
    >
      {/* Sliding indicator */}
      <div
        className={cn(
          'absolute h-[calc(100%-4px)] w-[calc(50%-2px)] rounded-md bg-background shadow-sm',
          'transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]',
          value === 'list' && 'translate-x-[calc(100%+2px)]'
        )}
      />
      {/* Grid button */}
      <button
        onClick={() => onChange('grid')}
        aria-pressed={value === 'grid'}
        aria-label="Grid view"
        className={cn(
          'relative z-10 flex h-6 w-7 items-center justify-center rounded-md',
          'transition-colors duration-200',
          'focus:outline-none focus-visible:outline-none',
          value === 'grid' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80'
        )}
      >
        {gridIcon}
      </button>
      {/* List button */}
      <button
        onClick={() => onChange('list')}
        aria-pressed={value === 'list'}
        aria-label="List view"
        className={cn(
          'relative z-10 flex h-6 w-7 items-center justify-center rounded-md',
          'transition-colors duration-200',
          'focus:outline-none focus-visible:outline-none',
          value === 'list' ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80'
        )}
      >
        {listIcon}
      </button>
    </div>
  )
}
ViewToggle.displayName = 'ViewToggle'

export { ViewToggle, type ViewMode }
