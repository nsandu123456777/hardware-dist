/**
 * MessageComposer Component
 *
 * Chatwoot-style unified floating message composer.
 * All elements contained in a single rounded card:
 * - Reply/Private Note tabs
 * - Formatting toolbar (for rich text)
 * - Text input area
 * - Action toolbar (attach, quick actions, send)
 */

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { Loader2, Paperclip } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/utils/cn'
import { QuickActionsBar } from '../QuickActions'
import {
  AttachmentZone,
  useAttachments,
  formatValidationError,
  RichTextEditor,
  getChannelConfig,
  createMentionExtension,
  SendButton,
  ScheduleSendButton,
  type InboxChannel,
  type AttachmentValidationError,
  type AttachmentPayload,
  type MentionItem,
  type Editor,
} from '../Composer'
import type { ConversationChannel, InboxEmailConnection } from '@/hooks/api/useInbox'
import { toast } from 'sonner'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import 'tippy.js/dist/tippy.css'

type ComposerMode = 'reply' | 'private'

interface MessageComposerProps {
  channel: ConversationChannel
  contactId: string | null
  contactName?: string
  companyId?: string | null
  onSend: (
    content: string,
    attachments?: AttachmentPayload[],
    htmlContent?: string,
    isPrivate?: boolean,
    mentions?: string[],
    emailConnectionId?: string
  ) => Promise<void>
  onSchedule?: (
    content: string,
    scheduledFor: Date,
    attachments?: AttachmentPayload[],
    htmlContent?: string,
    emailConnectionId?: string
  ) => Promise<void>
  disabled?: boolean
  placeholder?: string
  // For email channel
  conversationEmailConnectionId?: string | null
  availableEmailConnections?: InboxEmailConnection[]
}

// Channel-specific character limits
const channelLimits: Partial<Record<ConversationChannel, number>> = {
  sms: 160,
  whatsapp: 4096,
}

