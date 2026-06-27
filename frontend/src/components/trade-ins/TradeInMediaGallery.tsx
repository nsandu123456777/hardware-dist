import { useState, useMemo, useCallback } from 'react'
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
import { useDropzone } from 'react-dropzone'
import { Star, Trash2, GripVertical, Play, FileText, Upload, X, Loader2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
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
import {
  useTradeInMedia,
  useUploadTradeInMedia,
  useDeleteTradeInMedia,
  useReorderTradeInMedia,
  useSetPrimaryTradeInMedia,
} from '@/hooks/api/useTradeInMedia'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import type { TradeInMediaItem } from '@/types/trade-in'
import { DOCUMENT_SLOT_CONFIGS } from '@/types/trade-in-media'

const DOCUMENT_TYPES = new Set<string>(DOCUMENT_SLOT_CONFIGS.map((c) => c.type))

const ACCEPTED_TYPES = {
  'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  'video/*': ['.mp4', '.webm', '.mov'],
  'application/pdf': ['.pdf'],
}

const MAX_SIZE = 50 * 1024 * 1024 // 50MB

/**
 * Gallery filter categories - uses base categories for filtering
 * Extended photo types (front_left, vin_plate, etc.) are grouped under their parent category
 */
type GalleryFilterCategory = 'all' | 'exterior' | 'interior' | 'damage' | 'documents'

const CATEGORY_LABELS: Record<GalleryFilterCategory, string> = {
  all: 'All',
  exterior: 'Exterior',
  interior: 'Interior',
  damage: 'Damage',
  documents: 'Documents',
}

/**
 * Maps extended photo types to their base category for filtering
 */
function getBaseCategory(category: string | null): GalleryFilterCategory | null {
  if (!category) return null

  // Already a base category
  if (['exterior', 'interior', 'damage', 'documents'].includes(category)) {
    return category as GalleryFilterCategory
  }

  // Map extended photo types to base categories
  const interiorTypes = ['dashboard', 'interior_front', 'interior_rear', 'cargo']
  if (interiorTypes.includes(category)) return 'interior'

  // Document types
  const documentTypes = [
    'roadworthy_certificate',
    'finance_clearance_letter',
    'natis_document',
    'registration_document',
    'service_history',
    'purchase_agreement',
    'settlement_letter',
    'other',
  ]
  if (documentTypes.includes(category)) return 'documents'

  // Everything else is exterior (corners, VIN, odometer, tires, etc.)
  return 'exterior'
}

interface UploadingFile {
  file: File
  progress: number
  error?: string
}

interface SortableMediaItemProps {
  item: TradeInMediaItem
  onView: () => void
  onDelete: () => void
  onSetPrimary: () => void
  viewOnly?: boolean
}

function SortableMediaItem({ item, onView, onDelete, onSetPrimary, viewOnly = false }: SortableMediaItemProps) {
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

      {/* Category Badge */}
      {item.category && (
        <Badge variant="secondary" className="absolute top-2 right-2 text-[10px]">
          {CATEGORY_LABELS[getBaseCategory(item.category) || 'exterior']}
        </Badge>
      )}

      {/* Drag Handle & Actions */}
      {!viewOnly && (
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
      )}
    </div>
  )
}

interface TradeInMediaGalleryProps {
  tradeInId: string
  /** View-only mode disables uploads and editing */
  viewOnly?: boolean
  /** Show only photos (exclude documents) */
  photosOnly?: boolean
}

export function TradeInMediaGallery({ tradeInId, viewOnly = false, photosOnly = false }: TradeInMediaGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [deleteConfirm, setDeleteConfirm] = useState<TradeInMediaItem | null>(null)
  const [uploading, setUploading] = useState<UploadingFile[]>([])
  const [selectedCategory, setSelectedCategory] = useState<GalleryFilterCategory>('all')

  const { data: items = [], isLoading } = useTradeInMedia(tradeInId)
  const uploadMutation = useUploadTradeInMedia()
  const deleteMutation = useDeleteTradeInMedia()
  const reorderMutation = useReorderTradeInMedia()
  const setPrimaryMutation = useSetPrimaryTradeInMedia()

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  // Filter out documents if photosOnly mode
  const baseItems = useMemo(() => {
    if (!photosOnly) return items
    return items.filter((item) => !item.category || !DOCUMENT_TYPES.has(item.category))
  }, [items, photosOnly])

  // Filter items by category (maps extended types to base categories)
  const filteredItems = useMemo(() => {
    if (selectedCategory === 'all') return baseItems
    return baseItems.filter((item) => getBaseCategory(item.category) === selectedCategory)
  }, [baseItems, selectedCategory])

  const imageItems = useMemo(() => filteredItems.filter((item) => item.type === 'PHOTO'), [filteredItems])

  const lightboxImages = useMemo(
    () =>
      imageItems.map((item) => ({
        url: item.url,
        alt: item.altText || item.filename,
        caption: item.caption || undefined,
      })),
    [imageItems]
  )

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return

      // Add files to uploading state
      const newUploading = acceptedFiles.map((file) => ({
        file,
        progress: 0,
      }))
      setUploading((prev) => [...prev, ...newUploading])

      // Upload each file
      for (const file of acceptedFiles) {
        try {
          setUploading((prev) => prev.map((u) => (u.file === file ? { ...u, progress: 30 } : u)))

          await uploadMutation.mutateAsync({ tradeInId, file })

          setUploading((prev) => prev.map((u) => (u.file === file ? { ...u, progress: 100 } : u)))

          // Remove from uploading after short delay
          setTimeout(() => {
            setUploading((prev) => prev.filter((u) => u.file !== file))
          }, 500)
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Upload failed'
          setUploading((prev) => prev.map((u) => (u.file === file ? { ...u, error: errorMessage } : u)))
          toast.error(`Failed to upload ${file.name}`)
        }
      }
    },
    [tradeInId, uploadMutation]
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE,
    multiple: true,
  })

  const removeFromUploading = (file: File) => {
    setUploading((prev) => prev.filter((u) => u.file !== file))
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = filteredItems.findIndex((item) => item.id === active.id)
    const newIndex = filteredItems.findIndex((item) => item.id === over.id)

    if (oldIndex === -1 || newIndex === -1) return

    const newItems = arrayMove(filteredItems, oldIndex, newIndex)
    const reorderData = newItems.map((item, index) => ({
      id: item.id,
      sortOrder: index,
    }))

    try {
      await reorderMutation.mutateAsync({ tradeInId, items: reorderData })
    } catch {
      toast.error('Failed to reorder media')
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm) return

    try {
      await deleteMutation.mutateAsync({ tradeInId, mediaId: deleteConfirm.id })
      toast.success('Media deleted')
      setDeleteConfirm(null)
    } catch {
      toast.error('Failed to delete media')
    }
  }

  const handleSetPrimary = async (item: TradeInMediaItem) => {
    try {
      await setPrimaryMutation.mutateAsync({ tradeInId, mediaId: item.id })
      toast.success('Primary image updated')
    } catch {
      toast.error('Failed to set primary image')
    }
  }

  const handleView = (item: TradeInMediaItem) => {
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
      {/* Upload Zone - only show when not view-only */}
      {!viewOnly && (
        <div
          {...getRootProps()}
          className={cn(
            'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
            isDragActive && !isDragReject && 'border-primary bg-primary/5',
            isDragReject && 'border-destructive bg-destructive/5',
            !isDragActive && 'border-muted-foreground/25 hover:border-muted-foreground/50'
          )}
        >
          <input {...getInputProps()} />
          <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
          {isDragActive ? (
            isDragReject ? (
              <p className="text-destructive">Some files are not supported</p>
            ) : (
              <p className="text-primary">Drop files here...</p>
            )
          ) : (
            <>
              <p className="text-muted-foreground">Drag & drop files here, or click to select</p>
              <p className="text-sm text-muted-foreground mt-1">Supports images, videos, and PDFs (max 50MB)</p>
            </>
          )}
        </div>
      )}

      {/* Upload Progress */}
      {!viewOnly && uploading.length > 0 && (
        <div className="space-y-2">
          {uploading.map((item, index) => (
            <div key={`${item.file.name}-${index}`} className="flex items-center gap-3 p-3 bg-muted rounded-lg">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.file.name}</p>
                {item.error ? (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {item.error}
                  </p>
                ) : (
                  <Progress value={item.progress} className="h-1 mt-1" />
                )}
              </div>
              {item.error ? (
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeFromUploading(item.file)}>
                  <X className="h-4 w-4" />
                </Button>
              ) : item.progress < 100 ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : null}
            </div>
          ))}
        </div>
      )}

      {/* Category Filter */}
      {baseItems.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CATEGORY_LABELS) as GalleryFilterCategory[]).map((category) => {
            // Hide documents filter in photosOnly mode
            if (photosOnly && category === 'documents') return null
            const count =
              category === 'all'
                ? baseItems.length
                : baseItems.filter((i) => getBaseCategory(i.category) === category).length
            if (category !== 'all' && count === 0) return null
            return (
              <Button
                key={category}
                variant={selectedCategory === category ? 'default' : 'outline'}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setSelectedCategory(category)}
              >
                {CATEGORY_LABELS[category]}
                <Badge variant="secondary" className="ml-1.5 text-[10px] px-1">
                  {count}
                </Badge>
              </Button>
            )
          })}
        </div>
      )}

      {/* Gallery Grid */}
      {filteredItems.length > 0 &&
        (viewOnly ? (
          // View-only mode: no drag-and-drop
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {filteredItems.map((item) => (
              <SortableMediaItem
                key={item.id}
                item={item}
                onView={() => handleView(item)}
                onDelete={() => setDeleteConfirm(item)}
                onSetPrimary={() => handleSetPrimary(item)}
                viewOnly
              />
            ))}
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={filteredItems.map((i) => i.id)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {filteredItems.map((item) => (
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
        ))}

      {baseItems.length === 0 && (
        <p className="text-center text-muted-foreground py-8">
          {viewOnly ? 'No photos uploaded yet.' : 'No media uploaded yet. Drag and drop files above to get started.'}
        </p>
      )}

      {baseItems.length > 0 && filteredItems.length === 0 && (
        <p className="text-center text-muted-foreground py-8">
          No {CATEGORY_LABELS[selectedCategory].toLowerCase()} media found.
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
              This will permanently delete "{deleteConfirm?.filename}" from the trade-in gallery. This action cannot be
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
