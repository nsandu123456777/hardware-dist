/**
 * MessageListSkeleton Component
 *
 * Skeleton placeholder matching MessageBubble layout.
 * Alternates between inbound (left) and outbound (right) for realistic appearance.
 */

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'

interface MessageListSkeletonProps {
  /** Number of skeleton messages to render */
  count?: number
}

export function MessageListSkeleton({ count = 5 }: MessageListSkeletonProps) {
  return (
    <div className="flex flex-col gap-4 p-4">
      {Array.from({ length: count }).map((_, index) => {
        const isOutbound = index % 2 === 1
        return (
          <div key={index} className={cn('flex gap-3', isOutbound && 'flex-row-reverse')}>
            {/* Avatar */}
            <Skeleton className="h-9 w-9 rounded-full shrink-0" />

            {/* Message bubble */}
            <div className={cn('flex flex-col gap-1.5', isOutbound ? 'items-end' : 'items-start')}>
              <Skeleton className={cn('h-16 rounded-2xl', isOutbound ? 'w-48 rounded-tr-md' : 'w-56 rounded-tl-md')} />
              <Skeleton className="h-3 w-12" />
            </div>
          </div>
        )
      })}
    </div>
  )
}
