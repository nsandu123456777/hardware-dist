# Plan 09-08: Animations & Polish

## Context

This plan adds micro-animations and UX polish for ultra-fast feel. Focuses on smooth transitions, proper timing, and satisfying feedback.

**Success Criteria addressed:**
- SC 20: Micro-animations: message delete (shrink+fade 150ms), conversation delete (slide-left 200ms)
- SC 22: Action menu appears on message hover (slides in from right, no delay)
- SC 25: Toast feedback: success auto-dismiss 2s, errors 4s with manual dismiss

## Tasks

### Task 1: Add message delete animation

**File:** `frontend/src/components/inbox/MessageBubble.tsx`

```typescript
import { AnimatePresence, motion } from 'framer-motion'

// Wrap deleted message transition:
<AnimatePresence mode="wait">
  {message.isDeleted ? (
    <motion.div
      key={`deleted-${message.id}`}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.15 }}
      className={cn(
        'flex items-center gap-2 py-2 px-3 rounded-lg text-muted-foreground italic text-sm',
        isOwn ? 'ml-auto' : 'mr-auto'
      )}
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
      className="group relative"
    >
      {/* Normal message content */}
    </motion.div>
  )}
</AnimatePresence>
```

For team channels, same pattern in `ChannelMessageBubble.tsx`.

### Task 2: Add conversation delete animation

**File:** `frontend/src/components/inbox/ConversationList.tsx`

```typescript
import { AnimatePresence, motion } from 'framer-motion'

// Wrap conversation list with AnimatePresence:
<div className="flex-1 overflow-y-auto">
  <AnimatePresence initial={false}>
    {conversations.map((conversation) => (
      <motion.div
        key={conversation.id}
        layout
        initial={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -50, height: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
      >
        <ConversationItem
          conversation={conversation}
          isSelected={conversation.id === selectedId}
          onClick={() => onSelect(conversation.id)}
        />
      </motion.div>
    ))}
  </AnimatePresence>
</div>
```

### Task 3: Add hover menu slide-in animation

**File:** `frontend/src/components/inbox/MessageBubble.tsx`

```typescript
// Action menu with slide animation (already in plan 09-05, enhance):
<motion.div
  initial={{ opacity: 0, x: 8 }}
  animate={{
    opacity: showMenu ? 1 : 0,
    x: showMenu ? 0 : 8,
  }}
  transition={{ duration: 0.15, ease: 'easeOut' }}
  className={cn(
    'absolute top-0',
    isOwn ? 'right-full mr-1' : 'left-full ml-1',
    !showMenu && 'pointer-events-none'
  )}
>
  <DropdownMenu>
    {/* ... */}
  </DropdownMenu>
</motion.div>
```

### Task 4: Configure toast durations

**File:** `frontend/src/hooks/useToast.ts` or toast configuration

```typescript
// Success toasts: 2s auto-dismiss
toast({
  title: 'Message deleted',
  duration: 2000,
})

// Error toasts: 4s with manual dismiss
toast({
  title: 'Failed to delete message',
  description: error.message,
  variant: 'destructive',
  duration: 4000,
  // Allow manual dismiss
  closable: true,
})

// Undo toasts: 5s (matches undo window)
toast({
  title: 'Message deleted',
  description: 'Click Undo to restore',
  duration: 5000,
  action: <UndoButton />,
})
```

### Task 5: Add loading states during operations

**File:** Various components

Add subtle loading indicators:

```typescript
// Delete button loading state
<DropdownMenuItem
  onClick={() => onDelete(message.id)}
  disabled={isDeleting}
  className="text-destructive focus:text-destructive"
>
  {isDeleting ? (
    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
  ) : (
    <Trash2 className="h-4 w-4 mr-2" />
  )}
  Delete
</DropdownMenuItem>
```

### Task 6: Add keyboard shortcut hints

**File:** `frontend/src/components/inbox/ConversationList.tsx`

Show keyboard hints in tooltips:

```typescript
// In conversation item or header:
<Tooltip>
  <TooltipTrigger asChild>
    <Button variant="ghost" size="icon">
      <Trash2 className="h-4 w-4" />
    </Button>
  </TooltipTrigger>
  <TooltipContent>
    Delete conversation
    <kbd className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">
      Delete
    </kbd>
  </TooltipContent>
</Tooltip>
```

### Task 7: Add confirmation dialog keyboard handling

**File:** `frontend/src/components/inbox/ConversationList.tsx`

Ensure dialog responds to keyboard properly:

```typescript
<AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
  <AlertDialogContent
    // Handle Enter and Escape at dialog level
    onKeyDown={(e) => {
      if (e.key === 'Escape') {
        setShowDeleteDialog(false)
      }
      // Enter handled by autoFocus on Delete button
    }}
  >
    {/* ... */}
    <AlertDialogAction autoFocus>Delete</AlertDialogAction>
  </AlertDialogContent>
</AlertDialog>
```

### Task 8: Add smooth scroll for focus management

**File:** `frontend/src/components/inbox/ConversationList.tsx`

When auto-selecting next conversation after delete:

```typescript
const handleDelete = useCallback(() => {
  if (!selectedId) return

  const nextId = nextConversationId

  deleteConversation.mutate(selectedId, {
    onSuccess: () => {
      setShowDeleteDialog(false)
      if (nextId) {
        onSelect(nextId)
        // Smooth scroll to next item
        const element = document.querySelector(`[data-conversation-id="${nextId}"]`)
        element?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    },
  })
}, [selectedId, nextConversationId, deleteConversation, onSelect])
```

### Task 9: Add framer-motion if not installed

**File:** `frontend/package.json`

```bash
cd frontend && npm install framer-motion
```

## Verification

```bash
# Test animations
# 1. Delete a message
# 2. Verify shrink+fade animation (150ms)
# 3. Verify deleted placeholder fades in

# Test conversation delete
# 1. Select conversation, press Delete
# 2. Confirm deletion
# 3. Verify slide-left animation (200ms)
# 4. Verify next conversation selected + scrolled into view

# Test toast timing
# 1. Success toast: verify 2s dismiss
# 2. Error toast: verify 4s + manual dismiss works
# 3. Undo toast: verify 5s matches undo window

# Test hover menu
# 1. Hover message
# 2. Verify menu slides in from right (no delay)
# 3. Move away, verify slides out
```

## Dependencies

- Plans 09-05 and 09-06 (base UI must exist)

## Outputs

- framer-motion animations for message/conversation delete
- Hover menu slide-in animation
- Configured toast durations (2s success, 4s error, 5s undo)
- Loading states on action buttons
- Keyboard shortcut hints
- Smooth scroll on focus management

## Estimated Complexity

Low-Medium - Animation layer on existing components
