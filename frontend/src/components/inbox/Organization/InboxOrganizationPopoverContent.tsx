import { useState, useCallback, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Folder, Tag, Plus, Inbox, Sparkles } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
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
import type { DragEndEvent } from '@dnd-kit/core'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { SortableOrganizationItem } from './SortableOrganizationItem'
import { SmartFolderDialog } from './SmartFolderDialog'
import type { InboxFolder } from '@/hooks/api/useInboxFolders'
import { useInboxFolders, useReorderInboxFolders, useDeleteInboxFolder } from '@/hooks/api/useInboxFolders'
import type { InboxTag } from '@/hooks/api/useInboxTags'
import { useInboxTags, useReorderInboxTags, useDeleteInboxTag } from '@/hooks/api/useInboxTags'

interface InboxOrganizationPopoverContentProps {
  onCreateFolder: () => void
  onEditFolder: (folder: InboxFolder) => void
  onCreateTag: () => void
  onEditTag: (tag: InboxTag) => void
  onClose: () => void
}

export function InboxOrganizationPopoverContent({
  onCreateFolder,
  onEditFolder,
  onCreateTag,
  onEditTag,
  onClose,
}: InboxOrganizationPopoverContentProps) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [localFolders, setLocalFolders] = useState<InboxFolder[]>([])
  const [localTags, setLocalTags] = useState<InboxTag[]>([])
  const [deleteItem, setDeleteItem] = useState<{ type: 'folder' | 'tag'; item: InboxFolder | InboxTag } | null>(null)
  const [smartFolderDialogOpen, setSmartFolderDialogOpen] = useState(false)

  // Get current filter from URL params
  const selectedFolderId = searchParams.get('folderId')
  const selectedTagId = searchParams.get('tagId')

  const { data: folders = [], isLoading: loadingFolders } = useInboxFolders()
  const { data: tags = [], isLoading: loadingTags } = useInboxTags()
  const reorderFolders = useReorderInboxFolders()
  const reorderTags = useReorderInboxTags()
  const deleteFolder = useDeleteInboxFolder()
  const deleteTag = useDeleteInboxTag()

  useEffect(() => {
    setLocalFolders(folders)
  }, [folders])
  useEffect(() => {
    setLocalTags(tags)
  }, [tags])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleFolderDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      const oldIndex = localFolders.findIndex((f) => f.id === active.id)
      const newIndex = localFolders.findIndex((f) => f.id === over.id)
      const newOrder = arrayMove(localFolders, oldIndex, newIndex)
      setLocalFolders(newOrder)
      try {
        await reorderFolders.mutateAsync(newOrder.map((f) => f.id))
      } catch {
        toast.error('Failed to reorder folders')
        setLocalFolders(folders)
      }
    }
  }

  const handleTagDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      const oldIndex = localTags.findIndex((t) => t.id === active.id)
      const newIndex = localTags.findIndex((t) => t.id === over.id)
      const newOrder = arrayMove(localTags, oldIndex, newIndex)
      setLocalTags(newOrder)
      try {
        await reorderTags.mutateAsync(newOrder.map((t) => t.id))
      } catch {
        toast.error('Failed to reorder tags')
        setLocalTags(tags)
      }
    }
  }

  const handleDelete = async () => {
    if (!deleteItem) return
    try {
      if (deleteItem.type === 'folder') {
        await deleteFolder.mutateAsync(deleteItem.item.id)
        toast.success('Folder deleted')
      } else {
        await deleteTag.mutateAsync(deleteItem.item.id)
        toast.success('Tag deleted')
      }
      setDeleteItem(null)
    } catch {
      toast.error(`Failed to delete ${deleteItem.type}`)
    }
  }

  const handleFolderClick = useCallback(
    (folderId: string) => {
      navigate(`/inbox?folderId=${folderId}`)
      onClose()
    },
    [navigate, onClose]
  )

  const handleTagClick = useCallback(
    (tagId: string) => {
      navigate(`/inbox?tagId=${tagId}`)
      onClose()
    },
    [navigate, onClose]
  )

  const handleAllClick = useCallback(() => {
    navigate('/inbox')
    onClose()
  }, [navigate, onClose])

  return (
    <div>
      {/* All Conversations */}
      <div
        className={cn(
          'flex items-center gap-2 px-3 py-1.5 cursor-pointer transition-colors',
          !selectedFolderId && !selectedTagId ? 'bg-accent' : 'hover:bg-accent/50'
        )}
        onClick={handleAllClick}
      >
        <Inbox className="h-4 w-4" />
        <span className="flex-1 text-sm">All Conversations</span>
      </div>

      {/* Folders Section */}
      <div className="mt-3">
        <div className="px-3 pb-2 flex items-center justify-between">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <Folder className="h-3 w-3" />
            Folders
          </h4>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5"
              onClick={() => setSmartFolderDialogOpen(true)}
              title="Create smart folder"
            >
              <Sparkles className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5"
              onClick={() => {
                onCreateFolder()
                onClose()
              }}
              title="Create folder"
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>
        <div className="px-1 max-h-40 overflow-y-auto">
          {loadingFolders ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">Loading...</div>
          ) : localFolders.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">No folders yet</div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleFolderDragEnd}>
              <SortableContext items={localFolders.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                {localFolders.map((folder) => (
                  <SortableOrganizationItem
                    key={folder.id}
                    id={folder.id}
                    name={folder.name}
                    color={folder.color}
                    count={folder.conversationCount}
                    isActive={selectedFolderId === folder.id}
                    isSmart={folder.type === 'smart'}
                    onClick={() => handleFolderClick(folder.id)}
                    onEdit={() => {
                      onEditFolder(folder)
                      onClose()
                    }}
                    onDelete={() => setDeleteItem({ type: 'folder', item: folder })}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}
        </div>
      </div>

      <div className="h-px bg-border my-2" />

      {/* Tags Section */}
      <div>
        <div className="px-3 pb-2 flex items-center justify-between">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <Tag className="h-3 w-3" />
            Tags
          </h4>
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5"
            onClick={() => {
              onCreateTag()
              onClose()
            }}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
        <div className="px-1 max-h-40 overflow-y-auto">
          {loadingTags ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">Loading...</div>
          ) : localTags.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">No tags yet</div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleTagDragEnd}>
              <SortableContext items={localTags.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                {localTags.map((tag) => (
                  <SortableOrganizationItem
                    key={tag.id}
                    id={tag.id}
                    name={tag.name}
                    color={tag.color}
                    count={tag.conversationCount}
                    isActive={selectedTagId === tag.id}
                    onClick={() => handleTagClick(tag.id)}
                    onEdit={() => {
                      onEditTag(tag)
                      onClose()
                    }}
                    onDelete={() => setDeleteItem({ type: 'tag', item: tag })}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}
        </div>
      </div>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteItem} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteItem?.item.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the {deleteItem?.type} but conversations will remain. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Smart Folder Dialog */}
      <SmartFolderDialog open={smartFolderDialogOpen} onOpenChange={setSmartFolderDialogOpen} />
    </div>
  )
}
