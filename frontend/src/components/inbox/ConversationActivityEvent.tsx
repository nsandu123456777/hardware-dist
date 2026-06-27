/* eslint-disable react-refresh/only-export-components -- Exports mergeTimeline helper and TimelineItem type alongside component */
/**
 * ConversationActivityEvent Component
 *
 * Renders inline activity events (quote sent, viewed, accepted, etc.)
 * and meeting events (scheduled, cancelled, etc.) within conversation
 * message threads. Displayed as centered pills between messages.
 */

import { Link } from 'react-router-dom'
import {
  Send,
  Eye,
  CheckCircle,
  XCircle,
  MessageSquare,
  FileText,
  Calendar,
  CalendarX,
  CalendarCheck,
  Clock,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/utils/format'
import type { ConversationActivity, QuoteEventType, MeetingStatusType } from '@/hooks/api/useInbox'

interface ConversationActivityEventProps {
  activity: ConversationActivity
}

// Quote event type configuration
const quoteEventConfig: Record<
  QuoteEventType,
  {
    icon: React.ElementType
    bgColor: string
    textColor: string
    label: string
  }
> = {
  sent: {
    icon: Send,
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    textColor: 'text-blue-700 dark:text-blue-300',
    label: 'sent',
  },
  viewed: {
    icon: Eye,
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
    textColor: 'text-purple-700 dark:text-purple-300',
    label: 'viewed',
  },
  accepted: {
    icon: CheckCircle,
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    textColor: 'text-green-700 dark:text-green-300',
    label: 'accepted',
  },
  rejected: {
    icon: XCircle,
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    textColor: 'text-red-700 dark:text-red-300',
    label: 'declined',
  },
  comment: {
    icon: MessageSquare,
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
    textColor: 'text-amber-700 dark:text-amber-300',
    label: 'comment added',
  },
}

// Meeting event type configuration
const meetingEventConfig: Record<
  MeetingStatusType,
  {
    icon: React.ElementType
    bgColor: string
    textColor: string
    label: string
  }
> = {
  scheduled: {
    icon: Calendar,
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    textColor: 'text-green-700 dark:text-green-300',
    label: 'scheduled',
  },
  cancelled: {
    icon: CalendarX,
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    textColor: 'text-red-700 dark:text-red-300',
    label: 'cancelled',
  },
  completed: {
    icon: CalendarCheck,
    bgColor: 'bg-gray-100 dark:bg-gray-800',
    textColor: 'text-gray-700 dark:text-gray-300',
    label: 'completed',
  },
  no_show: {
    icon: Clock,
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
    textColor: 'text-amber-700 dark:text-amber-300',
    label: 'no-show',
  },
}

// Fallback config for unknown event types
const fallbackConfig = {
  icon: FileText,
  bgColor: 'bg-gray-100 dark:bg-gray-800',
  textColor: 'text-gray-700 dark:text-gray-300',
  label: 'event',
}

export function ConversationActivityEvent({ activity }: ConversationActivityEventProps) {
  // Determine which config to use based on activity type
  const getConfig = () => {
    if (activity.type === 'meeting' && activity.meetingStatus) {
      return meetingEventConfig[activity.meetingStatus]
    }
    if (activity.type === 'quote_event' && activity.quoteEventType) {
      return quoteEventConfig[activity.quoteEventType]
    }
    return fallbackConfig
  }

  const config = getConfig()
  const Icon = config.icon

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleTimeString('en-ZA', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatEventDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const isToday = date.toDateString() === now.toDateString()

    if (isToday) {
      return formatTime(dateStr)
    }

    return date.toLocaleDateString('en-ZA', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  // Format meeting time for display
  const formatMeetingTime = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-ZA', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  // Build the event text based on activity type
  const getEventText = () => {
    // Meeting events
    if (activity.type === 'meeting') {
      const meetingTime = activity.meetingStartTime ? ` - ${formatMeetingTime(activity.meetingStartTime)}` : ''
      return `${activity.subject} ${config.label}${meetingTime}`
    }

    // Quote events
    if (activity.quote) {
      const quoteInfo = `Quote ${activity.quote.quoteNumber}`
      const valueInfo =
        activity.quoteEventType === 'accepted' || activity.quoteEventType === 'sent'
          ? ` (${formatCurrency(activity.quote.total, activity.quote.currency)})`
          : ''
      return `${quoteInfo} ${config.label}${valueInfo}`
    }
    return activity.subject || config.label
  }

  return (
    <div className="flex justify-center my-4">
      <div
        className={cn(
          'inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm',
          config.bgColor,
          config.textColor
        )}
      >
        <Icon className="h-4 w-4" />
        <span>{getEventText()}</span>
        <span className="text-xs opacity-70">{formatEventDate(activity.createdAt)}</span>
        {activity.quote && (
          <Link
            to={`/billing/quotes/${activity.quote.id}`}
            className="ml-1 text-xs underline hover:no-underline opacity-80 hover:opacity-100"
          >
            View
          </Link>
        )}
      </div>
    </div>
  )
}

/**
 * Timeline item type for merged messages and activities
 */
export interface TimelineItem {
  id: string
  type: 'message' | 'activity'
  createdAt: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Message type from useInbox varies by channel
  message?: any
  activity?: ConversationActivity
}

/**
 * Merge messages and activities into a sorted timeline
 */
export function mergeTimeline(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Message type varies by channel (email, SMS, WhatsApp)
  messages: { id: string; createdAt: string; [key: string]: any }[] = [],
  activities: ConversationActivity[] = []
): TimelineItem[] {
  const timeline: TimelineItem[] = [
    ...messages.map((message) => ({
      id: message.id,
      type: 'message' as const,
      createdAt: message.createdAt,
      message,
    })),
    ...activities.map((activity) => ({
      id: activity.id,
      type: 'activity' as const,
      createdAt: activity.createdAt,
      activity,
    })),
  ]

  // Sort by createdAt
  timeline.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  return timeline
}
