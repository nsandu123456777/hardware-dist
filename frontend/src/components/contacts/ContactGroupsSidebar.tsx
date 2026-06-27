/**
 * ContactGroupsSidebar.tsx - Popover Content for Contact Groups Navigation
 *
 * This component provides the content for a popover that displays contact groups
 * in a navigable, sortable list. It's designed to be rendered inside a Radix
 * Popover, which allows it to escape container overflow constraints.
 *
 * Features:
 * - View all contact groups with colored indicators
 * - Navigate to "All Contacts" or specific group pages
 * - Drag-and-drop reordering of groups
 * - Edit and delete groups via inline menu
 * - Smart groups indicated with sparkle icon
 * - Shows member count for each group
 *
 * Key interactions:
 * - Click group name to navigate to group detail page
 * - Drag handle to reorder groups
 * - Three-dot menu for edit/delete actions
 *
 * Uses @dnd-kit for accessible drag-and-drop functionality.
 *
 * @module ContactGroupsSidebar
 */

import { useState, useCallback, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Users, Plus, GripVertical, MoreHorizontal, Pencil, Trash2, Loader2, Sparkles } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useContactGroups, useReorderContactGroups, useDeleteContactGroup } from '@/hooks/api'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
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
import { toast } from 'sonner'
import type { ContactGroup } from '@/types/api'
import type { DragEndEvent } from '@dnd-kit/core'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

/**
 * Props for the SortableGroupItem component
 *
 * @property group - The group data to display
 * @property isActive - Whether this group is currently being viewed
 * @property onClick - Callback when the group name is clicked
 * @property onEdit - Callback to open the edit dialog
 * @property onDelete - Callback to open the delete confirmation
 */
interface SortableGroupItemProps {
  group: ContactGroup
  isActive: boolean
  onClick: () => void
  onEdit: () => void
  onDelete: () => void
}

/**
 * SortableGroupItem - A single draggable group item in the list
 *
 * This component wraps a group item with drag-and-drop functionality
 * from @dnd-kit. It handles:
 * - Drag handle for reordering
 * - Visual feedback during drag
 * - Group color indicator
 * - Smart group badge (sparkle icon)
 * - Member count
 * - Action menu (edit/delete)
 */
