# Plan 02-06: Media Gallery Component

## Objective

Create the frontend media gallery component for vehicles with drag-drop upload, reordering, primary selection, and lightbox view.

## Requirements Addressed

- **AUTO-06.6**: Media gallery component (lightbox with thumbnails, reordering)
- **AUTO-06.7**: Drag-drop upload (upload multiple files via drag-drop)

## Dependencies

- **02-03**: Vehicle media API must be available
- **02-05**: Vehicle detail page (gallery will be integrated there)

## Must Have (Observable Truths)

1. Gallery displays vehicle images in sortable grid
2. Drag-drop upload zone accepts files
3. Files can be reordered via drag-and-drop
4. Primary image can be selected
5. Clicking image opens lightbox
6. Delete removes image from gallery and storage

---

## Tasks

### Task 1: Create Vehicle Media API Hook

**File:** `frontend/src/hooks/api/useVehicleMedia.ts`
**Action:** Create React Query hooks for media operations

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface VehicleMediaItem {
  id: string;
  vehicleId: string;
  type: 'PHOTO' | 'VIDEO' | 'DOCUMENT' | 'TOUR_360';
  filename: string;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  size: number;
  sortOrder: number;
  isPrimary: boolean;
  caption: string | null;
  altText: string | null;
  width: number | null;
  height: number | null;
  createdAt: string;
}

const MEDIA_KEY = 'vehicle-media';

export function useVehicleMedia(vehicleId: string) {
  return useQuery({
    queryKey: [MEDIA_KEY, vehicleId],
    queryFn: async () => {
      const response = await api.get<{ items: VehicleMediaItem[] }>(
        `/automotive/vehicles/${vehicleId}/media`
      );
      return response.data.items;
    },
    enabled: !!vehicleId,
  });
}

export function useUploadVehicleMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      vehicleId,
      file,
      caption,
      altText,
    }: {
      vehicleId: string;
      file: File;
      caption?: string;
      altText?: string;
    }) => {
      const formData = new FormData();
      formData.append('file', file);
      if (caption) formData.append('caption', caption);
      if (altText) formData.append('altText', altText);

      const response = await api.post<{ item: VehicleMediaItem }>(
        `/automotive/vehicles/${vehicleId}/media`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return response.data.item;
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] });
      queryClient.invalidateQueries({ queryKey: ['vehicles', vehicleId] });
    },
  });
}

export function useDeleteVehicleMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ vehicleId, mediaId }: { vehicleId: string; mediaId: string }) => {
      await api.delete(`/automotive/vehicles/${vehicleId}/media/${mediaId}`);
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] });
      queryClient.invalidateQueries({ queryKey: ['vehicles', vehicleId] });
    },
  });
}

export function useReorderVehicleMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      vehicleId,
      items,
    }: {
      vehicleId: string;
      items: Array<{ id: string; sortOrder: number }>;
    }) => {
      const response = await api.patch<{ items: VehicleMediaItem[] }>(
        `/automotive/vehicles/${vehicleId}/media/reorder`,
        { items }
      );
      return response.data.items;
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] });
    },
  });
}

export function useSetPrimaryMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ vehicleId, mediaId }: { vehicleId: string; mediaId: string }) => {
      const response = await api.patch<{ item: VehicleMediaItem }>(
        `/automotive/vehicles/${vehicleId}/media/primary`,
        { mediaId }
      );
      return response.data.item;
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] });
      queryClient.invalidateQueries({ queryKey: ['vehicles', vehicleId] });
    },
  });
}

