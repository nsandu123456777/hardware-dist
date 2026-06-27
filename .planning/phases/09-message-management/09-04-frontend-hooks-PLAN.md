# Plan 09-04: Frontend Hooks & Optimistic Updates

## Context

This plan adds React Query hooks for message/conversation deletion and team channel message editing. All hooks implement optimistic updates for instant UI feedback, with proper rollback on API errors.

**Success Criteria addressed:**
- SC 5: Undo toast pattern (5s window) - hook delays API call
- SC 19: Optimistic updates for all delete/edit operations
- SC 23: WebSocket real-time sync for cross-user updates

## Current State

From exploration:
- `useDeleteConversation` exists in `useInbox.ts:268` - simple mutation, no optimistic update
- No `useDeleteMessage` hook exists
- No team channel edit/delete hooks exist
- Pattern: TanStack Query with queryClient.invalidateQueries on success

## Tasks

### Task 1: Add useDeleteMessage hook with undo support

**File:** `frontend/src/hooks/api/useInbox.ts`

```typescript
interface DeleteMessageContext {
  previousMessages: Message[] | undefined
  timeoutId: NodeJS.Timeout | undefined
}

interface DeleteMessageVariables {
  conversationId: string
  messageId: string
}

/**
 * Delete a message with undo toast (5s window)
 *
 * The API call is delayed 5 seconds. If user clicks "Undo" within that window,
 * the deletion is cancelled. After 5s, the API is called.
 */
export function useDeleteMessage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  // Track pending deletions for undo
  const pendingDeletions = useRef<Map<string, NodeJS.Timeout>>(new Map())

  return useMutation<void, Error, DeleteMessageVariables, DeleteMessageContext>({
    mutationFn: async ({ conversationId, messageId }) => {
      // Delay actual API call by 5 seconds for undo window
      await new Promise<void>((resolve, reject) => {
        const timeoutId = setTimeout(async () => {
          try {
            await api.delete(`/inbox/conversations/${conversationId}/messages/${messageId}`)
            pendingDeletions.current.delete(messageId)
            resolve()
          } catch (error) {
            reject(error)
          }
        }, 5000)

        pendingDeletions.current.set(messageId, timeoutId)
      })
    },
    onMutate: async ({ conversationId, messageId }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({
        queryKey: inboxKeys.messages(conversationId),
      })

      // Snapshot previous messages
      const previousMessages = queryClient.getQueryData<{ messages: Message[] }>(
        inboxKeys.messages(conversationId)
      )?.messages

      // Optimistically update - mark as deleted
      queryClient.setQueryData<{ messages: Message[] }>(
        inboxKeys.messages(conversationId),
        (old) => {
          if (!old) return old
          return {
            ...old,
            messages: old.messages.map((m) =>
              m.id === messageId ? { ...m, isDeleted: true } : m
            ),
          }
        }
      )

      // Show undo toast
      toast({
        title: 'Message deleted',
        description: 'Click Undo to restore',
        action: (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              // Cancel the pending API call
              const timeout = pendingDeletions.current.get(messageId)
              if (timeout) {
                clearTimeout(timeout)
                pendingDeletions.current.delete(messageId)
              }

              // Restore the message
              queryClient.setQueryData<{ messages: Message[] }>(
                inboxKeys.messages(conversationId),
                (old) => {
                  if (!old) return old
                  return {
                    ...old,
                    messages: old.messages.map((m) =>
                      m.id === messageId ? { ...m, isDeleted: false } : m
                    ),
                  }
                }
              )

              toast({ title: 'Message restored' })
            }}
          >
            Undo
          </Button>
        ),
        duration: 5000,
      })

      return { previousMessages, timeoutId: undefined }
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousMessages) {
        queryClient.setQueryData(
          inboxKeys.messages(variables.conversationId),
          { messages: context.previousMessages }
        )
      }
      toast({
        title: 'Failed to delete message',
        description: err.message,
        variant: 'destructive',
      })
    },
  })
}
```

### Task 2: Update useDeleteConversation with optimistic update

**File:** `frontend/src/hooks/api/useInbox.ts`

Update existing hook with optimistic updates:

