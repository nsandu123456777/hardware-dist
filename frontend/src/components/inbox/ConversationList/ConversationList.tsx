/**
 * ConversationList Component
 *
 * Virtualized list of conversations with infinite scroll.
 * Uses @tanstack/react-virtual for performance with large lists.
 */

import { useRef, useEffect, useCallback, useState, useMemo } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Mail, Loader2 } from 'lucide-react'
import { ConversationListItem } from './ConversationListItem'
import { ConversationListSkeleton } from './ConversationListSkeleton'
import {
  ConversationListHeader,
  type FilterValue,
  type WorkflowFilterValue,
  type WorkflowTypeValue,
  type RecruitmentStageValue,
  type ReadStateValue,
} from './ConversationListHeader'
import type { Conversation, AssignmentFilter, SortOption } from '@/hooks/api/useInbox'
import { useDeleteConversation } from '@/hooks/api/useInbox'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface ConversationListProps {
  conversations: Conversation[]
  selectedId: string | null
  onSelect: (id: string) => void
  isLoading: boolean
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  fetchNextPage?: () => void
  openCount?: number
  mineCount?: number
  unassignedCount?: number
  allCount?: number
  searchQuery: string
  onSearchChange: (query: string) => void
  filter: FilterValue
  onFilterChange: (filter: FilterValue) => void
  assignmentFilter: AssignmentFilter
  onAssignmentFilterChange: (filter: AssignmentFilter) => void
  sortOption: SortOption
  onSortChange: (sort: SortOption) => void
  onCompose: () => void
  onStatusChange?: (conversationId: string, status: 'open' | 'closed' | 'archived') => void
  bulkMode?: boolean
  selectedIds?: Set<string>
  onSelectionChange?: (ids: Set<string>) => void
  onBulkStatusChange?: (status: 'open' | 'closed' | 'archived') => void
  onToggleBulkMode?: () => void
  onClearSelection?: () => void
  // Phase R.4 — workflow chip filter
  workflowFilter?: WorkflowFilterValue
  onWorkflowFilterChange?: (workflow: WorkflowFilterValue) => void
  // Phase R.9 — secondary chip row inside the quoting workflow
  workflowType?: WorkflowTypeValue
  onWorkflowTypeChange?: (type: WorkflowTypeValue) => void
  // Phase R.10 — secondary chip row inside the recruitment workflow
  recruitmentStage?: RecruitmentStageValue
  onRecruitmentStageChange?: (stage: RecruitmentStageValue) => void
  // R.15 — read-state sub-filter (Unread / All / Read)
  readState?: ReadStateValue
  onReadStateChange?: (state: ReadStateValue) => void
}

