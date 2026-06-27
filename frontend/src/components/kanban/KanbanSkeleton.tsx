import { Skeleton } from '@/components/ui/skeleton'

interface KanbanSkeletonProps {
  /** Number of columns to display */
  columnCount?: number
  /** Number of card skeletons per column */
  cardsPerColumn?: number
}

/**
 * Loading skeleton for Kanban board view.
 * Displays placeholder columns with card skeletons.
 */
export function KanbanSkeleton({ columnCount = 5, cardsPerColumn = 3 }: KanbanSkeletonProps) {
  return (
    <div className="flex gap-4 h-[calc(100vh-12rem)] pb-4">
      {Array.from({ length: columnCount }).map((_, colIndex) => (
        <div key={colIndex} className="flex flex-col w-72 shrink-0">
          {/* Column header skeleton */}
          <div className="flex items-center gap-2 px-1 pb-2">
            <Skeleton className="h-1.5 w-1.5 rounded-full" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-4" />
          </div>
          {/* Cards container skeleton */}
          <div className="flex-1 space-y-2 p-2 rounded-lg bg-muted/30">
            {Array.from({ length: cardsPerColumn }).map((_, cardIndex) => (
              <Skeleton key={cardIndex} className="h-28 w-full rounded-lg" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
