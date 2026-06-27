import { CheckSquare, Mail, PhoneCall, Video, MessageSquare } from 'lucide-react'
import type { ActivityType, Priority, Activity } from '@/types/api'
import { DAYS_OF_WEEK } from '@/types/api'

// Activity icons - Lucide component references
export const activityIcons: Record<ActivityType, React.ElementType> = {
  task: CheckSquare,
  email: Mail,
  call: PhoneCall,
  meeting: Video,
  note: MessageSquare,
}

// Activity colors - hex values for dynamic styling
export const activityColors: Record<ActivityType, string> = {
  task: '#ef4444',
  call: '#22c55e',
  meeting: '#8b5cf6',
  email: '#06b6d4',
  note: '#f59e0b',
}

// Activity labels
export const activityLabels: Record<ActivityType, string> = {
  task: 'Task',
  call: 'Call',
  meeting: 'Meeting',
  email: 'Email',
  note: 'Note',
}

// Priority text colors (Tailwind classes)
export const priorityColors: Record<Priority, string> = {
  low: 'text-green-500',
  medium: 'text-yellow-500',
  high: 'text-red-500',
  urgent: 'text-purple-500',
}

// Priority labels
export const priorityLabels: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

// Priority badge variants for UI components
export const priorityBadgeVariants: Record<Priority, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  low: 'secondary',
  medium: 'outline',
  high: 'default',
  urgent: 'destructive',
}

// Generate human-readable recurrence description
export function getRecurrenceDescription(activity: Activity): string {
  const frequency = activity.recurrenceFrequency
  if (frequency === 'none' || !frequency) return ''

  switch (frequency) {
    case 'daily':
      return 'Repeats every day'
    case 'weekly': {
      const dayName = DAYS_OF_WEEK.find((d) => d.value === activity.recurrenceDayOfWeek)?.label || 'day'
      return `Repeats every ${dayName}`
    }
    case 'monthly': {
      const day = activity.recurrenceDayOfMonth || 1
      const suffix = getOrdinalSuffix(day)
      return `Repeats on the ${day}${suffix} of every month`
    }
    case 'custom': {
      if (!activity.recurrenceInterval || !activity.recurrenceUnit) return 'Recurring'
      const plural = activity.recurrenceInterval > 1 ? 's' : ''
      const unit = activity.recurrenceUnit.replace(/s$/, '')
      return `Repeats every ${activity.recurrenceInterval} ${unit}${plural}`
    }
    default:
      return 'Recurring'
  }
}

// Helper for ordinal suffixes (1st, 2nd, 3rd, etc.)
function getOrdinalSuffix(day: number): string {
  if (day >= 11 && day <= 13) return 'th'
  switch (day % 10) {
    case 1:
      return 'st'
    case 2:
      return 'nd'
    case 3:
      return 'rd'
    default:
      return 'th'
  }
}

// Activity type filter
export type ActivityTypeFilter = ActivityType | 'all'

// Activity status filter
export type ActivityStatusFilter = 'all' | 'pending' | 'completed' | 'overdue'

// Activity view mode
export type ActivityViewMode = 'list' | 'calendar'

// Activity owner filter (role-based)
export type ActivityOwnerFilter = 'my_tasks' | 'delegated' | 'all'
