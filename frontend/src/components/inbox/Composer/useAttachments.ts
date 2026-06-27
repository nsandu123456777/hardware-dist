/**
 * useAttachments Hook
 *
 * Custom hook for managing attachment uploads in the message composer.
 * Handles file validation, presigned URL fetching, upload progress, and error handling.
 */

import { useState, useCallback, useRef } from 'react'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'
import {
  type AttachmentUploadState,
  type AttachmentPayload,
  type AttachmentValidationError,
  type UploadUrlResponse,
} from './types'
import {
  type InboxChannel,
  getChannelConfig,
  isFileTypeAllowed,
  isFileSizeAllowed,
  formatSizeLimit,
} from './channelConfig'

export interface UseAttachmentsOptions {
  channel: InboxChannel
  onUploadError?: (error: string, file: File) => void
  onValidationError?: (error: AttachmentValidationError, file: File) => void
}

export interface UseAttachmentsReturn {
  attachments: AttachmentUploadState[]
  isUploading: boolean
  addFiles: (files: FileList | File[]) => Promise<void>
  removeAttachment: (id: string) => void
  clearAttachments: () => void
  getAttachmentPayloads: () => AttachmentPayload[]
  canAddMore: boolean
  maxFiles: number
  supportsAttachments: boolean
}

/**
 * Generate a unique ID for attachments
 */
