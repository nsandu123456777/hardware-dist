/**
 * Team Page
 *
 * Internal team channels for Slack-style communication.
 * Three-panel layout: channel list | messages | info panel
 *
 * Includes:
 * - Public channels (# icon)
 * - Private channels (lock icon)
 * - Branch channels (building icon)
 * - Direct messages (1:1 and group chats)
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { PageContainer } from '@/components/layout'
import { cn } from '@/utils/cn'
import { Hash, Lock, Plus, MessageSquare, Loader2, Building2, Users, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useTeamChannels, useTeamChannel, type TeamChannel } from '@/hooks/api/useTeamChannels'
import type { TeamChannelType } from '@/types/team-channels'
import { useDirectConversations, type DirectConversation } from '@/hooks/api/useDirectMessages'
import { useDynamicGroups, useDynamicGroup, type DynamicGroup } from '@/hooks/api/useDynamicGroups'
import { ChannelView, ChannelInfoPanel, CreateChannelDialog, DynamicGroupInfoPanel } from '@/components/team-channels'
import { DirectMessageView } from '@/components/team-channels/DirectMessageView'
import { DynamicGroupView } from '@/components/team-channels/DynamicGroupView'
import { useIsMobile } from '@/hooks/useIsMobile'
import { useAuthStore } from '@/store/auth'

/**
 * Get the appropriate icon for a channel type
 */
function getChannelIcon(channel: TeamChannel): JSX.Element {
  const channelType = channel.channelType as TeamChannelType | undefined

  if (channelType === 'branch') {
    return <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
  }

  if (channelType === 'dynamic') {
    return <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
  }

  if (channel.isPrivate) {
    return <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
  }

  return <Hash className="h-4 w-4 shrink-0 text-muted-foreground" />
}

/**
 * Dynamic Group list item component
 */
interface DynamicGroupListItemProps {
  group: DynamicGroup
  isSelected: boolean
  onClick: () => void
}

function DynamicGroupListItem({ group, isSelected, onClick }: DynamicGroupListItemProps): JSX.Element {
  const isUnread = (group.unreadCount ?? 0) > 0

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
        isSelected && 'bg-accent text-accent-foreground',
        isUnread && !isSelected && 'bg-primary/5'
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className={cn('truncate', isUnread && 'font-semibold')}>{group.name}</span>
      </div>

      {isUnread && (
        <Badge variant="default" className="h-5 min-w-[20px] shrink-0 px-1.5 text-[10px]">
          {group.unreadCount! > 99 ? '99+' : group.unreadCount}
        </Badge>
      )}
    </button>
  )
}

interface ChannelListItemProps {
  channel: TeamChannel
  isSelected: boolean
  onClick: () => void
}

function ChannelListItem({ channel, isSelected, onClick }: ChannelListItemProps): JSX.Element {
  const isUnread = (channel.unreadCount ?? 0) > 0

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
        isSelected && 'bg-accent text-accent-foreground',
        isUnread && !isSelected && 'bg-primary/5'
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        {getChannelIcon(channel)}
        <span className={cn('truncate', isUnread && 'font-semibold')}>{channel.name}</span>
      </div>

      {isUnread && (
        <Badge variant="default" className="h-5 min-w-[20px] shrink-0 px-1.5 text-[10px]">
          {channel.unreadCount! > 99 ? '99+' : channel.unreadCount}
        </Badge>
      )}
    </button>
  )
}

/**
 * Get display name for a direct conversation
 */
function getConversationDisplayName(conversation: DirectConversation, currentUserId: string): string {
  if (conversation.type === 'group') {
    // For group chats, show participant names or a group name if set
    const otherParticipants = conversation.participants?.filter((p) => p.userId !== currentUserId) || []
    if (otherParticipants.length === 0) return 'Group Chat'
    if (otherParticipants.length <= 2) {
      return otherParticipants.map((p) => p.user?.name || 'Unknown').join(', ')
    }
    return `${otherParticipants[0].user?.name || 'Unknown'} +${otherParticipants.length - 1}`
  }

  // For 1:1 DMs, show the other person's name
  const otherParticipant = conversation.participants?.find((p) => p.userId !== currentUserId)
  return otherParticipant?.user?.name || 'Unknown User'
}

