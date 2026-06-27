/**
 * Date Selection Grid Component
 *
 * Displays a grid of selectable dates for booking flows.
 * Shows day of week, date number, and month for each option.
 *
 * @module components/booking/DateSelectionGrid
 */

import { useMemo } from 'react'
import { cn } from '@/utils/cn'

export interface DateSelectionGridProps {
  /** Number of days to show from today */
  maxDays: number
  /** Currently selected date (ISO string) */
  selectedDate?: string | null
  /** Callback when date is selected */
  onSelectDate: (date: Date) => void
  /** Locale for date formatting */
  locale?: string
  /** Number of columns on mobile */
  mobileColumns?: 3 | 4 | 5
  /** Number of columns on desktop */
  desktopColumns?: 4 | 5 | 6 | 7
  /** Dates to disable (ISO strings) */
  disabledDates?: string[]
}

function startOfDay(date: Date): Date {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  return result
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

function formatDateISO(date: Date): string {
  return date.toISOString().split('T')[0]
}

export function DateSelectionGrid({
  maxDays,
  selectedDate,
  onSelectDate,
  locale = 'en-ZA',
  mobileColumns = 4,
  desktopColumns = 5,
  disabledDates = [],
}: DateSelectionGridProps) {
  const dateOptions = useMemo(() => {
    const dates: Date[] = []
    const today = startOfDay(new Date())
    for (let i = 0; i < maxDays; i++) {
      dates.push(addDays(today, i))
    }
    return dates
  }, [maxDays])

  const todayISO = formatDateISO(new Date())
  const disabledSet = new Set(disabledDates)

  const gridColsClass = {
    3: 'grid-cols-3',
    4: 'grid-cols-4',
    5: 'grid-cols-5',
    6: 'grid-cols-6',
    7: 'grid-cols-7',
  }

  return (
    <div className={cn('grid gap-2', gridColsClass[mobileColumns], `sm:${gridColsClass[desktopColumns]}`)}>
      {dateOptions.map((date) => {
        const dateISO = formatDateISO(date)
        const isToday = dateISO === todayISO
        const isSelected = dateISO === selectedDate
        const isDisabled = disabledSet.has(dateISO)

        return (
          <button
            key={date.toISOString()}
            onClick={() => !isDisabled && onSelectDate(date)}
            disabled={isDisabled}
            className={cn(
              'rounded-lg border p-3 text-center transition-colors',
              isSelected && 'border-primary bg-primary text-primary-foreground',
              !isSelected && isToday && 'border-primary/50 bg-primary/5',
              !isSelected && !isToday && !isDisabled && 'hover:border-primary hover:bg-primary/5',
              isDisabled && 'cursor-not-allowed bg-muted/50 text-muted-foreground opacity-50'
            )}
          >
            <div className={cn('text-xs', isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
              {date.toLocaleDateString(locale, { weekday: 'short' })}
            </div>
            <div className="text-lg font-medium">{date.getDate()}</div>
            <div className={cn('text-xs', isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
              {date.toLocaleDateString(locale, { month: 'short' })}
            </div>
          </button>
        )
      })}
    </div>
  )
}

export default DateSelectionGrid