function generateId(): string {
  return `att_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

/**
 * Hook for managing file attachments with upload to GCS
 */
export function useAttachments(options: UseAttachmentsOptions): UseAttachmentsReturn {
  const { channel, onUploadError, onValidationError } = options
  const [attachments, setAttachments] = useState<AttachmentUploadState[]>([])
  const abortControllers = useRef<Map<string, AbortController>>(new Map())

  const config = getChannelConfig(channel)

  /**
   * Validate a single file against channel constraints
   */
  const validateFile = useCallback(
    (file: File, currentCount: number): AttachmentValidationError | null => {
      // Check if channel supports attachments
      if (!config.supportsAttachments) {
        return { type: 'attachments_not_supported', channel }
      }

      // Check file count
      if (currentCount >= config.maxFiles) {
        return {
          type: 'too_many_files',
          maxFiles: config.maxFiles,
          currentCount,
        }
      }

      // Check file size
      if (!isFileSizeAllowed(channel, file.size)) {
        return {
          type: 'file_too_large',
          maxSize: config.maxSize,
          actualSize: file.size,
        }
      }

      // Check file type
      if (!isFileTypeAllowed(channel, file.type)) {
        return {
          type: 'invalid_file_type',
          contentType: file.type || 'unknown',
          allowedTypes: config.allowedTypes,
        }
      }

      return null
    },
    [channel, config]
  )

  /**
   * Get presigned upload URL from backend
   */
  const getUploadUrl = async (
    filename: string,
    contentType: string,
    signal: AbortSignal
  ): Promise<UploadUrlResponse> => {
    const response = await api.post<ApiResponse<UploadUrlResponse>>(
      '/inbox/upload-url',
      { filename, contentType },
      { signal }
    )
    return response.data.data
  }

  /**
   * Upload file to GCS using presigned URL
   */
  const uploadToGCS = async (
    uploadUrl: string,
    file: File,
    signal: AbortSignal,
    onProgress: (progress: number) => void
  ): Promise<void> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const progress = Math.round((event.loaded / event.total) * 100)
          onProgress(progress)
        }
      })

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve()
        } else {
          reject(new Error(`Upload failed with status ${xhr.status}`))
        }
      })

      xhr.addEventListener('error', () => {
        reject(new Error('Network error during upload'))
      })

      xhr.addEventListener('abort', () => {
        reject(new Error('Upload cancelled'))
      })

      // Handle abort signal
      signal.addEventListener('abort', () => {
        xhr.abort()
      })

      xhr.open('PUT', uploadUrl)
      xhr.setRequestHeader('Content-Type', file.type)
      xhr.send(file)
    })
  }

  /**
   * Upload a single file
   */
  const uploadFile = useCallback(
    async (attachment: AttachmentUploadState): Promise<void> => {
      const abortController = new AbortController()
      abortControllers.current.set(attachment.id, abortController)

      try {
        // Update status to uploading
        setAttachments((prev) =>
          prev.map((att) => (att.id === attachment.id ? { ...att, status: 'uploading' as const } : att))
        )

        // Get presigned URL
        const { uploadUrl, key } = await getUploadUrl(
          attachment.file.name,
          attachment.file.type,
          abortController.signal
        )

        // Upload to GCS
        await uploadToGCS(uploadUrl, attachment.file, abortController.signal, (progress) => {
          setAttachments((prev) => prev.map((att) => (att.id === attachment.id ? { ...att, progress } : att)))
        })

        // Update status to complete
        setAttachments((prev) =>
          prev.map((att) =>
            att.id === attachment.id ? { ...att, status: 'complete' as const, progress: 100, key } : att
          )
        )
      } catch (error) {
        // Ignore abort errors (user cancelled)
        if (error instanceof Error && error.message === 'Upload cancelled') {
          return
        }

        const errorMessage = error instanceof Error ? error.message : 'Upload failed'

        // Update status to error
        setAttachments((prev) =>
          prev.map((att) =>
            att.id === attachment.id ? { ...att, status: 'error' as const, error: errorMessage } : att
          )
        )

        // Call error callback
        onUploadError?.(errorMessage, attachment.file)
      } finally {
        abortControllers.current.delete(attachment.id)
      }
    },
    [onUploadError]
  )

  /**
   * Add files to the attachment list and start uploading
   */
  const addFiles = useCallback(
    async (files: FileList | File[]): Promise<void> => {
      const fileArray = Array.from(files)

      for (const file of fileArray) {
        // Validate file
        const validationError = validateFile(file, attachments.length + fileArray.indexOf(file))

        if (validationError) {
          onValidationError?.(validationError, file)
          continue
        }

        // Create attachment state
        const attachment: AttachmentUploadState = {
          id: generateId(),
          file,
          progress: 0,
          status: 'pending',
        }

        // Add to state
        setAttachments((prev) => [...prev, attachment])

        // Start upload (don't await - let it run in parallel)
        uploadFile(attachment)
      }
    },
    [attachments.length, validateFile, onValidationError, uploadFile]
  )

  /**
   * Remove an attachment (and cancel upload if in progress)
   */
  const removeAttachment = useCallback((id: string) => {
    // Cancel upload if in progress
    const controller = abortControllers.current.get(id)
    if (controller) {
      controller.abort()
    }

    // Remove from state
    setAttachments((prev) => prev.filter((att) => att.id !== id))
  }, [])

  /**
   * Clear all attachments
   */
  const clearAttachments = useCallback(() => {
    // Cancel all uploads
    abortControllers.current.forEach((controller) => controller.abort())
    abortControllers.current.clear()

    // Clear state
    setAttachments([])
  }, [])

  /**
   * Get attachment payloads for sending with message
   * Only returns completed uploads
   */
  const getAttachmentPayloads = useCallback((): AttachmentPayload[] => {
    return attachments
      .filter((att) => att.status === 'complete' && att.key)
      .map((att) => ({
        key: att.key!,
        filename: att.file.name,
        contentType: att.file.type,
        size: att.file.size,
      }))
  }, [attachments])

  // Computed values
  const isUploading = attachments.some((att) => att.status === 'pending' || att.status === 'uploading')
  const canAddMore = config.supportsAttachments && attachments.length < config.maxFiles
  const maxFiles = config.maxFiles
  const supportsAttachments = config.supportsAttachments

  return {
    attachments,
    isUploading,
    addFiles,
    removeAttachment,
    clearAttachments,
    getAttachmentPayloads,
    canAddMore,
    maxFiles,
    supportsAttachments,
  }
}

/**
 * Format validation error for display
 */
export function formatValidationError(error: AttachmentValidationError): string {
  switch (error.type) {
    case 'file_too_large':
      return `File is too large. Maximum size is ${formatSizeLimit(error.maxSize)}`
    case 'invalid_file_type':
      return `File type "${error.contentType}" is not allowed for this channel`
    case 'too_many_files':
      return `Maximum ${error.maxFiles} file${error.maxFiles === 1 ? '' : 's'} allowed`
    case 'attachments_not_supported':
      return `Attachments are not supported for ${error.channel}`
    default:
      return 'Invalid attachment'
  }
}
