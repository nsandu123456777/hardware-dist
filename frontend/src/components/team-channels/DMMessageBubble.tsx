/**
 * DM Message Bubble Component
 *
 * Individual message display for direct messages with edit/delete functionality.
 * Similar to ChannelMessageBubble but for DM context.
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { format } from 'date-fns'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { MoreVertical, Pencil, Trash2, MessageSquareOff } from 'lucide-react'
import type { DirectMessage } from '@/types/direct-messages'
import { getInitials } from '@/utils/format'
import { ChannelMessageAttachments } from './ChannelMessageAttachments'

interface DMMessageBubbleProps {
  message: DirectMessage
  isOwn: boolean
  canEdit: boolean // From backend: true if within 15-min window
  canDelete: boolean // Own messages only
  onEdit: (messageId: string, content: string) => void
  onDelete: (messageId: string) => void
}

export function DMMessageBubble({
  message,
  isOwn: _isOwn,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: DMMessageBubbleProps): JSX.Element {
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(message.content)
  const [showMenu, setShowMenu] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.setSelectionRange(textareaRef.current.value.length, textareaRef.current.value.length)
    }
  }, [isEditing])

  useEffect(() => {
    if (!canEdit || !message.createdAt) return

    function updateRemaining(): void {
      const created = new Date(message.createdAt)
      const now = new Date()
      const diffMinutes = (now.getTime() - created.getTime()) / (1000 * 60)
      const remaining = Math.max(0, 15 - diffMinutes)
      setTimeRemaining(remaining)

      if (remaining <= 0) {
        setTimeRemaining(null)
      }
    }

    updateRemaining()
    const interval = setInterval(updateRemaining, 10000)

    return () => clearInterval(interval)
  }, [canEdit, message.createdAt])

  const handleEditKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsEditing(false)
        setEditContent(message.content)
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        if (editContent.trim() && editContent !== message.content) {
          onEdit(message.id, editContent.trim())
        }
        setIsEditing(false)
      }
    },
    [editContent, message.content, message.id, onEdit]
  )

  function handleDeleteClick(): void {
    onDelete(message.id)
  }

  return (
    <AnimatePresence mode="wait">
      {message.isDeleted ? (
        <motion.div
          key={`deleted-${message.id}`}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.15 }}
          className="flex items-center gap-2 py-2 px-3 text-muted-foreground italic text-sm"
        >
          <MessageSquareOff className="h-4 w-4" />
          This message was deleted
        </motion.div>
      ) : (
        <motion.div
          key={`message-${message.id}`}
          initial={false}
          exit={{ opacity: 0, scale: 0.95, height: 0 }}
          transition={{ duration: 0.15 }}
          className="group relative flex gap-3 py-2 px-4 hover:bg-muted/50 transition-colors"
          onMouseEnter={() => setShowMenu(true)}
          onMouseLeave={() => !isEditing && setShowMenu(false)}
        >
          <Avatar className="h-9 w-9 flex-shrink-0">
            <AvatarImage src={message.sender?.avatarUrl || undefined} />
            <AvatarFallback>{getInitials(message.sender?.name)}</AvatarFallback>
          </Avatar>

          {/* Message content */}
          <div className="flex-1 min-w-0">
            {/* Header: name + timestamp + edited */}
            <div className="flex items-baseline gap-2">
              <span className="font-semibold text-sm">{message.sender?.name || 'Unknown'}</span>
              <span className="text-xs text-muted-foreground">{format(new Date(message.createdAt), 'h:mm a')}</span>
              {message.editedAt && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="text-xs text-muted-foreground/70 hover:text-muted-foreground cursor-help transition-colors">
                      (edited)
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    <span className="font-medium">Edited</span>
                    <br />
                    {format(new Date(message.editedAt), 'MMMM d, yyyy at h:mm a')}
                  </TooltipContent>
                </Tooltip>
              )}
            </div>

            {/* Content or edit mode */}
            {isEditing ? (
              <div className="mt-1">
                <Textarea
                  ref={textareaRef}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  onKeyDown={handleEditKeyDown}
                  className="min-h-[60px] resize-none"
                  placeholder="Edit message..."
                />
                <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                  <span>Enter to save</span>
                  <span>•</span>
                  <span>Esc to cancel</span>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="text-sm whitespace-pre-wrap break-words prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: message.content }}
                />

                {/* Attachments - reuse channel attachment component */}
                {message.attachments && message.attachments.length > 0 && (
                  <ChannelMessageAttachments
                    attachments={message.attachments.map((att) => ({
                      key: att.key,
                      url: att.url,
                      name: att.name,
                      contentType: att.contentType,
                      size: att.size,
                      width: att.width,
                      height: att.height,
                      duration: att.duration,
                      expiresAt: att.expiresAt,
                    }))}
                  />
                )}
              </>
            )}
          </div>

          {/* Action menu - slides in on hover */}
          {(canEdit || canDelete) && !isEditing && (
            <motion.div
              initial={{ opacity: 0, x: 8 }}
              animate={{
                opacity: showMenu ? 1 : 0,
                x: showMenu ? 0 : 8,
              }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className={cn('absolute right-4 top-2', !showMenu && 'pointer-events-none')}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {canEdit && timeRemaining !== null && (
                    <DropdownMenuItem onClick={() => setIsEditing(true)}>
                      <Pencil className="h-4 w-4 mr-2" />
                      Edit
                      {timeRemaining <= 5 && (
                        <span className="ml-auto text-xs text-amber-500">{Math.ceil(timeRemaining)}m left</span>
                      )}
                    </DropdownMenuItem>
                  )}
                  {canDelete && (
                    <DropdownMenuItem onClick={handleDeleteClick} className="text-destructive focus:text-destructive">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
