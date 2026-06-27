/**
 * AttachmentPreview Component
 *
 * Displays a single attachment with upload progress, preview, and remove button.
 */

import { useMemo } from 'react'
import { X, FileText, Image, Film, Music, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import type { AttachmentUploadState } from './types'

interface AttachmentPreviewProps {
  attachment: AttachmentUploadState
  onRemove: (id: string) => void
}

/**
 * Format file size for display
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Get icon for file type
 */
function getFileIcon(contentType: string) {
  if (contentType.startsWith('image/')) return Image
  if (contentType.startsWith('video/')) return Film
  if (contentType.startsWith('audio/')) return Music
  return FileText
}

export function AttachmentPreview({ attachment, onRemove }: AttachmentPreviewProps) {
  const { id, file, progress, status, error } = attachment

  // Create preview URL for images
  const previewUrl = useMemo(() => {
    if (file.type.startsWith('image/') && status !== 'error') {
      return URL.createObjectURL(file)
    }
    return null
  }, [file, status])

  const FileIcon = getFileIcon(file.type)
  const isImage = file.type.startsWith('image/')
  const isUploading = status === 'pending' || status === 'uploading'
  const isError = status === 'error'
  const isComplete = status === 'complete'

  return (
    <div
      className={cn(
        'relative group flex items-center gap-2 p-2 rounded-lg border bg-background',
        isError && 'border-destructive bg-destructive/5',
        isComplete && 'border-green-500/30',
        isUploading && 'border-primary/30'
      )}
    >
      {/* Preview/Icon */}
      <div className="relative w-10 h-10 flex-shrink-0 rounded overflow-hidden bg-muted">
        {previewUrl && isImage ? (
          <img
            src={previewUrl}
            alt={file.name}
            className="w-full h-full object-cover"
            onLoad={() => {
              // Revoke URL after image loads to prevent memory leak
              // Note: We can't revoke immediately because we need it for display
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <FileIcon className="w-5 h-5 text-muted-foreground" />
          </div>
        )}

        {/* Upload progress overlay */}
        {isUploading && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Loader2 className="w-4 h-4 text-white animate-spin" />
          </div>
        )}

        {/* Error overlay */}
        {isError && (
          <div className="absolute inset-0 bg-destructive/50 flex items-center justify-center">
            <AlertCircle className="w-4 h-4 text-white" />
          </div>
        )}
      </div>

      {/* File info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" title={file.name}>
          {file.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {isError ? (
            <span className="text-destructive">{error || 'Upload failed'}</span>
          ) : isUploading ? (
            <span className="text-primary">{progress}% uploading...</span>
          ) : (
            formatFileSize(file.size)
          )}
        </p>
      </div>

      {/* Progress bar */}
      {isUploading && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-muted overflow-hidden rounded-b-lg">
          <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      )}

      {/* Remove button */}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={() => onRemove(id)}
        aria-label={`Remove ${file.name}`}
      >
        <X className="w-4 h-4" />
      </Button>
    </div>
  )
}
