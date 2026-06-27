import { useState, useMemo } from 'react'
import type { DragEndEvent } from '@dnd-kit/core'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Star, Trash2, GripVertical, Play, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
import { Lightbox } from '@/components/ui/lightbox'
import { MediaUploadZone } from './MediaUploadZone'
import type { VehicleMediaItem } from '@/hooks/api/useVehicleMedia'
import {
  useVehicleMedia,
  useDeleteVehicleMedia,
  useReorderVehicleMedia,
  useSetPrimaryMedia,
} from '@/hooks/api/useVehicleMedia'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface SortableMediaItemProps {
  item: VehicleMediaItem
  onView: () => void
  onDelete: () => void
  onSetPrimary: () => void
}

function SortableMediaItem({ item, onView, onDelete, onSetPrimary }: SortableMediaItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const isImage = item.type === 'PHOTO'
  const isVideo = item.type === 'VIDEO'

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'relative group rounded-lg overflow-hidden bg-muted aspect-square',
        isDragging && 'opacity-50 z-50'
      )}
    >
      {/* Thumbnail */}
      {isImage ? (
        <img
          src={item.thumbnailUrl || item.url}
          alt={item.altText || item.filename}
          className="w-full h-full object-cover cursor-pointer"
          onClick={onView}
        />
      ) : isVideo ? (
        <div className="w-full h-full flex items-center justify-center bg-muted cursor-pointer" onClick={onView}>
          <Play className="h-12 w-12 text-muted-foreground" />
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-muted">
          <FileText className="h-12 w-12 text-muted-foreground" />
        </div>
      )}

      {/* Primary Badge */}
      {item.isPrimary && (
        <Badge className="absolute top-2 left-2 bg-yellow-500">
          <Star className="h-3 w-3 mr-1" />
          Primary
        </Badge>
      )}

      {/* Drag Handle & Actions */}
      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col">
        {/* Drag Handle */}
        <div
          {...attributes}
          {...listeners}
          className="flex-1 flex items-center justify-center cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-8 w-8 text-white" />
        </div>

        {/* Actions */}
        <div className="flex justify-center gap-1 p-2">
          {isImage && !item.isPrimary && (
            <Button
              size="icon"
              variant="secondary"
              className="h-8 w-8"
              onClick={(e) => {
                e.stopPropagation()
                onSetPrimary()
              }}
              title="Set as primary"
            >
              <Star className="h-4 w-4" />
            </Button>
          )}
          <Button
            size="icon"
            variant="destructive"
            className="h-8 w-8"
            onClick={(e) => {
              e.stopPropagation()
              onDelete()
            }}
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

interface VehicleMediaGalleryProps {
  vehicleId: string
}

export function VehicleMediaGallery({ vehicleId }: VehicleMediaGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [deleteConfirm, setDeleteConfirm] = useState<VehicleMediaItem | null>(null)

  const { data: items = [], isLoading } = useVehicleMedia(vehicleId)
  const deleteMutation = useDeleteVehicleMedia()
  const reorderMutation = useReorderVehicleMedia()
  const setPrimaryMutation = useSetPrimaryMedia()

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const imageItems = useMemo(() => items.filter((item) => item.type === 'PHOTO'), [items])

  const lightboxImages = useMemo(
    () =>
      imageItems.map((item) => ({
        url: item.url,
        alt: item.altText || item.filename,
        caption: item.caption || undefined,
      })),
    [imageItems]
  )

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = items.findIndex((item) => item.id === active.id)
    const newIndex = items.findIndex((item) => item.id === over.id)

    if (oldIndex === -1 || newIndex === -1) return

    const newItems = arrayMove(items, oldIndex, newIndex)
    const reorderData = newItems.map((item, index) => ({
      id: item.id,
      sortOrder: index,
    }))

    try {
      await reorderMutation.mutateAsync({ vehicleId, items: reorderData })
    } catch (_error) {
      toast.error('Failed to reorder media')
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm) return

    try {
      await deleteMutation.mutateAsync({ vehicleId, mediaId: deleteConfirm.id })
      toast.success('Media deleted')
      setDeleteConfirm(null)
    } catch (_error) {
      toast.error('Failed to delete media')
    }
  }

  const handleSetPrimary = async (item: VehicleMediaItem) => {
    try {
      await setPrimaryMutation.mutateAsync({ vehicleId, mediaId: item.id })
      toast.success('Primary image updated')
    } catch (_error) {
      toast.error('Failed to set primary image')
    }
  }

  const handleView = (item: VehicleMediaItem) => {
    const index = imageItems.findIndex((i) => i.id === item.id)
    if (index !== -1) {
      setLightboxIndex(index)
      setLightboxOpen(true)
    }
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="aspect-square bg-muted rounded-lg animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Upload Zone */}
      <MediaUploadZone vehicleId={vehicleId} />

      {/* Gallery Grid */}
      {items.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={items.map((i) => i.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {items.map((item) => (
                <SortableMediaItem
                  key={item.id}
                  item={item}
                  onView={() => handleView(item)}
                  onDelete={() => setDeleteConfirm(item)}
                  onSetPrimary={() => handleSetPrimary(item)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {items.length === 0 && (
        <p className="text-center text-muted-foreground py-8">
          No media uploaded yet. Drag and drop files above to get started.
        </p>
      )}

      {/* Lightbox */}
      <Lightbox
        images={lightboxImages}
        initialIndex={lightboxIndex}
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Media?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deleteConfirm?.filename}" from the vehicle gallery. This action cannot be
              undone.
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
    </div>
  )
}
