import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface DroppableStageProps {
  /** Unique identifier for the droppable stage */
  stageId: string
  /** Array of item IDs for sortable context */
  itemIds: string[]
  /** Child elements (usually cards) */
  children: ReactNode
  /** Additional className for the container */
  className?: string
}

/**
 * A reusable droppable stage component for Kanban columns.
 * Provides both drop zone and sortable context for drag-and-drop functionality.
 */
export function DroppableStage({ stageId, itemIds, children, className }: DroppableStageProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stageId })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex-1 space-y-2 p-2 overflow-y-auto rounded-lg bg-muted/30 transition-colors',
        isOver && 'bg-muted/50',
        className
      )}
    >
      <SortableContext id={stageId} items={itemIds} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </div>
  )
}
