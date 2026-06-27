# Plan 09-06: Frontend Team Channel Edit/Delete UI

## Context

This plan implements the UI for team channel message editing and deletion with Slack/WhatsApp-style UX. Includes inline edit mode, "edited" indicators, and deleted placeholders.

**Success Criteria addressed:**
- SC 10: User can edit their own messages in team channels (15-minute time limit)
- SC 11: Edited messages show "edited" indicator with timestamp tooltip
- SC 12: User can delete their own messages in team channels
- SC 13: Deleted team messages show "This message was deleted" placeholder
- SC 14: Channel owner/admin can delete any message
- SC 15: Inline edit mode with Esc to cancel, Enter to save
- SC 22: Action menu appears on message hover

## Current State

From exploration:
- `ChannelView.tsx` renders messages in team channels
- `ChannelMessageBubble.tsx` or similar for individual messages
- Team channel service already has deleteMessage with soft delete
- Edit functionality doesn't exist yet

## Tasks

### Task 1: Create ChannelMessageBubble component with edit/delete

**File:** `frontend/src/components/team-channels/ChannelMessageBubble.tsx`

```typescript
import { useState, useRef, useEffect, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { formatDistanceToNow, format } from 'date-fns'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MoreVertical, Pencil, Trash2, MessageSquareOff } from 'lucide-react'
import type { TeamChannelMessage } from '@/types/team-channels'

interface ChannelMessageBubbleProps {
  message: TeamChannelMessage
  isOwn: boolean
  canEdit: boolean  // From backend: true if within 15-min window
  canDelete: boolean  // Own message or admin/owner
  onEdit: (messageId: string, content: string) => void
  onDelete: (messageId: string) => void
}

export function ChannelMessageBubble({
  message,
  isOwn,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: ChannelMessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(message.content)
  const [showMenu, setShowMenu] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Focus textarea when entering edit mode
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.setSelectionRange(
        textareaRef.current.value.length,
        textareaRef.current.value.length
      )
    }
  }, [isEditing])

  // Handle edit keyboard shortcuts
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

  // Deleted message placeholder
  if (message.isDeleted) {
    return (
      <div className="flex items-center gap-2 py-2 px-3 text-muted-foreground italic text-sm">
        <MessageSquareOff className="h-4 w-4" />
        This message was deleted
      </div>
    )
  }

  return (
    <div
      className="group flex gap-3 py-2 px-4 hover:bg-muted/50 transition-colors"
      onMouseEnter={() => setShowMenu(true)}
      onMouseLeave={() => !isEditing && setShowMenu(false)}
    >
      {/* Avatar */}
      <Avatar className="h-9 w-9 flex-shrink-0">
        <AvatarImage src={message.sender?.avatar} />
        <AvatarFallback>
          {message.sender?.firstName?.[0]}
          {message.sender?.lastName?.[0]}
        </AvatarFallback>
      </Avatar>

      {/* Message content */}
      <div className="flex-1 min-w-0">
        {/* Header: name + timestamp + edited */}
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-sm">
            {message.sender?.firstName} {message.sender?.lastName}
          </span>
          <span className="text-xs text-muted-foreground">
            {format(new Date(message.createdAt), 'h:mm a')}
          </span>
          {message.editedAt && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="text-xs text-muted-foreground cursor-help">
                  (edited)
                </span>
              </TooltipTrigger>
              <TooltipContent>
                Edited {format(new Date(message.editedAt), 'MMM d, h:mm a')}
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
          <div
            className="text-sm whitespace-pre-wrap break-words"
            dangerouslySetInnerHTML={{ __html: message.content }}
          />
        )}
      </div>

      {/* Action menu - slides in on hover */}
      {(canEdit || canDelete) && !isEditing && (
        <div
          className={cn(
            'absolute right-4 top-2 transition-all duration-150',
            showMenu
              ? 'opacity-100 translate-x-0'
              : 'opacity-0 translate-x-2 pointer-events-none'
          )}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canEdit && (
                <DropdownMenuItem onClick={() => setIsEditing(true)}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem
                  onClick={() => onDelete(message.id)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  )
}
```

### Task 2: Update ChannelView to use new message component

**File:** `frontend/src/components/team-channels/ChannelView.tsx`

