/**
 * Channel View Component
 *
 * Main messaging view for a team channel.
 * Displays messages, composer, and real-time updates.
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { ArrowLeft, Hash, Lock, Users, Settings, Loader2, Paperclip } from 'lucide-react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  useTeamChannel,
  useTeamChannelMessages,
  useSendChannelMessage,
  useMarkChannelAsRead,
  useEditChannelMessage,
  useDeleteChannelMessage,
  type TeamChannel,
  type TeamChannelMessage,
  type TeamChannelMember,
} from '@/hooks/api/useTeamChannels'
import { useAuthStore } from '@/store/auth'
import {
  createMentionExtension,
  AttachmentZone,
  useAttachments,
  formatValidationError,
  SendButton,
  type MentionItem,
} from '@/components/inbox/Composer'
import { ChannelMessageBubble } from './ChannelMessageBubble'

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  if (date.toDateString() === today.toDateString()) {
    return 'Today'
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday'
  }
  return date.toLocaleDateString('en-ZA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

function DateSeparator({ date }: { date: string }): JSX.Element {
  return (
    <div className="flex items-center gap-4 py-4">
      <div className="h-px flex-1 bg-border" />
      <span className="text-xs font-medium text-muted-foreground">{formatDateLabel(date)}</span>
      <div className="h-px flex-1 bg-border" />
    </div>
  )
}

interface MessageListProps {
  messages: TeamChannelMessage[]
  currentUserId: string
  isOwnerOrAdmin: boolean
  channelId: string
  isLoading: boolean
}

function MessageList({ messages, currentUserId, isOwnerOrAdmin, channelId, isLoading }: MessageListProps): JSX.Element {
  const editMessage = useEditChannelMessage()
  const deleteMessage = useDeleteChannelMessage()
  const scrollRef = useRef<HTMLDivElement>(null)

  const handleEditMessage = useCallback(
    (messageId: string, content: string) => {
      editMessage.mutate({ channelId, messageId, content })
    },
    [channelId, editMessage]
  )

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      deleteMessage.mutate({ channelId, messageId })
    },
    [channelId, deleteMessage]
  )

  useEffect(() => {
    if (scrollRef.current) {
      const viewport = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight
      }
    }
  }, [messages])

  // Group messages by date
  const groupedMessages = messages.reduce<{ date: string; messages: TeamChannelMessage[] }[]>((groups, message) => {
    const date = new Date(message.createdAt).toDateString()
    const lastGroup = groups[groups.length - 1]

    if (lastGroup && lastGroup.date === date) {
      lastGroup.messages.push(message)
    } else {
      groups.push({ date, messages: [message] })
    }

    return groups
  }, [])

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <p className="text-muted-foreground">No messages yet</p>
        <p className="text-sm text-muted-foreground">Be the first to say something!</p>
      </div>
    )
  }

  return (
    <ScrollArea ref={scrollRef} className="flex-1 px-4">
      <div className="py-4">
        {groupedMessages.map((group) => (
          <div key={group.date}>
            <DateSeparator date={group.messages[0].createdAt} />
            <div className="space-y-1">
              {group.messages.map((message) => (
                <ChannelMessageBubble
                  key={message.id}
                  message={message}
                  isOwn={message.senderId === currentUserId}
                  canEdit={message.canEdit ?? false}
                  canDelete={message.senderId === currentUserId || isOwnerOrAdmin}
                  onEdit={handleEditMessage}
                  onDelete={handleDeleteMessage}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  )
}

interface MessageComposerProps {
  channelId: string
  channelName: string
  channelMembers?: TeamChannelMember[]
  disabled?: boolean
}

function MessageComposer({ channelId, channelName, channelMembers = [], disabled }: MessageComposerProps): JSX.Element {
  const [content, setContent] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sendMessage = useSendChannelMessage()

  // Setup attachments with 'internal' channel config
  const {
    attachments,
    isUploading,
    addFiles,
    removeAttachment,
    clearAttachments,
    getAttachmentPayloads,
    canAddMore,
    maxFiles,
    supportsAttachments,
  } = useAttachments({
    channel: 'chat', // Team channels use chat-like attachment config
    onUploadError: (error, file) => {
      toast.error(`Failed to upload ${file.name}: ${error}`)
    },
    onValidationError: (error) => {
      toast.error(formatValidationError(error))
    },
  })

  // Build mention suggestions from channel members + @channel option
  const getMentionItems = useCallback((): MentionItem[] => {
    const items: MentionItem[] = [{ id: 'channel', label: 'channel', email: 'Notify everyone in this channel' }]

    // Add channel members
    channelMembers.forEach((member) => {
      if (member.user) {
        items.push({
          id: member.userId,
          label: member.user.name || 'Unknown',
          email: member.user.email || '',
        })
      }
    })

    return items
  }, [channelMembers])

  // Setup Tiptap editor with mentions
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable features we don't need for simple team chat
        heading: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
      }),
      Placeholder.configure({
        placeholder: `Message #${channelName}`,
      }),
      createMentionExtension({
        getTeamMembers: getMentionItems,
      }),
    ],
    editorProps: {
      attributes: {
        class: 'prose prose-sm max-w-none focus:outline-none min-h-[44px] max-h-[200px] overflow-y-auto px-3 py-2',
      },
    },
    onUpdate: ({ editor }) => {
      setContent(editor.getText())
    },
  })

  const handleSubmit = async () => {
    const trimmedContent = content.trim()
    if ((!trimmedContent && attachments.length === 0) || sendMessage.isPending || isUploading) return

    try {
      const attachmentPayloads = getAttachmentPayloads()
      const htmlContent = editor?.getHTML() || trimmedContent

      // Convert AttachmentPayload to MessageAttachment format
      // Backend stores key and generates signed URLs at retrieval time
      const messageAttachments = attachmentPayloads.map((att) => ({
        key: att.key, // Storage key - backend generates signed URL
        name: att.filename,
        type: att.contentType,
        size: att.size,
      }))

      await sendMessage.mutateAsync({
        channelId,
        data: {
          content: htmlContent,
          attachments: messageAttachments.length > 0 ? messageAttachments : undefined,
        },
      })

      // Clear editor and attachments
      editor?.commands.clearContent()
      clearAttachments()
      setContent('')
    } catch {
      // Error handled by mutation
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Send on Cmd/Ctrl + Enter
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      addFiles(Array.from(files))
    }
    // Reset input so same file can be selected again
    e.target.value = ''
  }

  const canSend = (content.trim() || attachments.length > 0) && !sendMessage.isPending && !isUploading

  return (
    <div className="border-t p-4">
      <div className="rounded-lg border bg-background">
        {/* Attachment previews */}
        {attachments.length > 0 && (
          <div className="border-b p-2">
            <AttachmentZone
              channel="chat"
              attachments={attachments}
              canAddMore={canAddMore}
              maxFiles={maxFiles}
              supportsAttachments={supportsAttachments}
              onAddFiles={addFiles}
              onRemove={removeAttachment}
              hideAddButton
            />
          </div>
        )}

        {/* Editor */}
        <div onKeyDown={handleKeyDown}>
          <EditorContent editor={editor} disabled={disabled} />
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between border-t px-2 py-1.5">
          <div className="flex items-center gap-1">
            {supportsAttachments && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={handleFileSelect}
                  disabled={disabled || !canAddMore}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={disabled || !canAddMore}
                  title={canAddMore ? 'Attach files' : `Maximum ${maxFiles} files`}
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{isUploading ? 'Uploading...' : 'Ctrl+Enter to send'}</span>
            <SendButton
              onClick={handleSubmit}
              disabled={!canSend || disabled}
              isLoading={sendMessage.isPending || isUploading}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

interface ChannelHeaderProps {
  channel: TeamChannel
  onShowMembers?: () => void
  onShowSettings?: () => void
  onBack?: () => void
}

function ChannelHeader({ channel, onShowMembers, onShowSettings, onBack }: ChannelHeaderProps): JSX.Element {
  return (
    <div className="flex h-14 items-center justify-between border-b px-4">
      <div className="flex items-center gap-2 min-w-0">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="h-8 w-8 shrink-0"
            aria-label="Back to channels"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        {channel.isPrivate ? (
          <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <Hash className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
        <span className="font-semibold truncate">{channel.name}</span>
        {channel.description && (
          <span className="hidden sm:flex items-center gap-2 min-w-0">
            <span className="text-muted-foreground">|</span>
            <span className="truncate text-sm text-muted-foreground">{channel.description}</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button variant="ghost" size="sm" onClick={onShowMembers}>
          <Users className="mr-1 h-4 w-4" />
          <span className="text-sm">{channel._count?.members || 0}</span>
        </Button>
        <Button variant="ghost" size="icon" onClick={onShowSettings}>
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

interface ChannelViewProps {
  channelId: string
  onShowMembers?: () => void
  onShowSettings?: () => void
  onBack?: () => void
}

export function ChannelView({ channelId, onShowMembers, onShowSettings, onBack }: ChannelViewProps): JSX.Element {
  const { user } = useAuthStore()
  const currentUserId = user?.id || ''

  // Fetch channel details
  const { data: channel, isLoading: isLoadingChannel } = useTeamChannel(channelId)

  // Fetch messages
  const { data: messages = [], isLoading: isLoadingMessages } = useTeamChannelMessages(channelId)

  // Get user's role in channel
  const currentMember = channel?.members?.find((m) => m.userId === user?.id)
  const isOwnerOrAdmin = currentMember?.role === 'owner' || currentMember?.role === 'admin'

  const markAsRead = useMarkChannelAsRead()
  const markAsReadRef = useRef(markAsRead)
  markAsReadRef.current = markAsRead

  useEffect(() => {
    if (channelId) {
      const timeout = setTimeout(() => {
        markAsReadRef.current.mutate(channelId)
      }, 1000)

      return () => clearTimeout(timeout)
    }
  }, [channelId])

  if (isLoadingChannel) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!channel) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Channel not found</p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <ChannelHeader channel={channel} onShowMembers={onShowMembers} onShowSettings={onShowSettings} onBack={onBack} />

      <MessageList
        messages={messages}
        currentUserId={currentUserId}
        isOwnerOrAdmin={isOwnerOrAdmin}
        channelId={channelId}
        isLoading={isLoadingMessages}
      />

      <MessageComposer channelId={channelId} channelName={channel.name} channelMembers={channel.members} />
    </div>
  )
}
