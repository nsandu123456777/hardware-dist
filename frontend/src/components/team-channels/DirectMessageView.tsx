/**
 * Direct Message View Component
 *
 * Main messaging view for 1:1 DMs and group chats.
 * Displays messages, composer, and participant info.
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { ArrowLeft, Users, Loader2, Paperclip, MoreVertical, UserPlus, LogOut } from 'lucide-react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  useDirectConversation,
  useDirectMessages,
  useSendDirectMessage,
  useMarkConversationAsRead,
  useEditDirectMessage,
  useDeleteDirectMessage,
  useLeaveConversation,
  type DirectConversation,
  type DirectMessage,
  type DirectConversationParticipant,
} from '@/hooks/api/useDirectMessages'
import { useAuthStore } from '@/store/auth'
import {
  createMentionExtension,
  AttachmentZone,
  useAttachments,
  formatValidationError,
  SendButton,
  type MentionItem,
} from '@/components/inbox/Composer'
import { DMMessageBubble } from './DMMessageBubble'
import { AddParticipantsDialog } from './AddParticipantsDialog'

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

/**
 * Get display name for a direct conversation
 */
function getConversationDisplayName(conversation: DirectConversation, currentUserId: string): string {
  if (conversation.type === 'group') {
    const otherParticipants = conversation.participants?.filter((p) => p.userId !== currentUserId) || []
    if (otherParticipants.length === 0) return 'Group Chat'
    if (otherParticipants.length <= 2) {
      return otherParticipants.map((p) => p.user?.name || 'Unknown').join(', ')
    }
    return `${otherParticipants[0].user?.name || 'Unknown'} +${otherParticipants.length - 1}`
  }

  const otherParticipant = conversation.participants?.find((p) => p.userId !== currentUserId)
  return otherParticipant?.user?.name || 'Unknown User'
}

interface MessageListProps {
  messages: DirectMessage[]
  currentUserId: string
  conversationId: string
  isLoading: boolean
}

