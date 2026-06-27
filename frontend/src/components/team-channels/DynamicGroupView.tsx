/**
 * Dynamic Group View Component
 *
 * Main messaging view for a dynamic group (filter-based auto-membership channel).
 * Displays messages, composer, and real-time updates.
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { ArrowLeft, Sparkles, Users, Settings, Loader2, Paperclip } from 'lucide-react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  useDynamicGroup,
  useDynamicGroupMessages,
  useSendDynamicGroupMessage,
  useMarkDynamicGroupAsRead,
  useEditDynamicGroupMessage,
  useDeleteDynamicGroupMessage,
  type DynamicGroup,
  type DynamicGroupMessage,
  type DynamicGroupMember,
} from '@/hooks/api/useDynamicGroups'
import { useAuthStore } from '@/store/auth'
import {
  createMentionExtension,
  AttachmentZone,
  useAttachments,
  formatValidationError,
  SendButton,
  type MentionItem,
} from '@/components/inbox/Composer'
import { DynamicGroupMessageBubble } from './DynamicGroupMessageBubble'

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
  messages: DynamicGroupMessage[]
  currentUserId: string
  groupId: string
  isLoading: boolean
}

function MessageList({ messages, currentUserId, groupId, isLoading }: MessageListProps): JSX.Element {
  const editMessage = useEditDynamicGroupMessage()
  const deleteMessage = useDeleteDynamicGroupMessage()
  const scrollRef = useRef<HTMLDivElement>(null)

  const handleEditMessage = useCallback(
    (messageId: string, content: string) => {
      editMessage.mutate({ groupId, messageId, content })
    },
    [groupId, editMessage]
  )

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      deleteMessage.mutate({ groupId, messageId })
    },
    [groupId, deleteMessage]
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
  const groupedMessages = messages.reduce<{ date: string; messages: DynamicGroupMessage[] }[]>((groups, message) => {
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
                <DynamicGroupMessageBubble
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
  groupId: string
  groupName: string
  groupMembers?: DynamicGroupMember[]
  disabled?: boolean
}

function MessageComposer({ groupId, groupName, groupMembers = [], disabled }: MessageComposerProps): JSX.Element {
  const [content, setContent] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sendMessage = useSendDynamicGroupMessage()

  // Setup attachments with 'chat' channel config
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

  // Build mention suggestions from group members
  const getMentionItems = useCallback((): MentionItem[] => {
    const items: MentionItem[] = []

    // Add group members
    groupMembers.forEach((member) => {
      if (member.user) {
        items.push({
          id: member.userId,
          label: member.user.name || 'Unknown',
          email: member.user.email || '',
        })
      }
    })

    return items
  }, [groupMembers])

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
        placeholder: `Message ${groupName}`,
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
        groupId,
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

interface GroupHeaderProps {
  group: DynamicGroup
  onShowMembers?: () => void
  onBack?: () => void
}

function GroupHeader({ group, onShowMembers, onBack }: GroupHeaderProps): JSX.Element {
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
        <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="font-semibold truncate">{group.name}</span>
        {group.description && (
          <span className="hidden sm:flex items-center gap-2 min-w-0">
            <span className="text-muted-foreground">|</span>
            <span className="truncate text-sm text-muted-foreground">{group.description}</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button variant="ghost" size="sm" onClick={onShowMembers}>
          <Users className="mr-1 h-4 w-4" />
          <span className="text-sm">{group.memberCount || group._count?.members || 0}</span>
        </Button>
        <Button variant="ghost" size="icon" onClick={onShowMembers}>
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

interface DynamicGroupViewProps {
  groupId: string
  onShowMembers?: () => void
  onBack?: () => void
}

export function DynamicGroupView({ groupId, onShowMembers, onBack }: DynamicGroupViewProps): JSX.Element {
  const { user } = useAuthStore()
  const currentUserId = user?.id || ''

  // Fetch group details
  const { data: group, isLoading: isLoadingGroup } = useDynamicGroup(groupId)

  // Fetch messages
  const { data: messages = [], isLoading: isLoadingMessages } = useDynamicGroupMessages(groupId)

  const markAsRead = useMarkDynamicGroupAsRead()
  const markAsReadRef = useRef(markAsRead)
  markAsReadRef.current = markAsRead

  useEffect(() => {
    if (groupId) {
      const timeout = setTimeout(() => {
        markAsReadRef.current.mutate(groupId)
      }, 1000)

      return () => clearTimeout(timeout)
    }
  }, [groupId])

  if (isLoadingGroup) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!group) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Group not found</p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <GroupHeader group={group} onShowMembers={onShowMembers} onBack={onBack} />

      <MessageList messages={messages} currentUserId={currentUserId} groupId={groupId} isLoading={isLoadingMessages} />

      <MessageComposer groupId={groupId} groupName={group.name} groupMembers={group.members} />
    </div>
  )
}
