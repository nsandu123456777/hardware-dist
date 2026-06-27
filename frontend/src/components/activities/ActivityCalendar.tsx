import { useState, useMemo } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  CalendarDays,
  CheckSquare,
  PhoneCall,
  Video,
  Mail,
  MessageSquare,
  Car,
  Repeat,
} from 'lucide-react'
import { addDays, addWeeks, addMonths, setDay, setDate, startOfDay, isAfter, isBefore, isEqual } from 'date-fns'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import type { Activity, ActivityType } from '@/types/api'
import type { TestDrive } from '@/types/test-drive'

/** Unified calendar item — either an activity or a test drive */
export interface CalendarItem {
  id: string
  kind: 'activity' | 'test_drive'
  label: string
  dateStr: string
  color: string
  statusDot: string
  icon: React.ElementType
  strikethrough: boolean
  original: Activity | TestDrive
  isProjected?: boolean // For recurring tasks - shows future occurrences that don't exist yet
  isRecurring?: boolean
}

interface ActivityCalendarProps {
  activities: Activity[]
  testDrives?: TestDrive[]
  isLoading: boolean
  onActivityClick: (activity: Activity) => void
  onTestDriveClick?: (testDrive: TestDrive) => void
  onDateChange?: (startDate: Date, endDate: Date) => void
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function getActivityIcon(type: ActivityType) {
  switch (type) {
    case 'task':
      return CheckSquare
    case 'call':
      return PhoneCall
    case 'meeting':
      return Video
    case 'email':
      return Mail
    case 'note':
      return MessageSquare
    default:
      return CheckSquare
  }
}

function getActivityColor(type: ActivityType): string {
  switch (type) {
    case 'task':
      return '#ef4444'
    case 'call':
      return '#22c55e'
    case 'meeting':
      return '#8b5cf6'
    case 'email':
      return '#06b6d4'
    case 'note':
      return '#f59e0b'
    default:
      return '#6b7280'
  }
}

function getStatusIndicator(activity: Activity): string {
  if (activity.completedAt) return 'bg-green-500'
  if (activity.dueDate && new Date(activity.dueDate) < new Date()) return 'bg-red-500'
  return 'bg-yellow-500'
}

function testDriveStatusDot(status: string): string {
  if (status === 'COMPLETED') return 'bg-green-500'
  if (status === 'CANCELLED' || status === 'NO_SHOW') return 'bg-red-500'
  return 'bg-blue-500'
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('en-ZA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** Convert an Activity into a CalendarItem */
function activityToCalendarItem(activity: Activity, overrideDate?: Date, isProjected?: boolean): CalendarItem {
  const dateStr = overrideDate
    ? overrideDate.toISOString()
    : activity.dueDate || activity.meetingStartTime || activity.createdAt

  return {
    id: isProjected ? `${activity.id}-proj-${overrideDate?.getTime()}` : activity.id,
    kind: 'activity',
    label: activity.subject,
    dateStr,
    color: getActivityColor(activity.type),
    statusDot: isProjected ? 'bg-blue-400' : getStatusIndicator(activity),
    icon: getActivityIcon(activity.type),
    strikethrough: !!activity.completedAt && !isProjected,
    original: activity,
    isProjected: isProjected || false,
    isRecurring: activity.isRecurring,
  }
}

/**
 * Generate projected future occurrences for a recurring activity
 * Returns dates within the given range where the activity would repeat
 */
function generateProjectedOccurrences(activity: Activity, rangeStart: Date, rangeEnd: Date): Date[] {
  if (!activity.isRecurring || activity.recurrenceFrequency === 'none') {
    return []
  }

  const projectedDates: Date[] = []
  const baseDate = activity.dueDate ? new Date(activity.dueDate) : null
  if (!baseDate) return []

  const endDate = activity.recurrenceEndDate ? new Date(activity.recurrenceEndDate) : null
  let currentDate = new Date(baseDate)

  // Generate up to 100 occurrences to prevent infinite loops
  for (let i = 0; i < 100; i++) {
    // Calculate next occurrence based on frequency
    switch (activity.recurrenceFrequency) {
      case 'daily':
        currentDate = addDays(currentDate, 1)
        break

      case 'weekly':
        if (activity.recurrenceDayOfWeek !== null && activity.recurrenceDayOfWeek !== undefined) {
          // Move to next week, then set to the specific day
          currentDate = addWeeks(currentDate, 1)
          currentDate = setDay(currentDate, activity.recurrenceDayOfWeek, { weekStartsOn: 0 })
        } else {
          currentDate = addWeeks(currentDate, 1)
        }
        break

      case 'monthly':
        if (activity.recurrenceDayOfMonth !== null && activity.recurrenceDayOfMonth !== undefined) {
          currentDate = addMonths(currentDate, 1)
          // Handle edge case where day doesn't exist in month
          const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate()
          const targetDay = Math.min(activity.recurrenceDayOfMonth, daysInMonth)
          currentDate = setDate(currentDate, targetDay)
        } else {
          currentDate = addMonths(currentDate, 1)
        }
        break

      case 'custom':
        if (activity.recurrenceInterval && activity.recurrenceUnit) {
          switch (activity.recurrenceUnit) {
            case 'days':
              currentDate = addDays(currentDate, activity.recurrenceInterval)
              break
            case 'weeks':
              currentDate = addWeeks(currentDate, activity.recurrenceInterval)
              break
            case 'months':
              currentDate = addMonths(currentDate, activity.recurrenceInterval)
              break
          }
        } else {
          return projectedDates // Invalid custom config
        }
        break

      default:
        return projectedDates
    }

    // Check if we've passed the end date
    if (endDate && isAfter(currentDate, endDate)) {
      break
    }

    // Check if we've gone past the visible range
    if (isAfter(currentDate, rangeEnd)) {
      break
    }

    // Add to projections if within visible range (preserve original time)
    if (
      (isAfter(currentDate, rangeStart) || isEqual(currentDate, rangeStart)) &&
      (isBefore(currentDate, rangeEnd) || isEqual(currentDate, rangeEnd))
    ) {
      projectedDates.push(new Date(currentDate))
    }
  }

  return projectedDates
}

/** Convert a TestDrive into a CalendarItem */
function testDriveToCalendarItem(td: TestDrive): CalendarItem {
  const vehicleName = td.vehicle ? `${td.vehicle.make} ${td.vehicle.model}` : 'Test Drive'
  return {
    id: td.id,
    kind: 'test_drive',
    label: `${td.guestName} — ${vehicleName}`,
    dateStr: td.startTime,
    color: '#3b82f6', // blue-500
    statusDot: testDriveStatusDot(td.status),
    icon: Car,
    strikethrough: td.status === 'CANCELLED',
    original: td,
  }
}

interface ItemsByDate {
  [dateKey: string]: CalendarItem[]
}

export function ActivityCalendar({
  activities,
  testDrives = [],
  isLoading,
  onActivityClick,
  onTestDriveClick,
  onDateChange,
}: ActivityCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date())

  // Generate calendar days for the current month view
  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()

    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    const days: { date: Date; isCurrentMonth: boolean }[] = []

    // Add days from previous month to fill the first week
    const firstDayOfWeek = firstDay.getDay()
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const date = new Date(year, month, -i)
      days.push({ date, isCurrentMonth: false })
    }

    // Add days of current month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push({ date: new Date(year, month, i), isCurrentMonth: true })
    }