function MessageList({ messages, currentUserId, conversationId, isLoading }: MessageListProps): JSX.Element {
  const editMessage = useEditDirectMessage()
  const deleteMessage = useDeleteDirectMessage()
  const scrollRef = useRef<HTMLDivElement>(null)

  const handleEditMessage = useCallback(
    (messageId: string, content: string) => {
      editMessage.mutate({ conversationId, messageId, content })
    },
    [conversationId, editMessage]
  )

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      deleteMessage.mutate({ conversationId, messageId })
    },
    [conversationId, deleteMessage]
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
  const groupedMessages = messages.reduce<{ date: string; messages: DirectMessage[] }[]>((groups, message) => {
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
        <p className="text-sm text-muted-foreground">Send a message to start the conversation!</p>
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
                <DMMessageBubble
                  key={message.id}
                  message={message}
                  isOwn={message.senderId === currentUserId}
                  canEdit={message.canEdit ?? false}
                  canDelete={message.senderId === currentUserId}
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
  conversationId: string
  conversationName: string
  participants?: DirectConversationParticipant[]
  disabled?: boolean
}

function MessageComposer({
  conversationId,
  conversationName,
  participants = [],
  disabled,
}: MessageComposerProps): JSX.Element {
  const [content, setContent] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sendMessage = useSendDirectMessage()

  // Setup attachments with 'chat' config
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
    channel: 'chat',
    onUploadError: (error, file) => {
      toast.error(`Failed to upload ${file.name}: ${error}`)
    },
    onValidationError: (error) => {
      toast.error(formatValidationError(error))
    },
  })

  // Build mention suggestions from participants
  const getMentionItems = useCallback((): MentionItem[] => {
    const items: MentionItem[] = []

    participants.forEach((participant) => {
      if (participant.user) {
        items.push({
          id: participant.userId,
          label: participant.user.name || 'Unknown',
          email: participant.user.email || '',
        })
      }
    })

    return items
  }, [participants])

  // Setup Tiptap editor with mentions
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
      }),
      Placeholder.configure({
        placeholder: `Message ${conversationName}`,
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

      const messageAttachments = attachmentPayloads.map((att) => ({
        key: att.key,
        name: att.filename,
        type: att.contentType,
        size: att.size,
      }))

      await sendMessage.mutateAsync({
        conversationId,
        data: {
          content: htmlContent,
          attachments: messageAttachments.length > 0 ? messageAttachments : undefined,
        },
      })

      editor?.commands.clearContent()
      clearAttachments()
      setContent('')
    } catch {
      // Error handled by mutation
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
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
    e.target.value = ''
  }

  const canSend = (content.trim() || attachments.length > 0) && !sendMessage.isPending && !isUploading

  return (
    <div className="border-t p-4">
      <div className="rounded-lg border bg-background">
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

        <div onKeyDown={handleKeyDown}>
          <EditorContent editor={editor} disabled={disabled} />
        </div>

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

interface ConversationHeaderProps {
  conversation: DirectConversation
  currentUserId: string
  onBack?: () => void
  onAddParticipants?: () => void
  onLeave?: () => void
}

function ConversationHeader({
  conversation,
  currentUserId,
  onBack,
  onAddParticipants,
  onLeave,
}: ConversationHeaderProps): JSX.Element {
  const displayName = getConversationDisplayName(conversation, currentUserId)
  const isGroup = conversation.type === 'group'
  const participantCount = conversation.participants?.length || 0

  // Get avatar for 1:1 DM
  const otherParticipant = conversation.participants?.find((p) => p.userId !== currentUserId)
  const avatarUrl = otherParticipant?.user?.avatarUrl
  const avatarName = otherParticipant?.user?.name || 'Unknown'

  return (
    <div className="flex h-14 items-center justify-between border-b px-4">
      <div className="flex items-center gap-2 min-w-0">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="h-8 w-8 shrink-0"
            aria-label="Back to conversations"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        {isGroup ? (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
        ) : (
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarImage src={avatarUrl || undefined} alt={avatarName} />
            <AvatarFallback className="text-xs">
              {avatarName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </AvatarFallback>
          </Avatar>
        )}
        <div className="min-w-0">
          <span className="font-semibold truncate block">{displayName}</span>
          {isGroup && <span className="text-xs text-muted-foreground">{participantCount} participants</span>}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isGroup && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onAddParticipants}>
                <UserPlus className="mr-2 h-4 w-4" />
                Add participants
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLeave} className="text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                Leave conversation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  )
}

interface DirectMessageViewProps {
  conversationId: string
  onBack?: () => void
}

export function DirectMessageView({ conversationId, onBack }: DirectMessageViewProps): JSX.Element {
  const { user } = useAuthStore()
  const currentUserId = user?.id || ''
  const [addParticipantsOpen, setAddParticipantsOpen] = useState(false)

  // Fetch conversation details
  const { data: conversation, isLoading: isLoadingConversation } = useDirectConversation(conversationId)

  // Fetch messages
  const { data: messages = [], isLoading: isLoadingMessages } = useDirectMessages(conversationId)

  const markAsRead = useMarkConversationAsRead()
  const leaveConversation = useLeaveConversation()
  const markAsReadRef = useRef(markAsRead)
  markAsReadRef.current = markAsRead

  useEffect(() => {
    if (conversationId) {
      const timeout = setTimeout(() => {
        markAsReadRef.current.mutate(conversationId)
      }, 1000)

      return () => clearTimeout(timeout)
    }
  }, [conversationId])

  const handleLeave = useCallback(() => {
    if (window.confirm('Are you sure you want to leave this conversation?')) {
      leaveConversation.mutate(conversationId, {
        onSuccess: () => {
          onBack?.()
        },
      })
    }
  }, [conversationId, leaveConversation, onBack])

  const handleAddParticipants = useCallback(() => {
    setAddParticipantsOpen(true)
  }, [])

  if (isLoadingConversation) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Conversation not found</p>
      </div>
    )
  }

  const displayName = getConversationDisplayName(conversation, currentUserId)

  return (
    <div className="flex h-full flex-col">
      <ConversationHeader
        conversation={conversation}
        currentUserId={currentUserId}
        onBack={onBack}
        onAddParticipants={handleAddParticipants}
        onLeave={handleLeave}
      />

      <MessageList
        messages={messages}
        currentUserId={currentUserId}
        conversationId={conversationId}
        isLoading={isLoadingMessages}
      />

      <MessageComposer
        conversationId={conversationId}
        conversationName={displayName}
        participants={conversation.participants}
      />

      {conversation.type === 'group' && (
        <AddParticipantsDialog
          open={addParticipantsOpen}
          onOpenChange={setAddParticipantsOpen}
          conversation={conversation}
        />
      )}
    </div>
  )
}