export function MessageComposer({
  channel,
  contactId,
  contactName,
  companyId,
  onSend,
  onSchedule,
  disabled,
  placeholder = 'Type your message...',
  conversationEmailConnectionId,
  availableEmailConnections,
}: MessageComposerProps) {
  const [mode, setMode] = useState<ComposerMode>('reply')
  const [message, setMessage] = useState('')
  const [htmlContent, setHtmlContent] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [validationError, setValidationError] = useState<AttachmentValidationError | null>(null)
  const [triggerFileInput, setTriggerFileInput] = useState<(() => void) | null>(null)
  const [richTextEditor, setRichTextEditor] = useState<Editor | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const isPrivateNote = mode === 'private'

  // Track selected email connection
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null)

  // Calculate default connection on mount or when conversation changes
  useEffect(() => {
    if (channel !== 'email' || !availableEmailConnections?.length) {
      setSelectedConnectionId(null)
      return
    }

    // Priority: reply connection > personal > default > first
    if (conversationEmailConnectionId) {
      const replyConn = availableEmailConnections.find((c) => c.id === conversationEmailConnectionId)
      if (replyConn) {
        setSelectedConnectionId(replyConn.id)
        return
      }
    }

    const personalConn = availableEmailConnections.find((c) => c.isPersonal)
    if (personalConn) {
      setSelectedConnectionId(personalConn.id)
      return
    }

    const defaultConn = availableEmailConnections.find((c) => c.isDefault)
    if (defaultConn) {
      setSelectedConnectionId(defaultConn.id)
      return
    }

    setSelectedConnectionId(availableEmailConnections[0].id)
  }, [channel, conversationEmailConnectionId, availableEmailConnections])

  // Get team members data for mentions
  const { data: teamMembersData } = useTeamMembers()
  const teamMembers = useMemo(() => teamMembersData?.members || [], [teamMembersData?.members])

  const channelConfig = getChannelConfig(channel)
  const supportsRichText = channelConfig.supportsRichText

  const maxLength = channelLimits[channel]
  const characterCount = message.length
  const isOverLimit = maxLength ? characterCount > maxLength : false
  const isNearLimit = maxLength ? characterCount > maxLength * 0.9 : false

  // Attachment handling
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
    channel: channel as InboxChannel,
    onUploadError: (error, file) => {
      toast.error(`Failed to upload ${file.name}: ${error}`)
    },
    onValidationError: (error) => {
      setValidationError(error)
      toast.error(formatValidationError(error))
    },
  })

  // Auto-focus on mount
  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  // Insert text at cursor position (used by quick actions)
  const handleInsertText = useCallback(
    (text: string) => {
      // For rich text mode, use Tiptap's insertContent API
      if (supportsRichText && richTextEditor) {
        // Add space before if there's existing content and it doesn't end with space/newline
        const currentText = richTextEditor.getText()
        const needsSpace = currentText.length > 0 && !currentText.endsWith(' ') && !currentText.endsWith('\n')
        const insertText = needsSpace ? ` ${text}` : text

        richTextEditor.chain().focus().insertContent(insertText).run()
        return
      }

      // For plain text mode, use textarea
      const textarea = textareaRef.current
      if (!textarea) {
        setMessage((prev) => prev + (prev ? ' ' : '') + text)
        return
      }

      const start = textarea.selectionStart
      const end = textarea.selectionEnd
      const before = message.slice(0, start)
      const after = message.slice(end)

      // Add space before if needed
      const prefix = before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n') ? ' ' : ''
      const newMessage = before + prefix + text + after
      setMessage(newMessage)

      // Set cursor position after inserted text
      const newCursorPos = start + prefix.length + text.length
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = newCursorPos
        textarea.focus()
      })
    },
    [message, supportsRichText, richTextEditor]
  )

  const handleRichTextChange = useCallback((html: string, text: string) => {
    setHtmlContent(html)
    setMessage(text)
  }, [])

  // Create mention items from team members
  const getMentionItems = useCallback((): MentionItem[] => {
    return teamMembers.map((m) => ({
      id: m.user.id,
      label: `${m.user.firstName} ${m.user.lastName}`,
      email: m.user.email,
    }))
  }, [teamMembers])

  // Create private note editor with Mention extension
  const privateNoteExtensions = useMemo(
    () => [
      StarterKit.configure({ heading: false }),
      Placeholder.configure({ placeholder: 'Add a private note... (only visible to your team)' }),
      createMentionExtension({ getTeamMembers: getMentionItems }),
    ],
    [getMentionItems]
  )

  const privateNoteEditor = useEditor({
    extensions: privateNoteExtensions,
    content: '',
    onUpdate: ({ editor }) => {
      setMessage(editor.getText())
      setHtmlContent(editor.getHTML())
    },
  })

  // Callback to receive the file input trigger from AttachmentZone
  const handleTriggerReady = useCallback((trigger: () => void) => {
    setTriggerFileInput(() => trigger)
  }, [])

  // Extract mentioned user IDs from private note editor
  const getMentionedUserIds = useCallback((): string[] => {
    if (!privateNoteEditor || !isPrivateNote) return []
    const mentions: string[] = []
    privateNoteEditor.state.doc.descendants((node) => {
      if (node.type.name === 'mention' && node.attrs.id) {
        mentions.push(node.attrs.id)
      }
    })
    return [...new Set(mentions)] // dedupe
  }, [privateNoteEditor, isPrivateNote])

  const handleSend = async () => {
    const attachmentPayloads = getAttachmentPayloads()
    const hasContent = message.trim() || attachmentPayloads.length > 0

    if (!hasContent || isSending || isOverLimit || isUploading) return

    setIsSending(true)
    try {
      const html = supportsRichText && htmlContent ? htmlContent : undefined
      const mentions = getMentionedUserIds()
      await onSend(
        message.trim(),
        attachmentPayloads.length > 0 ? attachmentPayloads : undefined,
        html,
        isPrivateNote,
        mentions.length > 0 ? mentions : undefined,
        channel === 'email' ? selectedConnectionId || undefined : undefined
      )
      setMessage('')
      setHtmlContent('')
      clearAttachments()
      setValidationError(null)
      // Clear private note editor
      if (isPrivateNote && privateNoteEditor) {
        privateNoteEditor.commands.clearContent()
      }
    } finally {
      setIsSending(false)
    }
  }

  const handleSchedule = async (scheduledFor: Date) => {
    if (!onSchedule) return

    const attachmentPayloads = getAttachmentPayloads()
    const hasContent = message.trim() || attachmentPayloads.length > 0

    if (!hasContent || isOverLimit || isUploading) return

    setIsSending(true)
    try {
      const html = supportsRichText && htmlContent ? htmlContent : undefined
      await onSchedule(
        message.trim(),
        scheduledFor,
        attachmentPayloads.length > 0 ? attachmentPayloads : undefined,
        html,
        channel === 'email' ? selectedConnectionId || undefined : undefined
      )
      setMessage('')
      setHtmlContent('')
      clearAttachments()
      setValidationError(null)
    } finally {
      setIsSending(false)
    }
  }

  const getPlaceholder = () => {
    if (isPrivateNote) {
      return 'Add a private note... (only visible to your team)'
    }
    return placeholder
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSend()
    }
  }

  const attachmentPayloads = getAttachmentPayloads()
  const hasContent = message.trim() || attachmentPayloads.length > 0
  const canSend = hasContent && !isSending && !disabled && !isOverLimit && !isUploading

  // State for toolbar from RichTextEditor
  const [richTextToolbar, setRichTextToolbar] = useState<React.ReactNode>(null)

  return (
    <div className="p-3">
      {/* Single unified floating card */}
      <div
        className={cn(
          'rounded-xl border bg-background shadow-sm overflow-hidden',
          isPrivateNote && 'border-amber-300 dark:border-amber-700'
        )}
      >
        {/* Row 1: Reply / Private Note tabs */}
        <div className={cn('flex items-center border-b px-1', isPrivateNote && 'bg-amber-50 dark:bg-amber-900/20')}>
          <button
            type="button"
            onClick={() => setMode('reply')}
            className={cn(
              'px-4 py-2 text-sm font-medium transition-colors rounded-t-lg',
              mode === 'reply' ? 'text-foreground bg-background' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Reply
          </button>
          <button
            type="button"
            onClick={() => setMode('private')}
            className={cn(
              'px-4 py-2 text-sm font-medium transition-colors rounded-t-lg',
              mode === 'private'
                ? 'text-amber-600 dark:text-amber-400 bg-background'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Private Note
          </button>

          {/* From selector for email - right aligned */}
          {channel === 'email' &&
            availableEmailConnections &&
            availableEmailConnections.length > 1 &&
            !isPrivateNote && (
              <div className="ml-auto flex items-center gap-2 pr-2">
                <span className="text-xs text-muted-foreground">From:</span>
                <Select value={selectedConnectionId || ''} onValueChange={setSelectedConnectionId}>
                  <SelectTrigger className="h-7 w-auto min-w-[150px] text-xs">
                    <SelectValue placeholder="Select sender" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableEmailConnections.map((conn) => (
                      <SelectItem key={conn.id} value={conn.id}>
                        <div className="flex items-center gap-2">
                          <span>{conn.emailAddress}</span>
                          {conn.isPersonal && (
                            <Badge variant="secondary" className="text-xs">
                              Me
                            </Badge>
                          )}
                          {conn.isDefault && !conn.isPersonal && (
                            <Badge variant="outline" className="text-xs">
                              Default
                            </Badge>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
        </div>

        {/* Row 2: Formatting toolbar (only for rich text / email) */}
        {supportsRichText && !isPrivateNote && richTextToolbar}

        {/* Row 3: Text input area */}
        <div className={cn('min-h-[100px]', isPrivateNote && 'bg-amber-50/50 dark:bg-amber-900/10')}>
          {isPrivateNote ? (
            <div className="min-h-[100px] prose prose-sm max-w-none p-3">
              <EditorContent editor={privateNoteEditor} />
              <style>{`
                .mention {
                  background-color: hsl(var(--primary) / 0.1);
                  border-radius: 0.25rem;
                  padding: 0.125rem 0.25rem;
                  color: hsl(var(--primary));
                  font-weight: 500;
                }
              `}</style>
            </div>
          ) : supportsRichText ? (
            <RichTextEditor
              content={htmlContent}
              onChange={handleRichTextChange}
              placeholder={getPlaceholder()}
              disabled={disabled || isSending}
              onKeyDown={handleKeyDown}
              bare
              renderToolbar={(toolbar) => {
                // Capture toolbar to render in Row 2
                if (toolbar !== richTextToolbar) {
                  setTimeout(() => setRichTextToolbar(toolbar), 0)
                }
                return null
              }}
              onEditorReady={setRichTextEditor}
            />
          ) : (
            <Textarea
              ref={textareaRef}
              placeholder={getPlaceholder()}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              className={cn(
                'min-h-[100px] resize-none border-0 focus-visible:ring-0 rounded-none shadow-none',
                isPrivateNote && 'bg-transparent'
              )}
              disabled={disabled || isSending}
            />
          )}
        </div>

        {/* Attachments preview (if any) */}
        {supportsAttachments && !isPrivateNote && attachments.length > 0 && (
          <div className="px-3 pb-2">
            <AttachmentZone
              channel={channel as InboxChannel}
              attachments={attachments}
              canAddMore={canAddMore}
              maxFiles={maxFiles}
              supportsAttachments={supportsAttachments}
              onAddFiles={addFiles}
              onRemove={removeAttachment}
              validationError={validationError}
              onClearValidationError={() => setValidationError(null)}
              onTriggerReady={handleTriggerReady}
              hideAddButton
            />
          </div>
        )}

        {/* Hidden attachment zone for file input (when no attachments yet) */}
        {supportsAttachments && !isPrivateNote && attachments.length === 0 && (
          <div className="hidden">
            <AttachmentZone
              channel={channel as InboxChannel}
              attachments={attachments}
              canAddMore={canAddMore}
              maxFiles={maxFiles}
              supportsAttachments={supportsAttachments}
              onAddFiles={addFiles}
              onRemove={removeAttachment}
              validationError={validationError}
              onClearValidationError={() => setValidationError(null)}
              onTriggerReady={handleTriggerReady}
              hideAddButton
            />
          </div>
        )}

        {/* Row 4: Action toolbar */}
        <div
          className={cn(
            'flex items-center justify-between px-2 py-2 border-t',
            isPrivateNote && 'bg-amber-50/50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800'
          )}
        >
          {/* Left: Icon buttons */}
          <div className="flex items-center gap-0.5">
            {supportsAttachments && !isPrivateNote && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-9 p-0 rounded-lg bg-muted/50 hover:bg-muted"
                title="Attach file"
                disabled={disabled || isSending || !canAddMore}
                onClick={() => triggerFileInput?.()}
              >
                <Paperclip className="h-4 w-4" />
              </Button>
            )}

            {/* Quick Actions dropdown */}
            {!isPrivateNote && (
              <QuickActionsBar
                channel={channel}
                contactId={contactId}
                contactName={contactName}
                companyId={companyId}
                onInsertText={handleInsertText}
                disabled={disabled || isSending}
              />
            )}
          </div>

          {/* Right: Status + Send */}
          <div className="flex items-center gap-2">
            {/* Character count */}
            {maxLength && (
              <span
                className={cn(
                  'text-xs',
                  isOverLimit ? 'text-destructive' : isNearLimit ? 'text-amber-500' : 'text-muted-foreground'
                )}
              >
                {characterCount}/{maxLength}
              </span>
            )}

            {/* Upload status */}
            {isUploading && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                Uploading...
              </span>
            )}

            {/* Schedule send button - only show for reply mode, not private notes */}
            {onSchedule && !isPrivateNote && (
              <ScheduleSendButton onSchedule={handleSchedule} disabled={!canSend} isLoading={isSending} />
            )}

            <SendButton
              onClick={handleSend}
              disabled={!canSend}
              isLoading={isSending}
              variant={isPrivateNote ? 'amber' : 'primary'}
              ariaLabel={isPrivateNote ? 'Add note' : 'Send message'}
              title={isPrivateNote ? 'Add Note (⌘↵)' : 'Send (⌘↵)'}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
