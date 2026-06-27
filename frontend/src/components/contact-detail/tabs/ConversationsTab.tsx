import { Link, useNavigate } from 'react-router-dom'
import { MessageSquare, Mail, Smartphone, MessageCircle, Loader2 } from 'lucide-react'
import { format, parseISO, formatDistanceToNow } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useConversations, type ConversationChannel, type ConversationStatus } from '@/hooks/api/useInbox'

interface ConversationsTabProps {
  contactId: string
}

const channelConfig: Record<ConversationChannel, { icon: React.ElementType; label: string }> = {
  email: { icon: Mail, label: 'Email' },
  sms: { icon: Smartphone, label: 'SMS' },
  whatsapp: { icon: MessageCircle, label: 'WhatsApp' },
  chat: { icon: MessageSquare, label: 'Chat' },
  instagram: { icon: MessageCircle, label: 'Instagram' },
  facebook: { icon: MessageCircle, label: 'Facebook' },
  telegram: { icon: MessageCircle, label: 'Telegram' },
}

const statusColors: Record<ConversationStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  open: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  closed: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400',
  archived: 'bg-gray-100 text-gray-500 dark:bg-gray-900/30 dark:text-gray-500',
}

/**
 * ConversationsTab
 *
 * Displays conversation history for a contact (automotive).
 */
export function ConversationsTab({ contactId }: ConversationsTabProps) {
  const navigate = useNavigate()
  const { data, isLoading } = useConversations({ contactId, limit: 50 })

  const conversations = data?.conversations || []

  const handleConversationClick = (conversationId: string) => {
    navigate(`/inbox?conversationId=${conversationId}`)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <MessageSquare className="h-10 w-10 text-muted-foreground/50 mb-3" />
        <h3 className="text-sm font-medium">No conversations</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Previous conversations with this customer will appear here
        </p>
        <Button size="sm" variant="outline" asChild>
          <Link to="/inbox">Go to Inbox</Link>
        </Button>
      </div>
    )
  }

  // Group by status
  const openConversations = conversations.filter((c) => c.status === 'open' || c.status === 'pending')
  const closedConversations = conversations.filter((c) => c.status === 'closed' || c.status === 'archived')

  return (
    <div className="p-4 space-y-6">
      {/* Open Conversations */}
      {openConversations.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Active Conversations ({openConversations.length})
          </h3>
          <div className="space-y-2">
            {openConversations.map((conversation) => {
              const channelInfo = channelConfig[conversation.channel] || channelConfig.email
              const ChannelIcon = channelInfo.icon

              return (
                <button
                  key={conversation.id}
                  onClick={() => handleConversationClick(conversation.id)}
                  className="w-full text-left p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                      <ChannelIcon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {conversation.subject || `${channelInfo.label} conversation`}
                          </p>
                          {conversation.lastMessageAt && (
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(parseISO(conversation.lastMessageAt), {
                                addSuffix: true,
                              })}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {conversation.unreadCount > 0 && (
                            <Badge variant="destructive" className="text-[10px] h-5 min-w-[20px] justify-center">
                              {conversation.unreadCount}
                            </Badge>
                          )}
                          <Badge className={cn('text-[10px] capitalize', statusColors[conversation.status])}>
                            {conversation.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Closed Conversations */}
      {closedConversations.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Previous Conversations ({closedConversations.length})
          </h3>
          <div className="space-y-2">
            {closedConversations.map((conversation) => {
              const channelInfo = channelConfig[conversation.channel] || channelConfig.email
              const ChannelIcon = channelInfo.icon

              return (
                <button
                  key={conversation.id}
                  onClick={() => handleConversationClick(conversation.id)}
                  className="w-full text-left p-3 rounded-lg border hover:bg-muted/50 transition-colors opacity-75 hover:opacity-100"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                      <ChannelIcon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {conversation.subject || `${channelInfo.label} conversation`}
                          </p>
                          {conversation.lastMessageAt && (
                            <p className="text-xs text-muted-foreground">
                              {format(parseISO(conversation.lastMessageAt), 'MMM d, yyyy')}
                            </p>
                          )}
                        </div>
                        <Badge className={cn('text-[10px] capitalize', statusColors[conversation.status])}>
                          {conversation.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
