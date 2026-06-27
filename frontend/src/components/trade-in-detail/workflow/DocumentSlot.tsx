/**
 * DocumentSlot Component
 *
 * A single document upload slot for trade-in compliance documents.
 * Supports click-to-upload, drag-and-drop, preview, and delete.
 */

import { useState, useCallback, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { FileText, X, Loader2, CheckCircle, AlertCircle, ExternalLink, Upload } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip'
import type { TradeInDocumentType, DocumentSlotConfig } from '@/types/trade-in-media'
import type { TradeInMediaItem } from '@/types/trade-in'

const ACCEPTED_DOCUMENT_TYPES = {
  'application/pdf': ['.pdf'],
  'image/*': ['.jpg', '.jpeg', '.png', '.webp'],
}

const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

export type DocumentSlotStatus = 'empty' | 'uploading' | 'uploaded' | 'error'

export interface DocumentSlotProps {
  config: DocumentSlotConfig
  mediaItem?: TradeInMediaItem
  onUpload: (file: File, documentType: TradeInDocumentType) => Promise<void>
  onDelete?: (mediaItem: TradeInMediaItem) => Promise<void>
  disabled?: boolean
}

export function DocumentSlot({ config, mediaItem, onUpload, onDelete, disabled = false }: DocumentSlotProps) {
  const [status, setStatus] = useState<DocumentSlotStatus>(mediaItem ? 'uploaded' : 'empty')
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
    accept: ACCEPTED_DOCUMENT_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: false,
    disabled: disabled || status === 'uploading',
    noClick: status === 'uploaded',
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

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        handleUpload(file)
      }
      e.target.value = ''
    },
    [handleUpload]
  )

  const currentStatus = mediaItem ? 'uploaded' : status
  const isUploaded = currentStatus === 'uploaded'
  const isUploading = currentStatus === 'uploading'
  const hasError = currentStatus === 'error'
  const isEmpty = currentStatus === 'empty'

  return (
    <div className="w-full">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              {...getRootProps()}
              className={cn(
                'relative rounded-lg border-2 border-dashed transition-all p-4',
                isEmpty &&
                  !isDragActive &&
                  'border-muted-foreground/25 hover:border-muted-foreground/50 cursor-pointer',
                isEmpty && isDragActive && !isDragReject && 'border-primary bg-primary/5',
                isEmpty && isDragReject && 'border-destructive bg-destructive/5',
                isUploaded && 'border-solid border-green-500/50 bg-green-50/50 dark:bg-green-900/10',
                isUploading && 'border-primary/50',
                hasError && 'border-destructive bg-destructive/5',
                disabled && 'opacity-50 cursor-not-allowed',
                config.required && isEmpty && 'border-amber-500/50'
              )}
            >
              <input {...getInputProps()} />

              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={handleFileChange}
                disabled={disabled}
              />

              {/* Empty State */}
              {isEmpty && (
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <Upload className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{config.label}</p>
                    <p className="text-xs text-muted-foreground truncate">{config.description}</p>
                    {config.required && <p className="text-[10px] text-amber-600">Required</p>}
                  </div>
                </div>
              )}

              {/* Uploading State */}
              {isUploading && (
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Uploading...</p>
                    <div className="h-1.5 bg-muted rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-primary transition-all" style={{ width: `${uploadProgress}%` }} />
                    </div>
                  </div>
                </div>
              )}

              {/* Uploaded State */}
              {isUploaded && mediaItem && (
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate">{config.label}</p>
                      <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{mediaItem.filename}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation()
                        window.open(mediaItem.url, '_blank')
                      }}
                      title="View document"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                    {onDelete && !disabled && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete()
                        }}
                        title="Remove document"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Error State */}
              {hasError && (
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
                    <AlertCircle className="h-5 w-5 text-destructive" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-destructive">Upload failed</p>
                    <p className="text-xs text-destructive truncate">{error}</p>
                  </div>
                </div>
              )}
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-[250px]">
            <p className="font-medium">{config.label}</p>
            <p className="text-xs text-muted-foreground">{config.description}</p>
            {config.hasExpiry && config.expiryLabel && (
              <p className="text-xs text-amber-600 mt-1">{config.expiryLabel}</p>
            )}
            {config.required && <p className="text-xs text-amber-600 mt-1">Required for completion</p>}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}