```typescript
import { useEditChannelMessage, useDeleteChannelMessage } from '@/hooks/api/useTeamChannels'
import { ChannelMessageBubble } from './ChannelMessageBubble'

// In component:
const editMessage = useEditChannelMessage()
const deleteMessage = useDeleteChannelMessage()
const { user } = useAuth()

// Get user's role in channel
const currentMember = channel?.members?.find((m) => m.userId === user?.id)
const isOwnerOrAdmin = currentMember?.role === 'owner' || currentMember?.role === 'admin'

const handleEditMessage = useCallback(
  (messageId: string, content: string) => {
    editMessage.mutate({ channelId: channel.id, messageId, content })
  },
  [channel?.id, editMessage]
)

const handleDeleteMessage = useCallback(
  (messageId: string) => {
    deleteMessage.mutate({ channelId: channel.id, messageId })
  },
  [channel?.id, deleteMessage]
)

// In message list render:
{messages.map((message) => (
  <ChannelMessageBubble
    key={message.id}
    message={message}
    isOwn={message.senderId === user?.id}
    canEdit={message.canEdit ?? false}  // Backend provides this
    canDelete={message.senderId === user?.id || isOwnerOrAdmin}
    onEdit={handleEditMessage}
    onDelete={handleDeleteMessage}
  />
))}
```

### Task 3: Add "edited" badge styling

**File:** `frontend/src/components/team-channels/ChannelMessageBubble.tsx`

The "(edited)" text should be subtle and hoverable:

```typescript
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
```

### Task 4: Handle edit time window expiry

Show visual indicator when edit window is about to expire:

```typescript
// In ChannelMessageBubble:
const [timeRemaining, setTimeRemaining] = useState<number | null>(null)

useEffect(() => {
  if (!canEdit || !message.createdAt) return

  const updateRemaining = () => {
    const created = new Date(message.createdAt)
    const now = new Date()
    const diffMinutes = (now.getTime() - created.getTime()) / (1000 * 60)
    const remaining = Math.max(0, 15 - diffMinutes)
    setTimeRemaining(remaining)

    if (remaining <= 0) {
      // Time expired, hide edit option
      setTimeRemaining(null)
    }
  }

  updateRemaining()
  const interval = setInterval(updateRemaining, 10000) // Update every 10s

  return () => clearInterval(interval)
}, [canEdit, message.createdAt])

// In dropdown menu:
{canEdit && timeRemaining !== null && (
  <DropdownMenuItem onClick={() => setIsEditing(true)}>
    <Pencil className="h-4 w-4 mr-2" />
    Edit
    {timeRemaining <= 5 && (
      <span className="ml-auto text-xs text-amber-500">
        {Math.ceil(timeRemaining)}m left
      </span>
    )}
  </DropdownMenuItem>
)}
```

### Task 5: Add delete confirmation for owner/admin deleting others' messages

When admin deletes someone else's message, show a confirmation:

```typescript
const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)

const handleDeleteClick = (messageId: string, isOwnMessage: boolean) => {
  if (isOwnMessage) {
    // Immediate delete for own messages
    onDelete(messageId)
  } else {
    // Confirm for others' messages
    setShowDeleteConfirm(messageId)
  }
}

// In JSX:
<AlertDialog open={!!showDeleteConfirm} onOpenChange={() => setShowDeleteConfirm(null)}>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Delete this message?</AlertDialogTitle>
      <AlertDialogDescription>
        You're deleting a message from another member. They'll see it was deleted by a moderator.
      </AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction
        onClick={() => {
          onDelete(showDeleteConfirm!)
          setShowDeleteConfirm(null)
        }}
        className="bg-destructive text-destructive-foreground"
      >
        Delete
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

## Verification

```bash
# Test edit mode
# 1. Hover over own message (within 15 min)
# 2. Click Edit
# 3. Modify text, press Enter
# 4. Verify "edited" indicator appears

# Test edit shortcuts
# 1. Enter edit mode
# 2. Press Esc - verify cancels
# 3. Enter edit mode again
# 4. Press Enter - verify saves

# Test delete
# 1. Hover over own message
# 2. Click Delete
# 3. Verify "This message was deleted" placeholder

# Test admin delete
# 1. As channel owner, hover over other user's message
# 2. Click Delete
# 3. Verify confirmation dialog
# 4. Confirm, verify deleted
```

## Dependencies

- Plan 09-04 (hooks must exist)
- Plan 09-03 (backend edit API must exist)

## Outputs

- ChannelMessageBubble with edit/delete functionality
- Inline edit mode (Enter to save, Esc to cancel)
- "edited" indicator with timestamp tooltip
- Deleted message placeholder
- Admin delete confirmation
- Hover action menu

## Estimated Complexity

Medium - Interactive UI with state management
