/**
 * Composer Types
 *
 * TypeScript interfaces for the message composer and attachments.
 */

export type AttachmentUploadStatus = 'pending' | 'uploading' | 'complete' | 'error'

/**
 * State for a single attachment during upload
 */
export interface AttachmentUploadState {
  id: string // Unique ID for React keys
  file: File
  key?: string // GCS key after upload
  progress: number // 0-100
  status: AttachmentUploadStatus
  error?: string
}

/**
 * Attachment data ready to send with message
 */
export interface AttachmentPayload {
  key: string
  filename: string
  contentType: string
  size: number
}

/**
 * Presigned upload URL response from backend
 */
export interface UploadUrlResponse {
  uploadUrl: string
  key: string
}

/**
 * Validation error types
 */
export type AttachmentValidationError =
  | { type: 'file_too_large'; maxSize: number; actualSize: number }
  | { type: 'invalid_file_type'; contentType: string; allowedTypes: string[] }
  | { type: 'too_many_files'; maxFiles: number; currentCount: number }
  | { type: 'attachments_not_supported'; channel: string }
