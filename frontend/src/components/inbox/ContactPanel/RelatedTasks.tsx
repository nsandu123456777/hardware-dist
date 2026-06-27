/**
 * RelatedTasks Component
 *
 * Shows tasks linked to a specific conversation.
 * Displays in the contact panel for quick reference.
 */

import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, ExternalLink, ListTodo } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/utils/cn'
import { useConversationTasks } from '@/hooks/api/useActivities'

interface RelatedTasksProps {
  conversationId: string | null
}

export function RelatedTasks({ conversationId }: RelatedTasksProps) {
  const { data: tasks, isLoading } = useConversationTasks(conversationId)

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-3">Loading tasks...</div>
  }

  if (!tasks?.length) {
    return <div className="text-sm text-muted-foreground p-3">No tasks linked to this conversation</div>
  }

  return (
    <div className="space-y-1 p-3">
      <div className="flex items-center gap-2 text-sm font-medium mb-2">
        <ListTodo className="h-4 w-4" />
        <span>Related Tasks</span>
        <span className="text-muted-foreground">({tasks.length})</span>
      </div>
      {tasks.map((task) => (
        <Link
          key={task.id}
          to={`/activities/${task.id}`}
          className="flex items-start gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors group"
        >
          {task.completedAt ? (
            <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
          ) : (
            <Circle className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <div className={cn('text-sm truncate', task.completedAt && 'line-through text-muted-foreground')}>
              {task.subject}
            </div>
            {task.dueDate && !task.completedAt && (
              <div className="text-xs text-muted-foreground">
                Due {formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
              </div>
            )}
            {task.completedAt && (
              <div className="text-xs text-muted-foreground">
                Completed {formatDistanceToNow(new Date(task.completedAt), { addSuffix: true })}
              </div>
            )}
          </div>
          <ExternalLink className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
        </Link>
      ))}
    </div>
  )
}