export function useUpdateVehicleMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      vehicleId,
      mediaId,
      data,
    }: {
      vehicleId: string;
      mediaId: string;
      data: { caption?: string | null; altText?: string | null };
    }) => {
      const response = await api.patch<{ item: VehicleMediaItem }>(
        `/automotive/vehicles/${vehicleId}/media/${mediaId}`,
        data
      );
      return response.data.item;
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] });
    },
  });
}
```

**Verify:** Hooks compile and work with API
**Done:** Vehicle media API hooks

---

### Task 2: Create Lightbox Component

**File:** `frontend/src/components/ui/lightbox.tsx`
**Action:** Create lightbox for image viewing

```typescript
import { useState, useEffect, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';

interface LightboxImage {
  url: string;
  alt?: string;
  caption?: string;
}

interface LightboxProps {
  images: LightboxImage[];
  initialIndex?: number;
  open: boolean;
  onClose: () => void;
}

export function Lightbox({ images, initialIndex = 0, open, onClose }: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setCurrentIndex(initialIndex);
    setZoom(1);
  }, [initialIndex, open]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!open) return;
      switch (e.key) {
        case 'Escape':
          onClose();
          break;
        case 'ArrowLeft':
          setCurrentIndex((i) => (i > 0 ? i - 1 : images.length - 1));
          setZoom(1);
          break;
        case 'ArrowRight':
          setCurrentIndex((i) => (i < images.length - 1 ? i + 1 : 0));
          setZoom(1);
          break;
      }
    },
    [open, images.length, onClose]
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (!open || images.length === 0) return null;

  const currentImage = images[currentIndex];

  const goToPrev = () => {
    setCurrentIndex((i) => (i > 0 ? i - 1 : images.length - 1));
    setZoom(1);
  };

  const goToNext = () => {
    setCurrentIndex((i) => (i < images.length - 1 ? i + 1 : 0));
    setZoom(1);
  };

  const toggleZoom = () => {
    setZoom((z) => (z === 1 ? 2 : 1));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex flex-col"
      onClick={onClose}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 text-white">
        <span className="text-sm">
          {currentIndex + 1} / {images.length}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => {
              e.stopPropagation();
              toggleZoom();
            }}
          >
            {zoom === 1 ? <ZoomIn className="h-5 w-5" /> : <ZoomOut className="h-5 w-5" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Image */}
      <div
        className="flex-1 flex items-center justify-center overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={currentImage.url}
          alt={currentImage.alt || ''}
          className={cn(
            'max-w-full max-h-full object-contain transition-transform',
            zoom === 2 && 'cursor-zoom-out'
          )}
          style={{ transform: `scale(${zoom})` }}
          onClick={toggleZoom}
        />
      </div>

      {/* Caption */}
      {currentImage.caption && (
        <div className="p-4 text-center text-white text-sm">
          {currentImage.caption}
        </div>
      )}

      {/* Navigation */}
      {images.length > 1 && (
        <>
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
            onClick={(e) => {
              e.stopPropagation();
              goToPrev();
            }}
          >
            <ChevronLeft className="h-8 w-8" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
            onClick={(e) => {
              e.stopPropagation();
              goToNext();
            }}
          >
            <ChevronRight className="h-8 w-8" />
          </Button>
        </>
      )}

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="flex justify-center gap-2 p-4 overflow-x-auto">
          {images.map((img, index) => (
            <button
              key={index}
              className={cn(
                'w-16 h-16 rounded overflow-hidden border-2 flex-shrink-0 transition-all',
                index === currentIndex ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'
              )}
              onClick={(e) => {
                e.stopPropagation();
                setCurrentIndex(index);
                setZoom(1);
              }}
            >
              <img src={img.url} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
```

**Verify:** Lightbox opens, navigates, zooms, closes
**Done:** Lightbox component with navigation and zoom

---

### Task 3: Create Upload Dropzone Component

**File:** `frontend/src/components/vehicles/MediaUploadZone.tsx`
**Action:** Create drag-drop upload zone

```typescript
import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, Loader2, AlertCircle } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useUploadVehicleMedia } from '@/hooks/api/useVehicleMedia';
import { toast } from 'sonner';

const ACCEPTED_TYPES = {
  'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  'video/*': ['.mp4', '.webm', '.mov'],
  'application/pdf': ['.pdf'],
};

const MAX_SIZE = 50 * 1024 * 1024; // 50MB

interface UploadingFile {
  file: File;
  progress: number;
  error?: string;
}

interface MediaUploadZoneProps {
  vehicleId: string;
  onUploadComplete?: () => void;
}

export function MediaUploadZone({ vehicleId, onUploadComplete }: MediaUploadZoneProps) {
  const [uploading, setUploading] = useState<UploadingFile[]>([]);
  const uploadMutation = useUploadVehicleMedia();

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;

      // Add files to uploading state
      const newUploading = acceptedFiles.map((file) => ({
        file,
        progress: 0,
      }));
      setUploading((prev) => [...prev, ...newUploading]);

      // Upload each file
      for (let i = 0; i < acceptedFiles.length; i++) {
        const file = acceptedFiles[i];
        try {
          // Simulate progress (actual progress would need axios onUploadProgress)
          setUploading((prev) =>
            prev.map((u) =>
              u.file === file ? { ...u, progress: 30 } : u
            )
          );

          await uploadMutation.mutateAsync({ vehicleId, file });

          setUploading((prev) =>
            prev.map((u) =>
              u.file === file ? { ...u, progress: 100 } : u
            )
          );

          // Remove from uploading after short delay
          setTimeout(() => {
            setUploading((prev) => prev.filter((u) => u.file !== file));
          }, 500);
        } catch (error: any) {
          setUploading((prev) =>
            prev.map((u) =>
              u.file === file
                ? { ...u, error: error.response?.data?.message || 'Upload failed' }
                : u
            )
          );
          toast.error(`Failed to upload ${file.name}`);
        }
      }

      onUploadComplete?.();
    },
    [vehicleId, uploadMutation, onUploadComplete]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE,
    multiple: true,
  });

  const removeFromUploading = (file: File) => {
    setUploading((prev) => prev.filter((u) => u.file !== file));
  };

  return (
    <div className="space-y-4">
      {/* Dropzone */}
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
            <p className="text-muted-foreground">
              Drag & drop files here, or click to select
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Supports images, videos, and PDFs (max 50MB)
            </p>
          </>
        )}
      </div>

      {/* Upload Progress */}
      {uploading.length > 0 && (
        <div className="space-y-2">
          {uploading.map((item, index) => (
            <div
              key={`${item.file.name}-${index}`}
              className="flex items-center gap-3 p-3 bg-muted rounded-lg"
            >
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
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => removeFromUploading(item.file)}
                >
                  <X className="h-4 w-4" />
                </Button>
              ) : item.progress < 100 ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

**Verify:** Dropzone accepts files, shows progress, handles errors
**Done:** MediaUploadZone with drag-drop and progress

---

### Task 4: Create Sortable Gallery Grid

**File:** `frontend/src/components/vehicles/VehicleMediaGallery.tsx`
**Action:** Create sortable gallery with dnd-kit

```typescript
import { useState, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Star, Trash2, GripVertical, Play, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Lightbox } from '@/components/ui/lightbox';
import { MediaUploadZone } from './MediaUploadZone';
import {
  useVehicleMedia,
  useDeleteVehicleMedia,
  useReorderVehicleMedia,
  useSetPrimaryMedia,
  VehicleMediaItem,
} from '@/hooks/api/useVehicleMedia';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface SortableMediaItemProps {
  item: VehicleMediaItem;
  onView: () => void;
  onDelete: () => void;
  onSetPrimary: () => void;
}

function SortableMediaItem({ item, onView, onDelete, onSetPrimary }: SortableMediaItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isImage = item.type === 'PHOTO';
  const isVideo = item.type === 'VIDEO';
  const isDocument = item.type === 'DOCUMENT';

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
        <div
          className="w-full h-full flex items-center justify-center bg-muted cursor-pointer"
          onClick={onView}
        >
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
                e.stopPropagation();
                onSetPrimary();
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
              e.stopPropagation();
              onDelete();
            }}
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

interface VehicleMediaGalleryProps {
  vehicleId: string;
}

export function VehicleMediaGallery({ vehicleId }: VehicleMediaGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [deleteConfirm, setDeleteConfirm] = useState<VehicleMediaItem | null>(null);

  const { data: items = [], isLoading } = useVehicleMedia(vehicleId);
  const deleteMutation = useDeleteVehicleMedia();
  const reorderMutation = useReorderVehicleMedia();
  const setPrimaryMutation = useSetPrimaryMedia();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const imageItems = useMemo(
    () => items.filter((item) => item.type === 'PHOTO'),
    [items]
  );

  const lightboxImages = useMemo(
    () =>
      imageItems.map((item) => ({
        url: item.url,
        alt: item.altText || item.filename,
        caption: item.caption,
      })),
    [imageItems]
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const newItems = arrayMove(items, oldIndex, newIndex);
    const reorderData = newItems.map((item, index) => ({
      id: item.id,
      sortOrder: index,
    }));

    try {
      await reorderMutation.mutateAsync({ vehicleId, items: reorderData });
    } catch (error) {
      toast.error('Failed to reorder media');
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;

    try {
      await deleteMutation.mutateAsync({ vehicleId, mediaId: deleteConfirm.id });
      toast.success('Media deleted');
      setDeleteConfirm(null);
    } catch (error) {
      toast.error('Failed to delete media');
    }
  };

  const handleSetPrimary = async (item: VehicleMediaItem) => {
    try {
      await setPrimaryMutation.mutateAsync({ vehicleId, mediaId: item.id });
      toast.success('Primary image updated');
    } catch (error) {
      toast.error('Failed to set primary image');
    }
  };

  const handleView = (item: VehicleMediaItem) => {
    const index = imageItems.findIndex((i) => i.id === item.id);
    if (index !== -1) {
      setLightboxIndex(index);
      setLightboxOpen(true);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="aspect-square bg-muted rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Upload Zone */}
      <MediaUploadZone vehicleId={vehicleId} />

      {/* Gallery Grid */}
      {items.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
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
              This will permanently delete "{deleteConfirm?.filename}" from the vehicle gallery.
              This action cannot be undone.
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
  );
}
```

**Verify:** Gallery renders, drag-drop works, actions work
**Done:** VehicleMediaGallery with sortable items and lightbox

---

### Task 5: Integrate Gallery into Vehicle Detail Page

**File:** `frontend/src/pages/VehicleDetail.tsx`
**Action:** Add gallery section to detail page

In the main content area, replace the placeholder image section:

```typescript
import { VehicleMediaGallery } from '@/components/vehicles/VehicleMediaGallery';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// In the component, replace the image card with tabs:
<Tabs defaultValue="gallery" className="w-full">
  <TabsList>
    <TabsTrigger value="gallery">Gallery</TabsTrigger>
    <TabsTrigger value="details">Details</TabsTrigger>
  </TabsList>

  <TabsContent value="gallery" className="mt-4">
    <Card>
      <CardHeader>
        <CardTitle>Media Gallery</CardTitle>
      </CardHeader>
      <CardContent>
        <VehicleMediaGallery vehicleId={vehicle.id} />
      </CardContent>
    </Card>
  </TabsContent>

  <TabsContent value="details" className="mt-4 space-y-6">
    {/* Existing Specifications, Description, Features cards */}
  </TabsContent>
</Tabs>
```

**Verify:** Gallery tab shows on vehicle detail
**Done:** Gallery integrated into vehicle detail page

---

### Task 6: Install Required Dependencies

**File:** `frontend/package.json`
**Action:** Ensure required dependencies are installed

```bash
cd frontend
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities react-dropzone
```

If not already installed:
```bash
npm install react-dropzone
```

**Verify:** Dependencies installed, app compiles
**Done:** All dependencies available

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `frontend/src/hooks/api/useVehicleMedia.ts` | Create | Media API hooks |
| `frontend/src/components/ui/lightbox.tsx` | Create | Image lightbox viewer |
| `frontend/src/components/vehicles/MediaUploadZone.tsx` | Create | Drag-drop upload |
| `frontend/src/components/vehicles/VehicleMediaGallery.tsx` | Create | Sortable gallery grid |
| `frontend/src/pages/VehicleDetail.tsx` | Modify | Add gallery section |
| `frontend/package.json` | Modify | Add dependencies |

## Verification

```bash
# Install dependencies
cd frontend && npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities react-dropzone

# Start dev server
npm run dev

# Test flows:
# 1. Navigate to vehicle detail
# 2. Upload images via drag-drop
# 3. Reorder images via drag-drop
# 4. Set primary image
# 5. Click image to open lightbox
# 6. Delete image
```

## Definition of Done

- [ ] All 6 tasks completed
- [ ] Gallery displays vehicle images
- [ ] Drag-drop upload works
- [ ] Images can be reordered
- [ ] Primary image can be selected
- [ ] Lightbox opens on click
- [ ] Delete removes image
- [ ] Dependencies installed

---

*Plan: 02-06*
*Phase: 2 - Vehicle Inventory*
*Depends on: 02-03, 02-05*
*Estimated tasks: 6*
