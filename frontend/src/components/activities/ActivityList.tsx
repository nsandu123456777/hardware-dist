import { Link } from 'react-router-dom'
import { MoreHorizontal, MessageSquare, Clock, CheckCircle2, Circle, ExternalLink, Repeat } from 'lucide-react'
import { format, parseISO, isPast, isToday, isTomorrow } from 'date-fns'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import type { Activity } from '@/types/api'
import { activityIcons, priorityColors, priorityLabels } from './types'

function formatDueDate(dueDate: string | null | undefined): string {
  if (!dueDate) return ''
  const date = parseISO(dueDate)
  if (isToday(date)) return `Today, ${format(date, 'h:mm a')}`
  if (isTomorrow(date)) return `Tomorrow, ${format(date, 'h:mm a')}`
  return format(date, 'MMM d, yyyy h:mm a')
}

function isOverdue(dueDate: string | null | undefined, completedAt: string | null | undefined): boolean {
  if (!dueDate || completedAt) return false
  return isPast(parseISO(dueDate))
}

interface ActivityListProps {
  activities: Activity[]
  onActivityClick: (activity: Activity) => void
  onEdit: (activity: Activity) => void
  onDelete: (id: string) => void
  onToggleComplete: (activity: Activity) => void
  isCompletePending?: boolean
}

export function ActivityList({
  activities,
  onActivityClick,
  onEdit,
  onDelete,
  onToggleComplete,
  isCompletePending,
}: ActivityListProps) {
  return (
    <div className="space-y-1.5">
      {activities.map((activity) => {
        const Icon = activityIcons[activity.type] || MessageSquare
        const overdue = isOverdue(activity.dueDate, activity.completedAt)
        return (
          <div
            key={activity.id}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 cursor-pointer',
              activity.completedAt && 'opacity-60',
              overdue && !activity.completedAt && 'border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20'
            )}
            onClick={() => onActivityClick(activity)}
          >
            {/* Complete Toggle (only for tasks) */}
            {activity.type === 'task' ? (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleComplete(activity)
                }}
                className="mt-0.5 shrink-0"
                disabled={isCompletePending}
              >
                {activity.completedAt ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <Circle
                    className={cn(
                      'h-4 w-4',
                      activity.priority ? priorityColors[activity.priority] : 'text-muted-foreground'
                    )}
                  />
                )}
              </button>
            ) : (
              <div className="h-4 w-4" />
            )}

            {/* Activity Icon */}
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <Icon className="h-4 w-4 text-muted-foreground" />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className={cn('text-sm font-medium', activity.completedAt && 'line-through')}>
                      {activity.subject}
                    </p>
                    {activity.priority && (
                      <Badge variant="outline" className={cn('text-xs', priorityColors[activity.priority])}>
                        {priorityLabels[activity.priority]}
                      </Badge>
                    )}
                    {activity.isRecurring && (
                      <Badge
                        variant="outline"
                        className="text-xs text-blue-600 border-blue-200 bg-blue-50/50 dark:bg-blue-900/30 gap-1"
                      >
                        <Repeat className="h-3 w-3" />
                      </Badge>
                    )}
                    {overdue && (
                      <Badge variant="destructive" className="text-xs">
                        Overdue
                      </Badge>
                    )}
                  </div>
                  {activity.description && (
                    <p className="text-xs text-muted-foreground line-clamp-1">{activity.description}</p>
                  )}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => e.stopPropagation()}>
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(activity)}>Edit</DropdownMenuItem>
                    {activity.type === 'task' && !activity.completedAt && (
                      <DropdownMenuItem onClick={() => onToggleComplete(activity)}>Mark Complete</DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive" onClick={() => onDelete(activity.id)}>
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Meta */}
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {activity.contact && (
                  <Link
                    to={`/contacts/${activity.contact.id}`}
                    className="flex items-center gap-1 hover:text-primary"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="bg-primary/10 text-primary text-[10px]">
                        {activity.contact.firstName[0]}
                        {activity.contact.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    {activity.contact.firstName} {activity.contact.lastName}
                  </Link>
                )}
                {activity.company && (
                  <Link
                    to={`/companies/${activity.company.id}`}
                    className="hover:text-primary"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {activity.company.name}
                  </Link>
                )}
                {activity.conversationId && (
                  <Link
                    to={`/inbox?conversationId=${activity.conversationId}`}
                    className="flex items-center gap-1 hover:text-primary"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    View conversation
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
                {activity.dueDate && (
                  <div className={cn('flex items-center gap-1', overdue && 'text-red-500')}>
                    <Clock className="h-3.5 w-3.5" />
                    {formatDueDate(activity.dueDate)}
                  </div>
                )}
                <span>
                  Assigned to{' '}
                  {activity.assignedTo
                    ? `${activity.assignedTo.firstName} ${activity.assignedTo.lastName}`
                    : `${activity.owner.firstName} ${activity.owner.lastName}`}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
