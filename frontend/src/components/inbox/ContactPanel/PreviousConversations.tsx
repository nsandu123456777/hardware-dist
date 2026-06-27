import { formatDistanceToNow } from 'date-fns'
import { useContactConversations } from '@/hooks/api/useContactConversations'
import { getChannelConfig } from './channelConfig'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'

interface PreviousConversationsProps {
  contactId: string
  currentConversationId?: string
  maxHeight?: string
  onConversationClick?: (conversationId: string) => void
}

export function PreviousConversations({
  contactId,
  currentConversationId,
  maxHeight = '250px',
  onConversationClick,
}: PreviousConversationsProps) {
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useContactConversations(contactId, {
    limit: 15,
  })

  const conversations = data?.pages.flatMap((page) => page.conversations) ?? []

  if (isLoading) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Previous Conversations</h3>
        </div>
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    )
  }

  if (conversations.length === 0) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Previous Conversations</h3>
          <Badge variant="secondary" className="h-5 px-1.5">
            0
          </Badge>
        </div>
        <div className="text-sm text-muted-foreground text-center py-8">No previous conversations</div>
      </div>
    )
  }

  const totalCount = data?.pages[0]?.total ?? 0

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">Previous Conversations</h3>
        <Badge variant="secondary" className="h-5 px-1.5">
          {totalCount}
        </Badge>
      </div>

      <ScrollArea style={{ maxHeight }} className="pr-3">
        <div className="space-y-1">
          {conversations.map((conversation) => {
            const channelConfig = getChannelConfig(conversation.channel)
            const ChannelIcon = channelConfig.icon
            const isOpen = conversation.status === 'open'

            return (
              <button
                key={conversation.id}
                onClick={() => onConversationClick?.(conversation.id)}
                className={cn(
                  'w-full text-left p-2 rounded-md hover:bg-muted transition-colors',
                  'flex items-start gap-3',
                  conversation.id === currentConversationId && 'bg-muted'
                )}
              >
                {/* Channel icon */}
                <div className={cn('mt-0.5', channelConfig.color)}>
                  <ChannelIcon className="h-4 w-4" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm truncate flex-1">{conversation.subject || 'No subject'}</span>
                    {conversation.unreadCount > 0 && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                        {conversation.unreadCount}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    {conversation.lastMessagePreview && (
                      <p className="text-xs text-muted-foreground truncate flex-1">{conversation.lastMessagePreview}</p>
                    )}
                    {/* Status indicator */}
                    <div className="flex items-center gap-1">
                      <div className={cn('h-1.5 w-1.5 rounded-full', isOpen ? 'bg-green-500' : 'bg-gray-400')} />
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {conversation.lastMessageAt
                          ? formatDistanceToNow(new Date(conversation.lastMessageAt), {
                              addSuffix: true,
                            })
                          : 'No messages'}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Load more button */}
        {hasNextPage && (
          <div className="mt-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? 'Loading...' : 'Load more'}
            </Button>
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
