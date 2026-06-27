/**
 * Time Slot Grid Component
 *
 * Displays available time slots in a grid for selection.
 * Used in booking flows for appointments, test drives, etc.
 *
 * @module components/booking/TimeSlotGrid
 */

import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface TimeSlot {
  /** ISO timestamp for slot start */
  start: string
  /** ISO timestamp for slot end */
  end: string
  /** Whether slot is available */
  available?: boolean
}

export interface TimeSlotGridProps<T extends TimeSlot = TimeSlot> {
  /** Available time slots */
  slots: T[] | undefined
  /** Loading state */
  isLoading: boolean
  /** Currently selected slot */
  selectedSlot?: T | null
  /** Callback when slot is selected */
  onSelectSlot: (slot: T) => void
  /** Function to format time display */
  formatTime: (isoString: string) => string
  /** Empty state message */
  emptyMessage?: string
  /** Action when empty (e.g., go back) */
  emptyAction?: {
    label: string
    onClick: () => void
  }
  /** Number of columns on mobile */
  mobileColumns?: 2 | 3 | 4
  /** Number of columns on desktop */
  desktopColumns?: 3 | 4 | 5 | 6
}

export function TimeSlotGrid<T extends TimeSlot = TimeSlot>({
  slots,
  isLoading,
  selectedSlot,
  onSelectSlot,
  formatTime,
  emptyMessage = 'No available times.',
  emptyAction,
  mobileColumns = 3,
  desktopColumns = 4,
}: TimeSlotGridProps<T>) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  if (!slots || slots.length === 0) {
    return (
      <div className="py-10 text-center text-muted-foreground">
        <p>{emptyMessage}</p>
        {emptyAction && (
          <button onClick={emptyAction.onClick} className="mt-2 text-primary hover:underline">
            {emptyAction.label}
          </button>
        )}
      </div>
    )
  }

  const gridColsClass = {
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-4',
    5: 'grid-cols-5',
    6: 'grid-cols-6',
  }

  return (
    <div className={cn('grid gap-2', gridColsClass[mobileColumns], `sm:${gridColsClass[desktopColumns]}`)}>
      {slots.map((slot) => {
        const isSelected = selectedSlot?.start === slot.start
        const isDisabled = slot.available === false

        return (
          <button
            key={slot.start}
            onClick={() => !isDisabled && onSelectSlot(slot)}
            disabled={isDisabled}
            className={cn(
              'rounded-lg border p-3 text-center font-medium transition-colors',
              isSelected && 'border-primary bg-primary text-primary-foreground',
              !isSelected && !isDisabled && 'hover:border-primary hover:bg-primary/5',
              isDisabled && 'cursor-not-allowed bg-muted/50 text-muted-foreground opacity-50'
            )}
          >
            {formatTime(slot.start)}
          </button>
        )
      })}
    </div>
  )
}

export default TimeSlotGrid
