/**
 * MessageBubble Component
 *
 * Renders a single message with engaging visual design.
 * Features gradient bubbles, styled avatars, and visual depth.
 */

import { useState } from 'react'
import { Clock, CheckCheck, MoreVertical, Trash2, MessageSquareOff } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/utils/cn'
import { MessageContent } from './MessageContent'
import { MessageAttachments } from './MessageAttachments'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { Message } from '@/hooks/api/useInbox'

interface MessageBubbleProps {
  message: Message
  contactInitials: string
  /** Whether this is a newly added message (for pop-in animation) */
  isNew?: boolean
  /** Current user ID to determine ownership */
  currentUserId?: string
  /** Whether current user is admin */
  isAdmin?: boolean
  /** Delete callback */
  onDelete?: (messageId: string) => void
}

export function MessageBubble({
  message,
  contactInitials,
  isNew,
  currentUserId,
  isAdmin = false,
  onDelete,
}: MessageBubbleProps) {
  const [showMenu, setShowMenu] = useState(false)
  const isOutbound = message.direction === 'outbound'
  const isPrivateNote = message.isPrivate === true

  // Check if user can delete (own message or admin)
  const canDelete = (isOutbound && message.sentBy === currentUserId) || isAdmin

  const getSenderInitials = () => {
    if (isOutbound) {
      const sender = message.sender
      if (sender?.firstName && sender?.lastName) {
        return `${sender.firstName[0]}${sender.lastName[0]}`
      }
      return 'ME'
    }
    return contactInitials || '?'
  }

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString('en-ZA', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <AnimatePresence mode="wait">
      {message.isDeleted ? (
        <motion.div
          key={`deleted-${message.id}`}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.15 }}
          id={`message-${message.id}`}
          className={cn('flex gap-3', isOutbound && 'flex-row-reverse')}
        >
          <div className="h-9 w-9 shrink-0" /> {/* Spacer for alignment */}
          <div
            className={cn(
              'flex items-center gap-2 py-2 px-3 rounded-lg italic text-sm',
              isPrivateNote
                ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400'
                : 'text-muted-foreground',
              isOutbound ? 'ml-auto' : 'mr-auto'
            )}
          >
            <MessageSquareOff className="h-4 w-4" />
            {isPrivateNote ? 'Internal note deleted' : 'This message was deleted'}
          </div>
        </motion.div>
      ) : (
        <motion.div
          key={`message-${message.id}`}
          initial={false}
          exit={{ opacity: 0, scale: 0.95, height: 0 }}
          transition={{ duration: 0.15 }}
          id={`message-${message.id}`}
          className={cn(
            'group relative flex gap-3',
            isOutbound && 'flex-row-reverse',
            isNew && 'animate-message-pop-in'
          )}
          onMouseEnter={() => canDelete && setShowMenu(true)}
          onMouseLeave={() => setShowMenu(false)}
        >
          {/* Avatar with gradient ring for outbound */}
          <div
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
              isOutbound
                ? [
                    // Gradient background with lighter edge for dimension
                    'bg-gradient-to-br from-primary via-primary to-primary/80',
                    'text-primary-foreground',
                    'ring-2 ring-primary/20',
                  ]
                : [
                    // Inbound: subtle gradient gray
                    'bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800',
                    'text-slate-600 dark:text-slate-300',
                    'ring-2 ring-slate-200/50 dark:ring-slate-600/50',
                  ]
            )}
          >
            {getSenderInitials()}
          </div>

          {/* Message bubble */}
          <div
            className={cn(
              'min-w-0 overflow-hidden',
              message.channel === 'email' ? 'max-w-[85%]' : 'max-w-[70%]',
              // Shape: rounded with chat tail effect
              isOutbound ? 'rounded-2xl rounded-tr-sm' : 'rounded-2xl rounded-tl-sm',
              // Private note: Amber styling with distinct border
              isPrivateNote && [
                'bg-gradient-to-br from-amber-50 to-amber-100/80 dark:from-amber-900/30 dark:to-amber-900/20',
                'text-slate-800 dark:text-slate-100',
                'border-l-4 border-amber-400 dark:border-amber-500',
                'shadow-sm',
              ],
              // Outbound (non-private): Glassy gradient using accent color (adapts to workspace branding)
              isOutbound &&
                !isPrivateNote && [
                  'bg-gradient-to-br from-primary via-primary/95 to-primary/80',
                  'text-primary-foreground',
                  'shadow-lg shadow-primary/25',
                ],
              // Inbound: Clean subtle gradient
              !isOutbound &&
                !isPrivateNote && [
                  'bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-850',
                  'text-slate-800 dark:text-slate-100',
                  'border border-slate-200/80 dark:border-slate-700/80',
                  'shadow-sm',
                ]
            )}
          >
            <div className="p-3.5">
              {isPrivateNote && (
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-2 block">Internal Note</span>
              )}
              <MessageContent message={message} isOutbound={isOutbound} />
              {message.attachments && message.attachments.length > 0 && (
                <MessageAttachments attachments={message.attachments} isOutbound={isOutbound} />
              )}
              {/* Timestamp with delivery indicator */}
              <div
                className={cn(
                  'flex items-center gap-1.5 mt-2',
                  isOutbound ? 'text-primary-foreground/70 justify-end' : 'text-slate-400 dark:text-slate-500'
                )}
              >
                <Clock className="h-3 w-3" />
                <span className="text-[11px]">{formatTime(message.createdAt)}</span>
                {/* Delivery status for outbound */}
                {isOutbound && <CheckCheck className="h-3.5 w-3.5 ml-0.5" />}
              </div>
            </div>
          </div>

          {/* Action menu - appears below message on hover */}
          {canDelete && onDelete && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{
                opacity: showMenu ? 1 : 0,
                y: showMenu ? 0 : -4,
              }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className={cn(
                'absolute -bottom-1 translate-y-full',
                isOutbound ? 'right-0' : 'left-12',
                !showMenu && 'pointer-events-none'
              )}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <MoreVertical className="h-3.5 w-3.5 mr-1" />
                    <span className="sr-only">Message options</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={isOutbound ? 'end' : 'start'}>
                  <DropdownMenuItem
                    onClick={() => onDelete(message.id)}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
