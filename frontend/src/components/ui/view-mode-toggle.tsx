import * as React from 'react'
import { LayoutGrid, List, Columns } from 'lucide-react'
import { cn } from '@/utils/cn'

type ViewMode = 'kanban' | 'grid' | 'list'

interface ViewModeOption {
  value: ViewMode
  icon: React.ReactNode
  label: string
}

export interface ViewModeToggleProps {
  /** Current view mode */
  value: ViewMode
  /** Callback when view mode changes */
  onChange: (value: ViewMode) => void
  /** Which view modes to show (defaults to all three) */
  modes?: ViewMode[]
  /** Additional className for the container */
  className?: string
  /** Optional custom icons - defaults to Columns, LayoutGrid, and List */
  icons?: {
    kanban?: React.ReactNode
    grid?: React.ReactNode
    list?: React.ReactNode
  }
  /** Optional aria label for the toggle group */
  ariaLabel?: string
}

const defaultIcons: Record<ViewMode, React.ReactNode> = {
  kanban: <Columns className="h-3.5 w-3.5" />,
  grid: <LayoutGrid className="h-3.5 w-3.5" />,
  list: <List className="h-3.5 w-3.5" />,
}

const defaultLabels: Record<ViewMode, string> = {
  kanban: 'Kanban view',
  grid: 'Grid view',
  list: 'List view',
}

/**
 * View mode toggle for switching between kanban, grid, and list views.
 * Features a smooth sliding indicator animation.
 * Supports 2 or 3 view modes.
 */
function ViewModeToggle({
  value,
  onChange,
  modes = ['kanban', 'grid', 'list'],
  className,
  icons,
  ariaLabel = 'Toggle view mode',
}: ViewModeToggleProps): JSX.Element {
  const options: ViewModeOption[] = modes.map((mode) => ({
    value: mode,
    icon: icons?.[mode] ?? defaultIcons[mode],
    label: defaultLabels[mode],
  }))

  const selectedIndex = options.findIndex((opt) => opt.value === value)
  const buttonCount = options.length

  // Calculate slider width and position based on button count
  const sliderWidth = `calc(${100 / buttonCount}% - ${(buttonCount - 1) / buttonCount}px)`
  const sliderTranslate =
    selectedIndex === 0
      ? '0'
      : selectedIndex === 1 && buttonCount === 2
        ? 'calc(100% + 2px)'
        : selectedIndex === 1
          ? 'calc(100% + 1px)'
          : 'calc(200% + 2px)'

  return (
    <div
      className={cn('relative flex rounded-lg border bg-muted/50 p-0.5', className)}
      role="group"
      aria-label={ariaLabel}
    >
      {/* Sliding indicator */}
      <div
        className={cn(
          'absolute h-[calc(100%-4px)] rounded-md bg-background shadow-sm',
          'transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]'
        )}
        style={{
          width: sliderWidth,
          transform: `translateX(${sliderTranslate})`,
        }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          aria-label={option.label}
          className={cn(
            'relative z-10 flex h-6 w-7 items-center justify-center rounded-md',
            'transition-colors duration-200',
            'focus:outline-none focus-visible:outline-none',
            value === option.value ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80'
          )}
        >
          {option.icon}
        </button>
      ))}
    </div>
  )
}
ViewModeToggle.displayName = 'ViewModeToggle'

export { ViewModeToggle, type ViewMode }
