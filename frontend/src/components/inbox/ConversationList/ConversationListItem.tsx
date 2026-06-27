/**
 * ConversationListItem Component
 *
 * Renders a single conversation in the list with avatar, preview, and metadata.
 * Chatwoot-style layout with channel source and reply indicator.
 */

import { CornerDownLeft } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/utils/cn'
import { ChannelIcon } from '../shared/ChannelIcon'
import { IntentBadge } from '../shared/IntentBadge'
import { ConversationTags } from '../Organization/ConversationTags'
import type { Conversation } from '@/hooks/api/useInbox'

interface ConversationListItemProps {
  conversation: Conversation
  isSelected: boolean
  onClick: () => void
  bulkMode?: boolean
  isChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

export function ConversationListItem({
  conversation,
  isSelected,
  onClick,
  bulkMode = false,
  isChecked = false,
  onCheckedChange,
}: ConversationListItemProps) {
  const getContactName = () => {
    if (conversation.contact) {
      return `${conversation.contact.firstName} ${conversation.contact.lastName}`
    }
    if (conversation.senderName) {
      return conversation.senderName
    }
    if (conversation.senderEmail) {
      return conversation.senderEmail.split('@')[0]
    }
    return 'Unknown Sender'
  }

  const getContactInitials = () => {
    const name = getContactName()
    return (
      name
        .split(' ')
        .map((n) => n?.[0] || '')
        .join('')
        .slice(0, 2) || '?'
    )
  }

  const getContactCompany = () => {
    return conversation.contact?.company?.name || ''
  }

  const getLastMessage = () => {
    const messages = conversation.messages
    if (!messages || messages.length === 0) {
      return null
    }
    return messages[messages.length - 1]
  }

  const getLastMessagePreview = () => {
    const lastMessage = getLastMessage()
    if (!lastMessage) return 'No messages yet'
    const content = lastMessage.content || ''
    // Strip HTML tags for preview
    const textContent = content.replace(/<[^>]*>/g, '').trim()
    return textContent.length > 80 ? textContent.substring(0, 80) + '...' : textContent
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    return date.toLocaleDateString('en-ZA', { month: 'short', day: 'numeric' })
  }

  const isUnread = conversation.unreadCount > 0
  const lastMessage = getLastMessage()
  const isLastMessageOutbound = lastMessage?.direction === 'outbound'

  return (
    <div
      id={`conversation-${conversation.id}`}
      data-conversation-id={conversation.id}
      onClick={onClick}
      className={cn(
        'flex cursor-pointer gap-3 border-b px-3 py-3 transition-colors hover:bg-muted/50',
        isSelected && 'bg-muted border-l-2 border-l-primary',
        isUnread && !isSelected && 'bg-primary/5'
      )}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
    >
      {bulkMode && (
        <Checkbox
          checked={isChecked}
          onCheckedChange={(checked) => {
            onCheckedChange?.(checked === true)
          }}
          onClick={(e) => e.stopPropagation()}
          className="mr-2 mt-1"
        />
      )}
      <Avatar className="h-9 w-9 shrink-0">
        <AvatarFallback
          className={cn('text-xs font-medium', isUnread ? 'bg-primary text-primary-foreground' : 'bg-muted')}
        >
          {getContactInitials()}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        {/* Row 1: Name and timestamp */}
        <div className="flex items-center justify-between gap-2">
          <p className={cn('font-medium text-sm truncate', isUnread && 'font-semibold')}>{getContactName()}</p>
          <div className="flex items-center gap-1.5 shrink-0">
            <ChannelIcon channel={conversation.channel} className="h-3.5 w-3.5" />
            <span className="text-xs text-muted-foreground">{formatDate(conversation.lastMessageAt)}</span>
          </div>
        </div>

        {/* Row 2: Email connection name (only for email channel) */}
        {conversation.channel === 'email' && conversation.emailConnection?.name && (
          <p className="text-xs text-muted-foreground">{conversation.emailConnection.name}</p>
        )}

        {/* Row 3: Message preview with reply indicator */}
        <div className="flex items-start gap-1 mt-0.5">
          {isLastMessageOutbound && <CornerDownLeft className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />}
          <p className={cn('text-sm text-muted-foreground truncate', isUnread && 'text-foreground')}>
            {conversation.subject ? `${conversation.subject} - ` : ''}
            {getLastMessagePreview()}
          </p>
        </div>

        {/* Row 4: Company, tags, and badges */}
        <div className="mt-1 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            {getContactCompany() && (
              <span className="text-xs text-muted-foreground truncate">{getContactCompany()}</span>
            )}
            <ConversationTags tags={conversation.tags} />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {/* AI Intent badge */}
            {conversation.automotiveContext?.inquiryType && (
              <IntentBadge
                intent={conversation.automotiveContext.inquiryType}
                confidence={conversation.automotiveContext.confidence}
              />
            )}
            {/* Status badge */}
            {conversation.status !== 'open' && (
              <Badge
                variant="secondary"
                className={cn(
                  'h-5 px-1.5 text-[10px] font-medium capitalize',
                  conversation.status === 'pending' &&
                    'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
                  conversation.status === 'closed' &&
                    'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
                  conversation.status === 'archived' && 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                )}
              >
                {conversation.status}
              </Badge>
            )}
            {/* Unread badge */}
            {isUnread && (
              <Badge variant="default" className="h-5 min-w-[20px] px-1.5 text-[10px] justify-center">
                {conversation.unreadCount}
              </Badge>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
