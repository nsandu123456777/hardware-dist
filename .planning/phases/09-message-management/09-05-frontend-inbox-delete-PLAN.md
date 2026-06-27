# Plan 09-05: Frontend Inbox Delete UI

## Context

This plan implements the UI for inbox message and conversation deletion. Focuses on ultra-fast UX with keyboard shortcuts, hover menus, confirmation dialogs, and proper visual feedback.

**Success Criteria addressed:**
- SC 3: Deleted messages show "This message was deleted" placeholder
- SC 6: User can delete conversation via Backspace/Delete key
- SC 7: Confirmation dialog with auto-focused Delete button
- SC 8: Deleted conversations removed with slide-out animation
- SC 21: Keyboard shortcuts: Backspace/Delete for conversations
- SC 22: Action menu appears on message hover
- SC 24: Focus management: after delete conversation → focus next

## Current State

From exploration:
- `ConversationList.tsx` has keyboard shortcuts (E/C/O for status)
- `MessageBubble.tsx` exists for message rendering
- AlertDialog pattern used for confirmations
- No message action menu exists currently

## Tasks

### Task 1: Add keyboard shortcut for conversation deletion

**File:** `frontend/src/components/inbox/ConversationList.tsx`

Add to existing keyboard handler:

```typescript
const handleKeyDown = useCallback(
  (e: KeyboardEvent) => {
    if (!selectedId) return

    // Existing shortcuts...
    if (e.key === 'e' || e.key === 'E') { /* ... */ }
    if (e.key === 'c' || e.key === 'C') { /* ... */ }
    if (e.key === 'o' || e.key === 'O') { /* ... */ }

    // NEW: Delete with Backspace or Delete key
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      setShowDeleteDialog(true)
    }
  },
  [selectedId, /* ... */]
)
```

### Task 2: Add delete confirmation dialog

**File:** `frontend/src/components/inbox/ConversationList.tsx`

```typescript
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'

// In component:
const [showDeleteDialog, setShowDeleteDialog] = useState(false)
const deleteConversation = useDeleteConversation()

// Get conversation info for dialog
const selectedConversation = conversations.find((c) => c.id === selectedId)
const nextConversationId = useMemo(() => {
  if (!selectedId || !conversations.length) return null
  const currentIndex = conversations.findIndex((c) => c.id === selectedId)
  if (currentIndex === -1) return null
  // Prefer next, fallback to previous
  return conversations[currentIndex + 1]?.id || conversations[currentIndex - 1]?.id || null
}, [selectedId, conversations])

const handleDelete = useCallback(() => {
  if (!selectedId) return

  // Store next ID before deletion
  const nextId = nextConversationId

  deleteConversation.mutate(selectedId, {
    onSuccess: () => {
      setShowDeleteDialog(false)
      // Focus next conversation
      if (nextId) {
        onSelect(nextId)
      }
    },
  })
}, [selectedId, nextConversationId, deleteConversation, onSelect])

// In JSX:
<AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
      <AlertDialogDescription>
        This will remove the conversation from your inbox.
        {selectedConversation?.contact && (
          <span className="block mt-1 font-medium">
            {selectedConversation.contact.firstName} {selectedConversation.contact.lastName}
          </span>
        )}
      </AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction
        onClick={handleDelete}
        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
        autoFocus
      >
        Delete
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

**Note:** `autoFocus` on Delete button enables Enter to confirm, Esc to cancel.

### Task 3: Add message hover action menu

**File:** `frontend/src/components/inbox/MessageBubble.tsx`

```typescript
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { MoreVertical, Trash2 } from 'lucide-react'

interface MessageBubbleProps {
  message: Message
  isOwn: boolean
  currentUserId: string
  isAdmin?: boolean
  onDelete?: (messageId: string) => void
}