    // Add days from next month to complete 6-week grid (42 days)
    const remainingDays = 42 - days.length
    for (let i = 1; i <= remainingDays; i++) {
      const date = new Date(year, month + 1, i)
      days.push({ date, isCurrentMonth: false })
    }

    return days
  }, [currentDate])

  // Group activities + test drives by date key (YYYY-MM-DD)
  const itemsByDate: ItemsByDate = useMemo(() => {
    const groups: ItemsByDate = {}

    const addItem = (item: CalendarItem) => {
      if (!item.dateStr) return
      const date = new Date(item.dateStr)
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      if (!groups[key]) groups[key] = []
      groups[key].push(item)
    }

    // Get visible date range from calendarDays
    const rangeStart = calendarDays.length > 0 ? startOfDay(calendarDays[0].date) : new Date()
    const rangeEnd = calendarDays.length > 0 ? startOfDay(calendarDays[calendarDays.length - 1].date) : new Date()

    activities.forEach((a) => {
      // Add the actual activity
      addItem(activityToCalendarItem(a))

      // Generate and add projected occurrences for recurring activities
      if (a.isRecurring && !a.completedAt) {
        const projectedDates = generateProjectedOccurrences(a, rangeStart, rangeEnd)
        projectedDates.forEach((projDate) => {
          addItem(activityToCalendarItem(a, projDate, true))
        })
      }
    })

    testDrives.forEach((td) => addItem(testDriveToCalendarItem(td)))

    // Sort items within each day by time, with real items before projected
    Object.keys(groups).forEach((key) => {
      groups[key].sort((a, b) => {
        // Real items first, then projected
        if (a.isProjected !== b.isProjected) {
          return a.isProjected ? 1 : -1
        }
        return new Date(a.dateStr).getTime() - new Date(b.dateStr).getTime()
      })
    })

    return groups
  }, [activities, testDrives, calendarDays])

  // Get items for a specific date
  const getItemsForDate = (date: Date): CalendarItem[] => {
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return itemsByDate[key] || []
  }

  // Check if a date is today
  const isToday = (date: Date): boolean => {
    const today = new Date()
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    )
  }

  // Navigation handlers
  const notifyDateChange = (date: Date) => {
    if (onDateChange) {
      const year = date.getFullYear()
      const month = date.getMonth()
      const startDate = new Date(year, month, 1)
      startDate.setDate(startDate.getDate() - startDate.getDay())
      const endDate = new Date(year, month + 1, 0)
      endDate.setDate(endDate.getDate() + (6 - endDate.getDay()))
      onDateChange(startDate, endDate)
    }
  }

  const goToPreviousMonth = () => {
    const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1)
    setCurrentDate(newDate)
    notifyDateChange(newDate)
  }

  const goToNextMonth = () => {
    const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1)
    setCurrentDate(newDate)
    notifyDateChange(newDate)
  }

  const goToToday = () => {
    const newDate = new Date()
    setCurrentDate(newDate)
    notifyDateChange(newDate)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-semibold">
            {MONTH_NAMES[currentDate.getMonth()]} {currentDate.getFullYear()}
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" onClick={goToPreviousMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={goToToday}>
              Today
            </Button>
            <Button variant="outline" size="icon" onClick={goToNextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-green-500" />
              <span>Done</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-yellow-500" />
              <span>Pending</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-red-500" />
              <span>Overdue</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-blue-500" />
              <span>Test Drive</span>
            </div>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 grid grid-cols-7 gap-1 bg-muted/30 rounded-lg overflow-hidden p-1">
        {/* Day Headers */}
        {DAY_NAMES.map((day) => (
          <div key={day} className="bg-muted p-3 text-center text-sm font-semibold text-foreground">
            {day}
          </div>
        ))}

        {/* Calendar Days */}
        {calendarDays.map((day, index) => {
          const dayItems = getItemsForDate(day.date)

          return (
            <div
              key={index}
              className={cn(
                'bg-background min-h-[120px] p-2 rounded-sm transition-colors',
                'hover:bg-accent/5',
                !day.isCurrentMonth && 'bg-muted/30',
                isToday(day.date) && 'ring-2 ring-inset ring-primary'
              )}
            >
              {/* Date Number */}
              <div className="flex items-center justify-between mb-1">
                <span
                  className={cn(
                    'text-sm font-medium w-6 h-6 flex items-center justify-center rounded-full',
                    !day.isCurrentMonth && 'text-muted-foreground',
                    isToday(day.date) && 'bg-primary text-primary-foreground'
                  )}
                >
                  {day.date.getDate()}
                </span>
                {dayItems.length > 0 && <span className="text-xs text-muted-foreground">{dayItems.length}</span>}
              </div>

              {/* Calendar Items (activities + test drives) */}
              <div className="space-y-0.5 overflow-y-auto max-h-[85px]">
                {dayItems.slice(0, 3).map((item) => (
                  <CalendarPill
                    key={item.id}
                    item={item}
                    onClick={() => {
                      if (item.kind === 'activity') {
                        onActivityClick(item.original as Activity)
                      } else if (onTestDriveClick) {
                        onTestDriveClick(item.original as TestDrive)
                      }
                    }}
                  />
                ))}
                {dayItems.length > 3 && (
                  <button
                    className="w-full text-xs text-muted-foreground text-center hover:text-foreground transition-colors"
                    onClick={() => {
                      const item = dayItems[3]
                      if (item.kind === 'activity') {
                        onActivityClick(item.original as Activity)
                      } else if (onTestDriveClick) {
                        onTestDriveClick(item.original as TestDrive)
                      }
                    }}
                  >
                    +{dayItems.length - 3} more
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Empty State */}
      {activities.length === 0 && testDrives.length === 0 && !isLoading && (
        <div className="flex flex-col items-center justify-center py-12">
          <CalendarDays className="h-12 w-12 text-muted-foreground/30" />
          <p className="mt-2 text-sm text-muted-foreground">No activities or test drives this month</p>
        </div>
      )}
    </div>
  )
}

interface CalendarPillProps {
  item: CalendarItem
  onClick: () => void
}

function CalendarPill({ item, onClick }: CalendarPillProps) {
  const Icon = item.icon
  const timeStr = item.dateStr ? formatTime(item.dateStr) : null

  return (
    <button
      className={cn(
        'w-full text-left text-xs rounded-md px-2 py-1.5 truncate cursor-pointer',
        'transition-colors hover:opacity-90',
        'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1',
        item.strikethrough && 'line-through opacity-60',
        item.isProjected && 'border border-dashed opacity-70'
      )}
      style={{
        backgroundColor: `${item.color}${item.isProjected ? '08' : '15'}`,
        color: item.color,
        borderColor: item.isProjected ? item.color : undefined,
      }}
      onClick={onClick}
    >
      <div className="flex items-center gap-1">
        <div className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', item.statusDot)} />
        {timeStr && <span className="truncate font-medium">{timeStr}</span>}
        {item.isRecurring && <Repeat className="h-2.5 w-2.5 flex-shrink-0 opacity-70" />}
        <Icon className="h-3 w-3 flex-shrink-0 opacity-70" />
      </div>
      <div className="truncate pl-2.5">{item.label}</div>
    </button>
  )
}