/**
 * Get avatar info for a conversation
 */
function getConversationAvatar(
  conversation: DirectConversation,
  currentUserId: string
): { name: string; avatarUrl?: string | null } {
  if (conversation.type === 'group') {
    return { name: 'Group', avatarUrl: null }
  }

  const otherParticipant = conversation.participants?.find((p) => p.userId !== currentUserId)
  return {
    name: otherParticipant?.user?.name || 'Unknown',
    avatarUrl: otherParticipant?.user?.avatarUrl,
  }
}

interface DMListItemProps {
  conversation: DirectConversation
  isSelected: boolean
  onClick: () => void
  currentUserId: string
}

function DMListItem({ conversation, isSelected, onClick, currentUserId }: DMListItemProps): JSX.Element {
  const isUnread = (conversation.unreadCount ?? 0) > 0
  const displayName = getConversationDisplayName(conversation, currentUserId)
  const avatar = getConversationAvatar(conversation, currentUserId)
  const isGroup = conversation.type === 'group'

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
        isSelected && 'bg-accent text-accent-foreground',
        isUnread && !isSelected && 'bg-primary/5'
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isGroup ? (
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
            <Users className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
        ) : (
          <Avatar className="h-6 w-6 shrink-0">
            <AvatarImage src={avatar.avatarUrl || undefined} alt={avatar.name} />
            <AvatarFallback className="text-xs">
              {avatar.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </AvatarFallback>
          </Avatar>
        )}
        <span className={cn('truncate', isUnread && 'font-semibold')}>{displayName}</span>
      </div>

      {isUnread && (
        <Badge variant="default" className="h-5 min-w-[20px] shrink-0 px-1.5 text-[10px]">
          {conversation.unreadCount! > 99 ? '99+' : conversation.unreadCount}
        </Badge>
      )}
    </button>
  )
}

interface ChannelListPanelProps {
  channels: TeamChannel[]
  conversations: DirectConversation[]
  dynamicGroups: DynamicGroup[]
  selectedChannelId: string | null
  selectedConversationId: string | null
  selectedGroupId: string | null
  onSelectChannel: (channelId: string) => void
  onSelectConversation: (conversationId: string) => void
  onSelectGroup: (groupId: string) => void
  onCreateChannel: () => void
  onCreateDM: () => void
  isLoadingChannels: boolean
  isLoadingConversations: boolean
  isLoadingGroups: boolean
  currentUserId: string
}