const ITEM_HEIGHT = 120 // Estimated height of each conversation item

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
  isLoading,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  openCount = 0,
  mineCount = 0,
  unassignedCount = 0,
  allCount = 0,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  assignmentFilter,
  onAssignmentFilterChange,
  sortOption,
  onSortChange,
  onCompose,
  onStatusChange,
  bulkMode = false,
  selectedIds = new Set(),
  onSelectionChange,
  onBulkStatusChange,
  onToggleBulkMode,
  onClearSelection,
  workflowFilter,
  onWorkflowFilterChange,
  workflowType,
  onWorkflowTypeChange,
  recruitmentStage,
  onRecruitmentStageChange,
  readState,
  onReadStateChange,
}: ConversationListProps) {
  const parentRef = useRef<HTMLDivElement>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const deleteConversation = useDeleteConversation()

  // Virtual list setup
  const virtualizer = useVirtualizer({
    count: conversations.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 5, // Render 5 extra items above/below viewport
  })

  const virtualItems = virtualizer.getVirtualItems()

  // Infinite scroll: load more when near bottom
  useEffect(() => {
    const lastItem = virtualItems[virtualItems.length - 1]
    if (!lastItem) return

    // If we're within 5 items of the end and have more to load
    if (lastItem.index >= conversations.length - 5 && hasNextPage && !isFetchingNextPage && fetchNextPage) {
      fetchNextPage()
    }
  }, [virtualItems, conversations.length, hasNextPage, isFetchingNextPage, fetchNextPage])

  // Scroll to selected conversation when it changes (e.g., from deep link)
  useEffect(() => {
    if (selectedId) {
      const element = document.getElementById(`conversation-${selectedId}`)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }
  }, [selectedId])

  // Get conversation info for dialog
  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId),
    [conversations, selectedId]
  )

  // Calculate next conversation ID for focus management after delete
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
        // Focus next conversation with smooth scroll
        if (nextId) {
          onSelect(nextId)
          // Smooth scroll to next item
          setTimeout(() => {
            const element = document.querySelector(`[data-conversation-id="${nextId}"]`)
            element?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
          }, 50) // Small delay to ensure DOM updates
        }
      },
    })
  }, [selectedId, nextConversationId, deleteConversation, onSelect])

  // Keyboard navigation support
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!selectedId || conversations.length === 0) return

      const currentIndex = conversations.findIndex((c) => c.id === selectedId)
      if (currentIndex === -1) return

      // Navigation shortcuts
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault()
        if (currentIndex < conversations.length - 1) {
          onSelect(conversations[currentIndex + 1].id)
          virtualizer.scrollToIndex(currentIndex + 1, { align: 'auto' })
        }
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault()
        if (currentIndex > 0) {
          onSelect(conversations[currentIndex - 1].id)
          virtualizer.scrollToIndex(currentIndex - 1, { align: 'auto' })
        }
      }
      // Status shortcuts
      else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault()
        onStatusChange?.(selectedId, 'archived')
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault()
        onStatusChange?.(selectedId, 'closed')
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault()
        onStatusChange?.(selectedId, 'open')
      }
      // Delete shortcut
      else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        setShowDeleteDialog(true)
      }
    },
    [selectedId, conversations, onSelect, virtualizer, onStatusChange]
  )

  return (
    <div className="flex w-full flex-col border-r lg:w-96 shrink-0 min-h-0" onKeyDown={handleKeyDown} tabIndex={-1}>
      <ConversationListHeader
        openCount={openCount}
        mineCount={mineCount}
        unassignedCount={unassignedCount}
        allCount={allCount}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        filter={filter}
        onFilterChange={onFilterChange}
        assignmentFilter={assignmentFilter}
        onAssignmentFilterChange={onAssignmentFilterChange}
        sortOption={sortOption}
        onSortChange={onSortChange}
        onCompose={onCompose}
        bulkMode={bulkMode}
        selectedCount={selectedIds.size}
        onToggleBulkMode={onToggleBulkMode}
        onBulkStatusChange={onBulkStatusChange}
        onClearSelection={onClearSelection}
        workflowFilter={workflowFilter}
        onWorkflowFilterChange={onWorkflowFilterChange}
        workflowType={workflowType}
        onWorkflowTypeChange={onWorkflowTypeChange}
        recruitmentStage={recruitmentStage}
        onRecruitmentStageChange={onRecruitmentStageChange}
        readState={readState}
        onReadStateChange={onReadStateChange}
      />

      {/* List container */}
      <div ref={parentRef} className="flex-1 overflow-y-auto" role="listbox" aria-label="Conversations">
        {isLoading ? (
          <ConversationListSkeleton count={10} />
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4">
            <Mail className="h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-lg font-medium">No conversations</p>
            <p className="text-sm text-muted-foreground text-center">
              {searchQuery || filter !== 'all'
                ? 'Try adjusting your search or filters'
                : 'Start a new conversation by clicking Compose'}
            </p>
          </div>
        ) : (
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualItems.map((virtualRow) => {
              const conversation = conversations[virtualRow.index]
              return (
                <div
                  key={conversation.id}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  ref={virtualizer.measureElement}
                  data-index={virtualRow.index}
                  role="option"
                  aria-selected={selectedId === conversation.id}
                >
                  <ConversationListItem
                    conversation={conversation}
                    isSelected={selectedId === conversation.id}
                    onClick={() => onSelect(conversation.id)}
                    bulkMode={bulkMode}
                    isChecked={selectedIds.has(conversation.id)}
                    onCheckedChange={(checked) => {
                      const newSelection = new Set(selectedIds)
                      if (checked) {
                        newSelection.add(conversation.id)
                      } else {
                        newSelection.delete(conversation.id)
                      }
                      onSelectionChange?.(newSelection)
                    }}
                  />
                </div>
              )
            })}
          </div>
        )}

        {/* Loading more indicator */}
        {isFetchingNextPage && (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="ml-2 text-sm text-muted-foreground">Loading more...</span>
          </div>
        )}
      </div>

      {/* Delete confirmation dialog */}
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
    </div>
  )
}