```typescript
interface DeleteConversationContext {
  previousConversations: Conversation[] | undefined
  previousStats: ConversationStats | undefined
}

/**
 * Delete a conversation with confirmation dialog
 * Uses optimistic update with rollback on error
 */
export function useDeleteConversation() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation<void, Error, string, DeleteConversationContext>({
    mutationFn: async (id: string) => {
      await api.delete(`/inbox/conversations/${id}`)
    },
    onMutate: async (conversationId) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: inboxKeys.conversations() })
      await queryClient.cancelQueries({ queryKey: inboxKeys.stats() })

      // Snapshot
      const previousConversations = queryClient.getQueryData<{ conversations: Conversation[] }>(
        inboxKeys.conversations()
      )?.conversations

      const previousStats = queryClient.getQueryData<ConversationStats>(inboxKeys.stats())

      // Optimistically remove conversation
      queryClient.setQueryData<{ conversations: Conversation[]; total: number }>(
        inboxKeys.conversations(),
        (old) => {
          if (!old) return old
          return {
            ...old,
            conversations: old.conversations.filter((c) => c.id !== conversationId),
            total: old.total - 1,
          }
        }
      )

      return { previousConversations, previousStats }
    },
    onError: (err, conversationId, context) => {
      // Rollback
      if (context?.previousConversations) {
        queryClient.setQueryData(inboxKeys.conversations(), {
          conversations: context.previousConversations,
        })
      }
      toast({
        title: 'Failed to delete conversation',
        description: err.message,
        variant: 'destructive',
        duration: 4000,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
      toast({
        title: 'Conversation deleted',
        duration: 2000,
      })
    },
  })
}
```

### Task 3: Add team channel edit/delete hooks

**File:** `frontend/src/hooks/api/useTeamChannels.ts`

```typescript
// ============================================
// Message Edit/Delete Hooks
// ============================================

interface EditMessageVariables {
  channelId: string
  messageId: string
  content: string
}

/**
 * Edit a team channel message
 * Optimistic update with rollback on error
 */
export function useEditChannelMessage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation<TeamChannelMessage, Error, EditMessageVariables>({
    mutationFn: async ({ channelId, messageId, content }) => {
      const response = await api.put<ApiResponse<TeamChannelMessage>>(
        `/team-channels/channels/${channelId}/messages/${messageId}`,
        { content }
      )
      return response.data.data
    },
    onMutate: async ({ channelId, messageId, content }) => {
      await queryClient.cancelQueries({
        queryKey: teamChannelKeys.messages(channelId),
      })

      const previous = queryClient.getQueryData<{ messages: TeamChannelMessage[] }>(
        teamChannelKeys.messages(channelId)
      )

      // Optimistically update
      queryClient.setQueryData<{ messages: TeamChannelMessage[] }>(
        teamChannelKeys.messages(channelId),
        (old) => {
          if (!old) return old
          return {
            ...old,
            messages: old.messages.map((m) =>
              m.id === messageId
                ? { ...m, content, editedAt: new Date().toISOString() }
                : m
            ),
          }
        }
      )

      return { previous }
    },
    onError: (err, { channelId }, context: any) => {
      if (context?.previous) {
        queryClient.setQueryData(
          teamChannelKeys.messages(channelId),
          context.previous
        )
      }
      toast({
        title: 'Failed to edit message',
        description: err.message,
        variant: 'destructive',
      })
    },
  })
}

interface DeleteChannelMessageVariables {
  channelId: string
  messageId: string
}

/**
 * Delete a team channel message (soft delete)
 * Optimistic update - shows "deleted" placeholder immediately
 */
export function useDeleteChannelMessage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation<void, Error, DeleteChannelMessageVariables>({
    mutationFn: async ({ channelId, messageId }) => {
      await api.delete(`/team-channels/channels/${channelId}/messages/${messageId}`)
    },
    onMutate: async ({ channelId, messageId }) => {
      await queryClient.cancelQueries({
        queryKey: teamChannelKeys.messages(channelId),
      })

      const previous = queryClient.getQueryData<{ messages: TeamChannelMessage[] }>(
        teamChannelKeys.messages(channelId)
      )

      // Optimistically mark as deleted
      queryClient.setQueryData<{ messages: TeamChannelMessage[] }>(
        teamChannelKeys.messages(channelId),
        (old) => {
          if (!old) return old
          return {
            ...old,
            messages: old.messages.map((m) =>
              m.id === messageId ? { ...m, isDeleted: true } : m
            ),
          }
        }
      )

      return { previous }
    },
    onError: (err, { channelId }, context: any) => {
      if (context?.previous) {
        queryClient.setQueryData(
          teamChannelKeys.messages(channelId),
          context.previous
        )
      }
      toast({
        title: 'Failed to delete message',
        description: err.message,
        variant: 'destructive',
      })
    },
    onSuccess: () => {
      toast({
        title: 'Message deleted',
        duration: 2000,
      })
    },
  })
}
```