function ChannelListPanel({
  channels,
  conversations,
  dynamicGroups,
  selectedChannelId,
  selectedConversationId,
  selectedGroupId,
  onSelectChannel,
  onSelectConversation,
  onSelectGroup,
  onCreateChannel,
  onCreateDM,
  isLoadingChannels,
  isLoadingConversations,
  isLoadingGroups,
  currentUserId,
}: ChannelListPanelProps): JSX.Element {
  // Separate channels by type
  // Public and private channels are combined - differentiated by icon (# vs lock)
  const regularChannels = channels.filter((c) => c.channelType !== 'branch')
  const branchChannels = channels.filter((c) => c.channelType === 'branch')

  const isLoading = isLoadingChannels || isLoadingConversations || isLoadingGroups
  const hasNoContent = channels.length === 0 && conversations.length === 0 && dynamicGroups.length === 0

  return (
    <div className="flex h-full flex-col border-r">
      <div className="flex h-14 items-center justify-between border-b px-4">
        <h2 className="font-semibold">Team</h2>
        <Button variant="ghost" size="icon" onClick={onCreateChannel}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1 px-2 py-2">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : hasNoContent ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <MessageSquare className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No channels yet</p>
            <Button variant="outline" size="sm" onClick={onCreateChannel}>
              <Plus className="mr-1 h-3 w-3" />
              Create channel
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Channels (public and private combined - differentiated by # vs lock icon) */}
            {regularChannels.length > 0 && (
              <div>
                <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Channels
                </h3>
                <div className="space-y-0.5">
                  {regularChannels.map((channel) => (
                    <ChannelListItem
                      key={channel.id}
                      channel={channel}
                      isSelected={channel.id === selectedChannelId}
                      onClick={() => onSelectChannel(channel.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Branch Channels */}
            {branchChannels.length > 0 && (
              <div>
                <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Branches
                </h3>
                <div className="space-y-0.5">
                  {branchChannels.map((channel) => (
                    <ChannelListItem
                      key={channel.id}
                      channel={channel}
                      isSelected={channel.id === selectedChannelId}
                      onClick={() => onSelectChannel(channel.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Groups */}
            {dynamicGroups.length > 0 && (
              <div>
                <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Dynamic Groups
                </h3>
                <div className="space-y-0.5">
                  {dynamicGroups.map((group) => (
                    <DynamicGroupListItem
                      key={group.id}
                      group={group}
                      isSelected={group.id === selectedGroupId}
                      onClick={() => onSelectGroup(group.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Direct Messages */}
            <div>
              <div className="mb-1 flex items-center justify-between px-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Direct Messages
                </h3>
                <Button variant="ghost" size="icon" className="h-5 w-5" onClick={onCreateDM}>
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              {conversations.length > 0 ? (
                <div className="space-y-0.5">
                  {conversations.map((conversation) => (
                    <DMListItem
                      key={conversation.id}
                      conversation={conversation}
                      isSelected={conversation.id === selectedConversationId}
                      onClick={() => onSelectConversation(conversation.id)}
                      currentUserId={currentUserId}
                    />
                  ))}
                </div>
              ) : (
                <p className="px-2 text-xs text-muted-foreground">No direct messages yet</p>
              )}
            </div>
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

interface EmptyStateProps {
  onCreateChannel: () => void
}

function EmptyState({ onCreateChannel }: EmptyStateProps): JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <div className="rounded-full bg-muted p-4">
        <MessageSquare className="h-8 w-8 text-muted-foreground" />
      </div>
      <div>
        <h3 className="font-semibold">Welcome to Team Channels</h3>
        <p className="mt-1 text-sm text-muted-foreground">Select a channel to start chatting, or create a new one</p>
      </div>
      <Button onClick={onCreateChannel}>
        <Plus className="mr-2 h-4 w-4" />
        Create your first channel
      </Button>
    </div>
  )
}

export default function Team(): JSX.Element {
  const { channelId, conversationId, groupId } = useParams<{
    channelId?: string
    conversationId?: string
    groupId?: string
  }>()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { user } = useAuthStore()
  const currentUserId = user?.id || ''

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [createDialogTab, setCreateDialogTab] = useState<'channel' | 'dm'>('channel')
  const [isInfoPanelOpen, setIsInfoPanelOpen] = useState(false)

  const { data: channels = [], isLoading: isLoadingChannels } = useTeamChannels()
  const { data: conversations = [], isLoading: isLoadingConversations } = useDirectConversations()
  const { data: dynamicGroups = [], isLoading: isLoadingGroups } = useDynamicGroups()
  const { data: selectedChannel } = useTeamChannel(channelId)
  const { data: selectedDynamicGroup } = useDynamicGroup(groupId)

  // Determine what's selected
  const hasSelection = !!channelId || !!conversationId || !!groupId

  // Track whether initial auto-select has been performed
  // This prevents re-selecting a channel when user intentionally navigates back
  const hasAutoSelectedRef = useRef(false)

  // Auto-select first channel on initial load (desktop only)
  // On mobile, showing the channel list without a selection is the valid "home" state
  useEffect(() => {
    if (hasAutoSelectedRef.current || isLoadingChannels || channels.length === 0 || hasSelection) {
      return
    }

    if (isMobile) {
      hasAutoSelectedRef.current = true
      return
    }

    const generalChannel = channels.find((c) => c.name === 'general')
    const targetChannel = generalChannel || channels[0]
    hasAutoSelectedRef.current = true
    navigate(`/team/channel/${targetChannel.id}`, { replace: true })
  }, [hasSelection, channels, isLoadingChannels, isMobile, navigate])

  const handleSelectChannel = useCallback(
    (id: string) => {
      navigate(`/team/channel/${id}`)
    },
    [navigate]
  )

  const handleSelectConversation = useCallback(
    (id: string) => {
      navigate(`/team/dm/${id}`)
    },
    [navigate]
  )

  const handleCreateChannel = useCallback(() => {
    setCreateDialogTab('channel')
    setIsCreateDialogOpen(true)
  }, [])

  const handleCreateDM = useCallback(() => {
    setCreateDialogTab('dm')
    setIsCreateDialogOpen(true)
  }, [])

  const handleSelectGroup = useCallback(
    (id: string) => {
      navigate(`/team/group/${id}`)
    },
    [navigate]
  )

  const handleShowMembers = useCallback(() => {
    setIsInfoPanelOpen(true)
  }, [])

  const handleCloseInfoPanel = useCallback(() => {
    setIsInfoPanelOpen(false)
  }, [])

  const handleBackToChannels = useCallback(() => {
    navigate('/team')
  }, [navigate])

  // Close info panel when changing selection
  useEffect(() => {
    setIsInfoPanelOpen(false)
  }, [channelId, conversationId, groupId])

  return (
    <PageContainer variant="full">
      <div className="flex h-full">
        {(!isMobile || !hasSelection) && (
          <div className={cn('w-60 shrink-0', isMobile && 'w-full')}>
            <ChannelListPanel
              channels={channels}
              conversations={conversations}
              dynamicGroups={dynamicGroups}
              selectedChannelId={channelId || null}
              selectedConversationId={conversationId || null}
              selectedGroupId={groupId || null}
              onSelectChannel={handleSelectChannel}
              onSelectConversation={handleSelectConversation}
              onSelectGroup={handleSelectGroup}
              onCreateChannel={handleCreateChannel}
              onCreateDM={handleCreateDM}
              isLoadingChannels={isLoadingChannels}
              isLoadingConversations={isLoadingConversations}
              isLoadingGroups={isLoadingGroups}
              currentUserId={currentUserId}
            />
          </div>
        )}

        {(!isMobile || hasSelection) && (
          <div className="flex flex-1">
            <div className="flex-1">
              {channelId ? (
                <ChannelView
                  channelId={channelId}
                  onShowMembers={handleShowMembers}
                  onShowSettings={handleShowMembers}
                  onBack={isMobile ? handleBackToChannels : undefined}
                />
              ) : conversationId ? (
                <DirectMessageView
                  conversationId={conversationId}
                  onBack={isMobile ? handleBackToChannels : undefined}
                />
              ) : groupId ? (
                <DynamicGroupView
                  groupId={groupId}
                  onShowMembers={handleShowMembers}
                  onBack={isMobile ? handleBackToChannels : undefined}
                />
              ) : (
                <EmptyState onCreateChannel={handleCreateChannel} />
              )}
            </div>

            {isInfoPanelOpen && !isMobile && selectedChannel && (
              <ChannelInfoPanel channel={selectedChannel} onClose={handleCloseInfoPanel} />
            )}
            {isInfoPanelOpen && !isMobile && selectedDynamicGroup && (
              <DynamicGroupInfoPanel group={selectedDynamicGroup} onClose={handleCloseInfoPanel} />
            )}
          </div>
        )}
      </div>

      <CreateChannelDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        initialTab={createDialogTab}
      />
    </PageContainer>
  )
}
