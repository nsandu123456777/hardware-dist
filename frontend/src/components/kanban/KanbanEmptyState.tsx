import { cn } from '@/utils/cn'

interface KanbanEmptyStateProps {
  /** Message to display when the column is empty */
  message?: string
  /** Additional className for the container */
  className?: string
}

/**
 * Empty state placeholder for Kanban columns with no items.
 * Displays a dashed border container with a message.
 */
export function KanbanEmptyState({ message = 'No items in this stage', className }: KanbanEmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-lg border-2 border-dashed border-muted-foreground/20 p-4 text-center text-xs text-muted-foreground',
        className
      )}
    >
      {message}
    </div>
  )
}
