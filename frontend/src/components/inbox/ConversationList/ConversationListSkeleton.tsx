/**
 * ConversationListSkeleton Component
 *
 * Skeleton placeholder matching ConversationListItem layout.
 * Used during loading states for smooth UX without layout shift.
 */

import { Skeleton } from '@/components/ui/skeleton'

interface ConversationListSkeletonProps {
  /** Number of skeleton items to render */
  count?: number
}

export function ConversationListSkeleton({ count = 8 }: ConversationListSkeletonProps) {
  return (
    <div className="flex flex-col">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex gap-3 border-b px-3 py-3">
          {/* Avatar */}
          <Skeleton className="h-9 w-9 rounded-full shrink-0" />

          <div className="flex-1 min-w-0 space-y-2">
            {/* Row 1: Name and timestamp */}
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-16" />
            </div>

            {/* Row 2: Channel source */}
            <Skeleton className="h-3 w-24" />

            {/* Row 3: Message preview */}
            <Skeleton className="h-4 w-full" />

            {/* Row 4: Company/tags and badges */}
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-8 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
