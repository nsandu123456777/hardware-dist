/**
 * ActivityTab.tsx - Contact Activity Timeline Tab
 *
 * This component displays a complete timeline of all activities
 * associated with a contact. Activities include notes, emails,
 * calls, tasks, and meetings.
 *
 * Features:
 * - Chronological timeline grouped by date
 * - Visual differentiation by activity type (icons and colors)
 * - Sticky date headers for easy navigation
 * - Add activity dropdown with all activity types
 * - Task-specific details (due date, completion status)
 *
 * Timeline layout:
 * - Activities are grouped by date (most recent first)
 * - Each day has a sticky header with the full date
 * - A vertical line connects activities within a day
 * - Colored dots on the timeline indicate activity type
 *
 * This component is used in the contact detail page's Activity tab
 * to provide a comprehensive history of all interactions.
 *
 * @module ActivityTab
 */

import { MessageSquare, Mail, PhoneCall, Video, CheckSquare, Loader2, Plus } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { Activity, ActivityType } from '@/types/api'

/**
 * Configuration for each activity type
 *
 * Maps activity types to their visual representation:
 * - icon: The Lucide icon component to display
 * - label: Human-readable name for the activity type
 * - color: Tailwind classes for background and text color
 *
 * Includes dark mode variants for all colors.
 */
const activityConfig: Record<ActivityType, { icon: React.ElementType; label: string; color: string }> = {
  note: {
    icon: MessageSquare,
    label: 'Note',
    color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  },
  email: {
    icon: Mail,
    label: 'Email',
    color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  },
  call: {
    icon: PhoneCall,
    label: 'Call',
    color: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  },
  task: {
    icon: CheckSquare,
    label: 'Task',
    color: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
  },
  meeting: { icon: Video, label: 'Meeting', color: 'bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400' },
}

/**
 * Props for the ActivityTab component
 *
 * @property activities - Array of all activities for the contact
 * @property isLoading - Whether activities are still loading
 * @property onAddActivity - Callback to open add activity dialog with a specific type
 */
interface ActivityTabProps {
  activities: Activity[]
  isLoading: boolean
  onAddActivity: (type: ActivityType) => void
}

/**
 * ActivityTab - Full activity timeline for a contact
 *
 * Displays a chronological timeline of all interactions with a contact.
 * Activities are grouped by date with sticky headers for easy navigation
 * through long histories.
 *
 * Visual design:
 * - Vertical timeline line on the left
 * - Colored dots for each activity type
 * - Cards with subject, description, and metadata
 * - Owner avatar for each activity
 *
 * States handled:
 * - Loading: Shows spinner
 * - Empty: Shows empty state with CTA to add first activity
 * - Populated: Shows grouped timeline
 */
export function ActivityTab({ activities, isLoading, onAddActivity }: ActivityTabProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <MessageSquare className="h-10 w-10 text-muted-foreground/50 mb-3" />
        <h3 className="text-sm font-medium">No activity yet</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">Start tracking interactions with this contact</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Add Activity
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => onAddActivity('note')}>
              <MessageSquare className="h-3.5 w-3.5 mr-2" />
              Note
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('task')}>
              <CheckSquare className="h-3.5 w-3.5 mr-2" />
              Task
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('call')}>
              <PhoneCall className="h-3.5 w-3.5 mr-2" />
              Call
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('email')}>
              <Mail className="h-3.5 w-3.5 mr-2" />
              Email
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('meeting')}>
              <Video className="h-3.5 w-3.5 mr-2" />
              Meeting
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  // =========================================================================
  // GROUP ACTIVITIES BY DATE
  // =========================================================================
  // Creates an object where keys are dates (YYYY-MM-DD) and values are
  // arrays of activities that occurred on that date.
  // This allows us to render date headers and group related activities.
  const groupedActivities = activities.reduce(
    (groups, activity) => {
      const date = format(parseISO(activity.createdAt), 'yyyy-MM-dd')
      if (!groups[date]) {
        groups[date] = []
      }
      groups[date].push(activity)
      return groups
    },
    {} as Record<string, Activity[]>
  )

  // Sort dates in reverse chronological order (most recent first)
  const sortedDates = Object.keys(groupedActivities).sort((a, b) => b.localeCompare(a))

  return (
    <div className="p-4">
      {/* =====================================================================
          ADD ACTIVITY BUTTON
          Dropdown menu with all activity type options
          ===================================================================== */}
      <div className="flex justify-end mb-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Add Activity
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onAddActivity('note')}>
              <MessageSquare className="h-3.5 w-3.5 mr-2" />
              Note
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('task')}>
              <CheckSquare className="h-3.5 w-3.5 mr-2" />
              Task
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('call')}>
              <PhoneCall className="h-3.5 w-3.5 mr-2" />
              Call
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('email')}>
              <Mail className="h-3.5 w-3.5 mr-2" />
              Email
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onAddActivity('meeting')}>
              <Video className="h-3.5 w-3.5 mr-2" />
              Meeting
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* =====================================================================
          ACTIVITY TIMELINE
          Grouped by date with vertical connecting line
          ===================================================================== */}
      <div className="space-y-6">
        {sortedDates.map((date) => (
          <div key={date}>
            {/* Date Header - Sticky for easy navigation when scrolling */}
            <div className="sticky top-0 bg-background/95 backdrop-blur-sm z-10 py-2">
              <p className="text-xs font-medium text-muted-foreground">
                {format(parseISO(date), 'EEEE, MMMM d, yyyy')}
              </p>
            </div>

            {/* Activities for this date - Connected by vertical line */}
            <div className="space-y-3 pl-4 border-l-2 border-muted ml-2">
              {groupedActivities[date].map((activity) => {
                // Get icon and color config for this activity type
                const config = activityConfig[activity.type] || activityConfig.note
                const Icon = config.icon

                return (
                  <div key={activity.id} className="relative pl-6 -ml-[9px]">
                    {/* Timeline dot - Colored circle on the timeline line */}
                    <div
                      className={cn(
                        'absolute left-0 top-1.5 h-4 w-4 rounded-full flex items-center justify-center',
                        config.color
                      )}
                    >
                      <Icon className="h-2.5 w-2.5" />
                    </div>

                    <div className="rounded-lg border p-3 hover:bg-muted/30 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="secondary" className="text-[10px]">
                              {config.label}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {format(parseISO(activity.createdAt), 'h:mm a')}
                            </span>
                          </div>
                          <p className="text-sm font-medium mt-1">{activity.subject}</p>
                          {activity.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-3">{activity.description}</p>
                          )}
                          {activity.type === 'task' && activity.dueDate && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Due: {format(parseISO(activity.dueDate), 'MMM d, yyyy')}
                              {activity.completedAt && (
                                <span className="text-green-600 ml-2">
                                  Completed {format(parseISO(activity.completedAt), 'MMM d')}
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                        <Avatar className="h-6 w-6 shrink-0">
                          <AvatarFallback className="text-[9px] bg-muted">
                            {activity.owner.firstName[0]}
                            {activity.owner.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
