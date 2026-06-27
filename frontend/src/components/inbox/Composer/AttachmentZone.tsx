/**
 * AttachmentZone Component
 *
 * Drag-and-drop zone for adding file attachments.
 * Displays attachment previews with upload progress.
 */

import { useCallback, useRef, useState, useEffect } from 'react'
import { Paperclip, Upload, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import type { AttachmentUploadState, AttachmentValidationError } from './types'
import type { InboxChannel } from './channelConfig'
import { getChannelConfig, formatSizeLimit } from './channelConfig'
import { AttachmentPreview } from './AttachmentPreview'
import { formatValidationError } from './useAttachments'

interface AttachmentZoneProps {
  channel: InboxChannel
  attachments: AttachmentUploadState[]
  canAddMore: boolean
  maxFiles: number
  supportsAttachments: boolean
  onAddFiles: (files: FileList | File[]) => Promise<void>
  onRemove: (id: string) => void
  validationError?: AttachmentValidationError | null
  onClearValidationError?: () => void
  /** Called with a function to trigger the file input - allows external buttons to open file picker */
  onTriggerReady?: (trigger: () => void) => void
  /** If true, hides the "Add attachment" button (use when external trigger is available) */
  hideAddButton?: boolean
}

export function AttachmentZone({
  channel,
  attachments,
  canAddMore,
  maxFiles,
  supportsAttachments,
  onAddFiles,
  onRemove,
  validationError,
  onClearValidationError,
  onTriggerReady,
  hideAddButton = false,
}: AttachmentZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragCounterRef = useRef(0)

  const config = getChannelConfig(channel)

  // Handle drag events
  const handleDragEnter = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()

      if (!supportsAttachments || !canAddMore) return

      dragCounterRef.current++
      if (dragCounterRef.current === 1) {
        setIsDragging(true)
      }
    },
    [supportsAttachments, canAddMore]
  )

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()

    dragCounterRef.current--
    if (dragCounterRef.current === 0) {
      setIsDragging(false)
    }
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()

      dragCounterRef.current = 0
      setIsDragging(false)

      if (!supportsAttachments || !canAddMore) return

      const files = e.dataTransfer.files
      if (files.length > 0) {
        await onAddFiles(files)
      }
    },
    [supportsAttachments, canAddMore, onAddFiles]
  )

  // Handle file input change
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files
      if (files && files.length > 0) {
        await onAddFiles(files)
      }
      // Reset input so same file can be selected again
      e.target.value = ''
    },
    [onAddFiles]
  )

  // Trigger file input click
  const handleButtonClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  // Expose trigger function to parent component
  useEffect(() => {
    if (onTriggerReady) {
      onTriggerReady(handleButtonClick)
    }
  }, [onTriggerReady, handleButtonClick])

  // Build accept attribute from allowed types
  const acceptTypes = config.allowedTypes.includes('*/*') ? undefined : config.allowedTypes.join(',')

  // Don't render if attachments not supported
  if (!supportsAttachments) {
    return null
  }

  const hasAttachments = attachments.length > 0

  return (
    <div className="space-y-2">
      {/* Validation error message */}
      {validationError && (
        <div className="flex items-center gap-2 p-2 text-sm text-destructive bg-destructive/10 rounded-md" role="alert">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{formatValidationError(validationError)}</span>
          {onClearValidationError && (
            <button type="button" className="ml-auto text-xs hover:underline" onClick={onClearValidationError}>
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Attachment previews */}
      {hasAttachments && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((attachment) => (
            <AttachmentPreview key={attachment.id} attachment={attachment} onRemove={onRemove} />
          ))}
        </div>
      )}

      {/* Drop zone / Add button */}
      <div
        className={cn('relative transition-colors', isDragging && 'pointer-events-none')}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple={maxFiles > 1}
          accept={acceptTypes}
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload attachment"
        />

        {/* Drop zone overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-primary/10 border-2 border-dashed border-primary rounded-lg">
            <div className="flex flex-col items-center gap-2 text-primary">
              <Upload className="w-6 h-6" />
              <span className="text-sm font-medium">Drop files here</span>
            </div>
          </div>
        )}

        {/* Add attachment button - hidden when external trigger is used */}
        {canAddMore && !hideAddButton && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleButtonClick}
              className="gap-2"
              disabled={!canAddMore}
            >
              <Paperclip className="w-4 h-4" />
              <span>Add attachment</span>
            </Button>
            <span className="text-xs text-muted-foreground">
              {maxFiles === 1
                ? `Max 1 file, ${formatSizeLimit(config.maxSize)}`
                : `Max ${maxFiles} files, ${formatSizeLimit(config.maxSize)} each`}
              {attachments.length > 0 && ` • ${attachments.length}/${maxFiles}`}
            </span>
          </div>
        )}

        {/* File limit info - shown when button is hidden but files exist */}
        {hideAddButton && hasAttachments && canAddMore && (
          <span className="text-xs text-muted-foreground">
            {attachments.length}/{maxFiles} files • {formatSizeLimit(config.maxSize)} max each
          </span>
        )}

        {/* Max files reached message */}
        {!canAddMore && attachments.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Maximum {maxFiles} attachment{maxFiles === 1 ? '' : 's'} reached
          </p>
        )}
      </div>
    </div>
  )
}