export function MessageBubble({ message, isOwn, currentUserId, isAdmin, onDelete }: MessageBubbleProps) {
  const [showMenu, setShowMenu] = useState(false)

  // Check if user can delete
  const canDelete = isOwn || isAdmin

  // Render deleted placeholder
  if (message.isDeleted) {
    return (
      <div className={cn(
        'flex items-center gap-2 py-2 px-3 rounded-lg text-muted-foreground italic text-sm',
        isOwn ? 'ml-auto' : 'mr-auto'
      )}>
        <MessageSquareOff className="h-4 w-4" />
        This message was deleted
      </div>
    )
  }

  return (
    <div
      className="group relative"
      onMouseEnter={() => canDelete && setShowMenu(true)}
      onMouseLeave={() => setShowMenu(false)}
    >
      {/* Existing message bubble content */}
      <div className={cn(
        'max-w-[75%] rounded-lg px-4 py-2',
        isOwn ? 'ml-auto bg-primary text-primary-foreground' : 'mr-auto bg-muted'
      )}>
        {/* message content */}
      </div>

      {/* Action menu - slides in from right on hover */}
      {canDelete && (
        <div
          className={cn(
            'absolute top-0 transition-all duration-150',
            isOwn ? 'right-full mr-1' : 'left-full ml-1',
            showMenu ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2 pointer-events-none'
          )}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align={isOwn ? 'end' : 'start'}>
              <DropdownMenuItem
                onClick={() => onDelete?.(message.id)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  )
}
```

### Task 4: Connect message deletion in ConversationView

**File:** `frontend/src/components/inbox/ConversationView.tsx`

```typescript
import { useDeleteMessage } from '@/hooks/api/useInbox'

// In component:
const deleteMessage = useDeleteMessage()
const { user } = useAuth()
const isAdmin = useHasPermission('inbox:admin')

const handleDeleteMessage = useCallback((messageId: string) => {
  if (!conversationId) return
  deleteMessage.mutate({ conversationId, messageId })
}, [conversationId, deleteMessage])

// In message list render:
{messages.map((message) => (
  <MessageBubble
    key={message.id}
    message={message}
    isOwn={message.sentBy === user?.id}
    currentUserId={user?.id || ''}
    isAdmin={isAdmin}
    onDelete={handleDeleteMessage}
  />
))}
```

### Task 5: Add visual feedback for private notes deletion

**File:** `frontend/src/components/inbox/MessageBubble.tsx`

Private notes (amber background) should show special deletion message:

```typescript
if (message.isDeleted) {
  return (
    <div className={cn(
      'flex items-center gap-2 py-2 px-3 rounded-lg italic text-sm',
      message.isPrivate
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400'
        : 'text-muted-foreground',
      isOwn ? 'ml-auto' : 'mr-auto'
    )}>
      <MessageSquareOff className="h-4 w-4" />
      {message.isPrivate ? 'Internal note deleted' : 'This message was deleted'}
    </div>
  )
}
```

### Task 6: Update ConversationItem for selected state styling

**File:** `frontend/src/components/inbox/ConversationItem.tsx`

Ensure selected conversation has clear visual indicator for delete shortcut context:

```typescript
<div
  className={cn(
    'p-3 border-b cursor-pointer transition-colors',
    isSelected
      ? 'bg-primary/10 border-l-2 border-l-primary'
      : 'hover:bg-muted/50'
  )}
>
  {/* ... */}
</div>
```

## Verification

```bash
# Test keyboard shortcut
# 1. Select a conversation
# 2. Press Delete or Backspace
# 3. Verify dialog appears with Delete button focused

# Test message hover menu
# 1. Hover over own message
# 2. Verify action menu slides in
# 3. Click Delete
# 4. Verify undo toast appears
# 5. Wait 5s, verify message shows "deleted" placeholder

# Test focus management
# 1. Delete a conversation
# 2. Verify next conversation is auto-selected
```

## Dependencies

- Plan 09-04 (hooks must exist)

## Outputs

- Keyboard shortcuts for conversation deletion (Backspace/Delete)
- Confirmation dialog with auto-focused Delete button
- Message hover action menu with delete option
- "This message was deleted" placeholder
- Focus management after deletion

## Estimated Complexity

Medium - UI components with keyboard handling
