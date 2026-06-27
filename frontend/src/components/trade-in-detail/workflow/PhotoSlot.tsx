/**
 * PhotoSlot Component
 *
 * A single photo upload slot for trade-in appraisal.
 * Supports click-to-upload, drag-and-drop, preview, and delete.
 */

import { useState, useCallback, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { Camera, X, Loader2, CheckCircle, AlertCircle, ZoomIn } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { TradeInPhotoType, PhotoSlotConfig } from '@/types/trade-in-media'
import type { TradeInMediaItem } from '@/types/trade-in'

const ACCEPTED_IMAGE_TYPES = {
  'image/*': ['.jpg', '.jpeg', '.png', '.webp'],
}

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

export type PhotoSlotStatus = 'empty' | 'uploading' | 'uploaded' | 'error'

export interface PhotoSlotProps {
  /** Photo slot configuration */
  config: PhotoSlotConfig
  /** Existing media item for this slot (if uploaded) */
  mediaItem?: TradeInMediaItem
  /** Upload handler */
  onUpload: (file: File, photoType: TradeInPhotoType) => Promise<void>
  /** Delete handler */
  onDelete?: (mediaItem: TradeInMediaItem) => Promise<void>
  /** View handler for lightbox */
  onView?: (mediaItem: TradeInMediaItem) => void
  /** Whether the slot is disabled */
  disabled?: boolean
  /** Compact mode for smaller display */
  compact?: boolean
}

export function PhotoSlot({
  config,
  mediaItem,
  onUpload,
  onDelete,
  onView,
  disabled = false,
  compact = false,
}: PhotoSlotProps) {
  const [status, setStatus] = useState<PhotoSlotStatus>(mediaItem ? 'uploaded' : 'empty')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleUpload = useCallback(
    async (file: File) => {
      setStatus('uploading')
      setUploadProgress(30)
      setError(null)

      try {
        await onUpload(file, config.type)
        setUploadProgress(100)
        setStatus('uploaded')
      } catch (err) {
        setStatus('error')
        setError(err instanceof Error ? err.message : 'Upload failed')
      }
    },
    [config.type, onUpload]
  )

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0 && !disabled) {
        handleUpload(acceptedFiles[0])
      }
    },
    [handleUpload, disabled]
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: ACCEPTED_IMAGE_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: false,
    disabled: disabled || status === 'uploading',
    noClick: status === 'uploaded', // Disable click when uploaded (use buttons instead)
  })

  const handleDelete = useCallback(async () => {
    if (!mediaItem || !onDelete) return

    try {
      await onDelete(mediaItem)
      setStatus('empty')
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }, [mediaItem, onDelete])

  const handleView = useCallback(() => {
    if (mediaItem && onView) {
      onView(mediaItem)
    }
  }, [mediaItem, onView])

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        handleUpload(file)
      }
      // Reset input so same file can be selected again
      e.target.value = ''
    },
    [handleUpload]
  )

  // Determine current status (mediaItem takes precedence)
  const currentStatus = mediaItem ? 'uploaded' : status
  const isUploaded = currentStatus === 'uploaded'
  const isUploading = currentStatus === 'uploading'
  const hasError = currentStatus === 'error'
  const isEmpty = currentStatus === 'empty'

  return (
    <div className={cn('relative', compact ? 'w-20 h-20' : 'w-full')}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            {...getRootProps()}
            className={cn(
              'relative rounded-lg border-2 border-dashed transition-all overflow-hidden',
              compact ? 'aspect-square' : 'aspect-[4/3]',
              // States
              isEmpty && !isDragActive && 'border-muted-foreground/25 hover:border-muted-foreground/50 cursor-pointer',
              isEmpty && isDragActive && !isDragReject && 'border-primary bg-primary/5',
              isEmpty && isDragReject && 'border-destructive bg-destructive/5',
              isUploaded && 'border-solid border-green-500/50',
              isUploading && 'border-primary/50',
              hasError && 'border-destructive',
              disabled && 'opacity-50 cursor-not-allowed',
              config.required && isEmpty && 'border-amber-500/50'
            )}
          >
            <input {...getInputProps()} />

            {/* Hidden file input for replace functionality */}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
              disabled={disabled}
            />

            {/* Empty State */}
            {isEmpty && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-2">
                <Camera className={cn('text-muted-foreground', compact ? 'h-5 w-5' : 'h-8 w-8')} />
                {!compact && (
                  <>
                    <span className="text-xs font-medium text-center mt-1 line-clamp-1">{config.label}</span>
                    {config.required && <span className="text-[10px] text-amber-600">Required</span>}
                  </>
                )}
              </div>
            )}

            {/* Uploading State */}
            {isUploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted/80">
                <Loader2 className={cn('animate-spin text-primary', compact ? 'h-5 w-5' : 'h-8 w-8')} />
                {!compact && <span className="text-xs text-muted-foreground mt-1">{uploadProgress}%</span>}
              </div>
            )}

            {/* Uploaded State - Show Image */}
            {isUploaded && mediaItem && (
              <>
                <img
                  src={mediaItem.thumbnailUrl || mediaItem.url}
                  alt={config.label}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                {/* Overlay with actions on hover */}
                <div className="absolute inset-0 bg-black/0 hover:bg-black/50 transition-colors group">
                  <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {onView && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className={cn('rounded-full', compact ? 'h-6 w-6' : 'h-8 w-8')}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleView()
                        }}
                      >
                        <ZoomIn className={compact ? 'h-3 w-3' : 'h-4 w-4'} />
                      </Button>
                    )}
                    {onDelete && !disabled && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className={cn('rounded-full', compact ? 'h-6 w-6' : 'h-8 w-8')}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete()
                        }}
                      >
                        <X className={compact ? 'h-3 w-3' : 'h-4 w-4'} />
                      </Button>
                    )}
                  </div>
                </div>
                {/* Success indicator */}
                <div className="absolute top-1 right-1">
                  <CheckCircle className="h-4 w-4 text-green-500 drop-shadow-md" />
                </div>
              </>
            )}

            {/* Error State */}
            {hasError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-2 bg-destructive/5">
                <AlertCircle className={cn('text-destructive', compact ? 'h-5 w-5' : 'h-6 w-6')} />
                {!compact && <span className="text-[10px] text-destructive text-center mt-1">{error}</span>}
              </div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-[200px]">
          <p className="font-medium">{config.label}</p>
          <p className="text-xs text-muted-foreground">{config.description}</p>
          {config.required && <p className="text-xs text-amber-600 mt-1">Required for appraisal</p>}
        </TooltipContent>
      </Tooltip>

      {/* Label below slot (non-compact mode) */}
      {!compact && isUploaded && (
        <p className="text-xs text-center text-muted-foreground mt-1 truncate">{config.label}</p>
      )}
    </div>
  )
}