### Task 4: Add WebSocket listeners for real-time sync

**File:** `frontend/src/hooks/useWebSocket.ts` or `frontend/src/providers/WebSocketProvider.tsx`

Add listeners for cross-user sync:

```typescript
// Inbox message deleted
socket.on('message:deleted', ({ conversationId, messageId }) => {
  queryClient.setQueryData<{ messages: Message[] }>(
    inboxKeys.messages(conversationId),
    (old) => {
      if (!old) return old
      return {
        ...old,
        messages: old.messages.map((m) =>
          m.id === messageId ? { ...m, isDeleted: true } : m
        ),
      }
    }
  )
})

// Inbox message restored (undo)
socket.on('message:restored', ({ conversationId, messageId }) => {
  queryClient.setQueryData<{ messages: Message[] }>(
    inboxKeys.messages(conversationId),
    (old) => {
      if (!old) return old
      return {
        ...old,
        messages: old.messages.map((m) =>
          m.id === messageId ? { ...m, isDeleted: false } : m
        ),
      }
    }
  )
})

// Inbox conversation deleted
socket.on('conversation:deleted', ({ conversationId }) => {
  queryClient.setQueryData<{ conversations: Conversation[] }>(
    inboxKeys.conversations(),
    (old) => {
      if (!old) return old
      return {
        ...old,
        conversations: old.conversations.filter((c) => c.id !== conversationId),
      }
    }
  )
  queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
})

// Team channel message edited
socket.on('channel_message_edited', ({ channelId, message }) => {
  queryClient.setQueryData<{ messages: TeamChannelMessage[] }>(
    teamChannelKeys.messages(channelId),
    (old) => {
      if (!old) return old
      return {
        ...old,
        messages: old.messages.map((m) =>
          m.id === message.id ? message : m
        ),
      }
    }
  )
})

// Team channel message deleted
socket.on('channel_message_deleted', ({ channelId, messageId }) => {
  queryClient.setQueryData<{ messages: TeamChannelMessage[] }>(
    teamChannelKeys.messages(channelId),
    (old) => {
      if (!old) return old
      return {
        ...old,
        messages: old.messages.map((m) =>
          m.id === messageId ? { ...m, isDeleted: true } : m
        ),
      }
    }
  )
})
```

### Task 5: Add types for deleted/edited messages

**File:** `frontend/src/types/inbox.ts`

```typescript
export interface Message {
  // ...existing fields
  isDeleted?: boolean
  deletedAt?: string
  deletedBy?: string
}
```

**File:** `frontend/src/types/team-channels.ts`

```typescript
export interface TeamChannelMessage {
  // ...existing fields
  isDeleted?: boolean
  editedAt?: string | null
  canEdit?: boolean
}
```

## Verification

```bash
# Run frontend
cd frontend && npm run dev

# Test optimistic updates
# 1. Delete a message - should disappear immediately
# 2. Click Undo within 5s - should reappear
# 3. Wait 5s - API call made, message stays deleted

# Test real-time sync
# 1. Open two browser tabs
# 2. Delete message in tab 1
# 3. Verify it disappears in tab 2 via WebSocket
```

## Dependencies

- Plans 09-02 and 09-03 (backend APIs must exist)

## Outputs

- `useDeleteMessage` hook with undo toast pattern
- Updated `useDeleteConversation` with optimistic update
- `useEditChannelMessage` hook
- `useDeleteChannelMessage` hook
- WebSocket listeners for real-time sync
- Updated types for deleted/edited states

## Estimated Complexity

Medium-High - Complex optimistic update patterns with undo