function SortableGroupItem({ group, isActive, onClick, onEdit, onDelete }: SortableGroupItemProps) {
  // useSortable provides drag-and-drop functionality
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: group.id })

  // Apply transform and transition for smooth dragging
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center gap-1 px-2 py-1.5 rounded-md cursor-pointer transition-colors group/item',
        isActive ? 'bg-accent' : 'hover:bg-accent/50',
        isDragging && 'opacity-50' // Reduce opacity while dragging
      )}
    >
      {/* Drag handle - only visible on hover */}
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing p-0.5 opacity-0 group-hover/item:opacity-60 hover:opacity-100 transition-opacity"
      >
        <GripVertical className="h-3 w-3" />
      </button>

      {/* Color dot with optional smart group indicator */}
      <div className="relative shrink-0">
        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: group.color }} />
        {/* Smart groups show a sparkle icon */}
        {group.type === 'smart' && <Sparkles className="absolute -top-1 -right-1 h-2 w-2 text-amber-500" />}
      </div>

      {/* Group name - clickable to navigate */}
      <span className="flex-1 text-sm truncate" onClick={onClick}>
        {group.name}
      </span>

      {/* Member count */}
      {/* Smart groups show ~ prefix to indicate dynamic count */}
      <span
        className="text-xs text-muted-foreground tabular-nums"
        title={group.type === 'smart' ? 'Dynamic count' : undefined}
      >
        {group.type === 'smart' ? '~' : ''}
        {group.memberCount ?? 0}
      </span>

      {/* Actions dropdown menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="p-0.5 opacity-0 group-hover/item:opacity-60 hover:opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-3 w-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-32">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil className="h-3 w-3 mr-2" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onDelete} className="text-destructive">
            <Trash2 className="h-3 w-3 mr-2" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/**
 * Props for the ContactGroupsPopoverContent component
 *
 * @property onCreateGroup - Callback to open the create group dialog
 * @property onEditGroup - Callback to open the edit group dialog
 * @property onClose - Callback to close the popover
 */
interface ContactGroupsPopoverContentProps {
  onCreateGroup: () => void
  onEditGroup: (group: ContactGroup) => void
  onClose: () => void
}

/**
 * ContactGroupsPopoverContent - Main content for the groups popover
 *
 * This component is designed to be rendered inside a Radix Popover.
 * Being in a Portal allows it to escape overflow constraints.
 *
 * Layout:
 * 1. Header ("Contact Groups")
 * 2. "All Contacts" navigation item
 * 3. Sortable list of groups
 * 4. "Create Group" button
 * 5. Delete confirmation dialog (rendered but hidden until needed)
 */
export function ContactGroupsPopoverContent({ onCreateGroup, onEditGroup, onClose }: ContactGroupsPopoverContentProps) {
  const navigate = useNavigate()
  const location = useLocation()

  // Local state for groups (allows optimistic reorder updates)
  const [localGroups, setLocalGroups] = useState<ContactGroup[]>([])

  // Group pending deletion (for confirmation dialog)
  const [deleteConfirmGroup, setDeleteConfirmGroup] = useState<ContactGroup | null>(null)

  // Data fetching and mutations
  const { data: groups = [], isLoading } = useContactGroups()
  const reorderGroups = useReorderContactGroups()
  const deleteGroup = useDeleteContactGroup()

  /**
   * Sync local groups with fetched data
   * Local state allows optimistic updates during drag operations
   */
  useEffect(() => {
    setLocalGroups(groups)
  }, [groups])

  /**
   * Configure drag-and-drop sensors
   * - PointerSensor: Mouse/touch drag with 5px activation distance
   * - KeyboardSensor: Keyboard navigation support (accessibility)
   */
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 }, // Prevent accidental drags
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  /**
   * Handle drag end - reorder groups
   * Uses optimistic update pattern: update UI immediately, then sync to server
   */
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      const oldIndex = localGroups.findIndex((g) => g.id === active.id)
      const newIndex = localGroups.findIndex((g) => g.id === over.id)

      // Optimistically update local state
      const newOrder = arrayMove(localGroups, oldIndex, newIndex)
      setLocalGroups(newOrder)

      // Persist to server
      try {
        await reorderGroups.mutateAsync(newOrder.map((g) => g.id))
      } catch {
        toast.error('Failed to reorder groups')
        // Revert on error
        setLocalGroups(groups)
      }
    }
  }

  /**
   * Handle deleting a group after confirmation
   */
  const handleDeleteGroup = async () => {
    if (!deleteConfirmGroup) return
    try {
      await deleteGroup.mutateAsync(deleteConfirmGroup.id)
      toast.success('Group deleted')
      setDeleteConfirmGroup(null)
    } catch {
      toast.error('Failed to delete group')
    }
  }

  /**
   * Navigate to a specific group and close the popover
   */
  const handleGroupClick = useCallback(
    (groupId: string) => {
      navigate(`/contacts/groups/${groupId}`)
      onClose()
    },
    [navigate, onClose]
  )

  /**
   * Navigate to all contacts and close the popover
   */
  const handleAllContactsClick = useCallback(() => {
    navigate('/contacts')
    onClose()
  }, [navigate, onClose])

  // Determine current active page for highlighting
  // Check if currently viewing a specific group detail page
  const groupDetailMatch = location.pathname.match(/^\/contacts\/groups\/([^/]+)$/)
  const currentGroupId = groupDetailMatch ? groupDetailMatch[1] : null
  const isOnContactsPage = location.pathname === '/contacts'

  return (
    <div>
      {/* Header */}
      <div className="px-3 pb-2">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Contact Groups</h4>
      </div>

      {/* All Contacts Navigation Item */}
      {/* Highlighted when on /contacts page without a group filter */}
      <div
        className={cn(
          'flex items-center gap-2 px-3 py-1.5 cursor-pointer transition-colors',
          isOnContactsPage && !currentGroupId ? 'bg-accent' : 'hover:bg-accent/50'
        )}
        onClick={handleAllContactsClick}
      >
        <Users className="h-4 w-4" />
        <span className="flex-1 text-sm">All Contacts</span>
      </div>

      {/* Separator */}
      <div className="h-px bg-border my-2" />

      {/* Groups List */}
      {/* Scrollable with max height to prevent overflow */}
      <div className="px-1 max-h-64 overflow-y-auto">
        {isLoading ? (
          <div className="px-3 py-2 text-sm text-muted-foreground">Loading...</div>
        ) : localGroups.length === 0 ? (
          <div className="px-3 py-2 text-sm text-muted-foreground">No groups yet</div>
        ) : (
          // Drag-and-drop context wraps the sortable list
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={localGroups.map((g) => g.id)} strategy={verticalListSortingStrategy}>
              {localGroups.map((group) => (
                <SortableGroupItem
                  key={group.id}
                  group={group}
                  isActive={currentGroupId === group.id}
                  onClick={() => handleGroupClick(group.id)}
                  onEdit={() => {
                    onEditGroup(group)
                    onClose()
                  }}
                  onDelete={() => setDeleteConfirmGroup(group)}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Separator */}
      <div className="h-px bg-border my-2" />

      {/* Create New Group Button */}
      <Button
        variant="ghost"
        className="w-full justify-start gap-2 px-3 h-8"
        onClick={() => {
          onCreateGroup()
          onClose()
        }}
      >
        <Plus className="h-4 w-4" />
        <span className="text-sm">Create Group</span>
      </Button>

      {/* Delete Confirmation Dialog */}
      {/* AlertDialog provides accessible confirmation UI */}
      <AlertDialog open={!!deleteConfirmGroup} onOpenChange={(open) => !open && setDeleteConfirmGroup(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteConfirmGroup?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {/* Show member count context in confirmation message */}
              {deleteConfirmGroup?.memberCount
                ? `This will remove ${deleteConfirmGroup.memberCount} contact${deleteConfirmGroup.memberCount === 1 ? '' : 's'} from this group. The contacts themselves will not be deleted.`
                : 'This group has no contacts.'}{' '}
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteGroup}
              disabled={deleteGroup.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteGroup.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
