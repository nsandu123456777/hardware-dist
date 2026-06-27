/**
 * MessageThread Component
 *
 * Renders the scrollable message timeline including both messages and activities.
 * Merges messages and activities chronologically and renders appropriate component for each.
 * Tracks newly added messages for pop-in animation using ID-based detection.
 */

import { useRef, useEffect, useState, useCallback } from 'react'
import { MessageBubble } from './MessageBubble'
import { ConversationActivityEvent, mergeTimeline } from '@/components/inbox'
import type { Conversation, Message, ConversationActivity } from '@/hooks/api/useInbox'

interface MessageThreadProps {
  conversation: Conversation
  messages: Message[]
  activities: ConversationActivity[]
  currentUserId?: string
  isAdmin?: boolean
  onDeleteMessage?: (messageId: string) => void
}

/**
 * Check if a message ID is an optimistic (temporary) ID
 */
function isOptimisticId(id: string): boolean {
  return id.startsWith('optimistic-')
}

export function MessageThread({
  conversation,
  messages,
  activities,
  currentUserId,
  isAdmin,
  onDeleteMessage,
}: MessageThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  // Track all message IDs that have been "seen" (rendered at least once)
  // Using ref to persist across renders without causing re-renders
  const seenIdsRef = useRef<Set<string>>(new Set())

  // Track optimistic IDs to handle optimistic→real transition
  // When an optimistic ID disappears and a new real ID appears, treat it as the same message
  const optimisticIdsRef = useRef<Set<string>>(new Set())

  // Track the previous conversation ID to reset state on conversation switch
  const prevConversationIdRef = useRef<string>(conversation.id)

  // IDs currently animating (state triggers re-render for animation class)
  const [animatingIds, setAnimatingIds] = useState<Set<string>>(new Set())

  // Reset seen IDs when conversation changes
  useEffect(() => {
    if (conversation.id !== prevConversationIdRef.current) {
      seenIdsRef.current = new Set()
      optimisticIdsRef.current = new Set()
      setAnimatingIds(new Set())
      prevConversationIdRef.current = conversation.id
    }
  }, [conversation.id])

  // Process messages to detect new ones for animation
  const processNewMessages = useCallback(() => {
    const currentIds = new Set(messages.map((m) => m.id))
    const seenIds = seenIdsRef.current
    const optimisticIds = optimisticIdsRef.current
    const newIds: string[] = []

    // Check for optimistic IDs that have been replaced
    // If an optimistic ID is no longer present, a real message likely replaced it
    const removedOptimisticCount = [...optimisticIds].filter((id) => !currentIds.has(id)).length

    // Track new real IDs that appeared (excluding replacements for optimistic messages)
    let replacementCount = removedOptimisticCount

    for (const message of messages) {
      const id = message.id

      // Track optimistic IDs separately
      if (isOptimisticId(id)) {
        if (!optimisticIds.has(id)) {
          optimisticIds.add(id)
          // Optimistic messages are new and should animate
          if (!seenIds.has(id)) {
            newIds.push(id)
          }
        }
      } else {
        // Real message ID
        if (!seenIds.has(id)) {
          // Check if this is a replacement for an optimistic message
          if (replacementCount > 0) {
            // This real ID is replacing an optimistic one - don't animate
            replacementCount--
            seenIds.add(id)
          } else {
            // Truly new message (e.g., inbound message or first load)
            // Only animate if we've already rendered messages (not initial load)
            if (seenIds.size > 0) {
              newIds.push(id)
            }
          }
        }
      }
    }

    // Clean up removed optimistic IDs
    for (const id of [...optimisticIds]) {
      if (!currentIds.has(id)) {
        optimisticIds.delete(id)
        seenIds.delete(id) // Remove from seen so we don't leak memory
      }
    }

    // Mark all current IDs as seen (after processing)
    for (const message of messages) {
      seenIds.add(message.id)
    }

    return newIds
  }, [messages])

  // Track new messages for animation
  useEffect(() => {
    const newIds = processNewMessages()

    if (newIds.length > 0) {
      setAnimatingIds(new Set(newIds))

      // Clear animation flag after animation completes
      const timer = setTimeout(() => {
        setAnimatingIds(new Set())
      }, 250) // Slightly longer than animation duration (200ms)

      return () => clearTimeout(timer)
    }
  }, [processNewMessages])

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages.length])

  const getContactInitials = () => {
    if (conversation.contact) {
      const first = conversation.contact.firstName?.[0] || ''
      const last = conversation.contact.lastName?.[0] || ''
      return `${first}${last}` || '?'
    }
    if (conversation.senderName) {
      return (
        conversation.senderName
          .split(' ')
          .map((n) => n?.[0] || '')
          .join('')
          .slice(0, 2) || '?'
      )
    }
    if (conversation.senderEmail) {
      return conversation.senderEmail[0]?.toUpperCase() || '?'
    }
    return '?'
  }

  const timeline = mergeTimeline(messages, activities)
  const contactInitials = getContactInitials()

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-4 min-h-0">
      {conversation.subject && <h2 className="text-xl font-semibold mb-4">{conversation.subject}</h2>}

      {timeline.map((item) => {
        // Render activity events as centered pills
        if (item.type === 'activity' && item.activity) {
          return <ConversationActivityEvent key={item.id} activity={item.activity} />
        }

        // Render messages as chat bubbles
        const message = item.message
        if (!message) return null

        return (
          <MessageBubble
            key={message.id}
            message={message}
            contactInitials={contactInitials}
            isNew={animatingIds.has(message.id)}
            currentUserId={currentUserId}
            isAdmin={isAdmin}
            onDelete={onDeleteMessage}
          />
        )
      })}
    </div>
  )
}
