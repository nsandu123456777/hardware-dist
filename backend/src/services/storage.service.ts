/**
 * Storage Service - Supabase Storage
 *
 * Provides file upload/download functionality using Supabase Storage.
 * Uses signed URLs for secure, direct client uploads without passing files through the server.
 *
 * Environment Variables:
 * - SUPABASE_URL: Supabase project URL
 * - SUPABASE_SERVICE_ROLE_KEY: Service role key (bypasses RLS)
 * - STORAGE_BUCKET: Storage bucket name (default: 'zorah-files')
 * - MAX_FILE_SIZE: Maximum file size in bytes (default: 52428800 = 50MB)
 * - STORAGE_URL_EXPIRY: Signed URL expiry in seconds (default: 3600 = 1 hour)
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'crypto'
import path from 'path'
import { z } from 'zod'
import { logger } from '../utils/logger.js'

/**
 * Storage configuration constants
 */
export const STORAGE_CONFIG = {
  /** Default bucket name for all file storage */
  BUCKET_NAME: process.env.STORAGE_BUCKET || 'zorah-files',
  /** Public bucket for avatars (URLs never expire) */
  AVATARS_BUCKET: 'avatars',
  /** Signed URL TTL in seconds (1 hour) */
  SIGNED_URL_TTL: 3600,
  /** Upload URL TTL in seconds (15 minutes) */
  UPLOAD_URL_TTL: 900,
  /** Maximum file size in bytes (50 MB) */
  MAX_FILE_SIZE: 50 * 1024 * 1024,
} as const

// Configuration
const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

/**
 * Base attachment structure stored in database (JSONB)
 */
export interface StoredAttachment {
  key: string
  name: string
  contentType: string
  size: number
  width?: number
  height?: number
  duration?: number
}

/**
 * Attachment with signed URL for API responses
 */
export interface AttachmentWithUrl extends StoredAttachment {
  url: string
  expiresAt?: string
}

/**
 * Zod schema for runtime validation of stored attachments
 * Supports both 'contentType' (preferred) and 'type' (legacy) for backward compatibility
 */
export const StoredAttachmentSchema = z
  .object({
    key: z.string().min(1),
    name: z.string().min(1),
    contentType: z.string().min(1).optional(),
    type: z.string().min(1).optional(), // Legacy field - some older data uses this
    size: z.number().int().min(0),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    duration: z.number().positive().optional(),
  })
  .transform((data) => {
    // Normalize: prefer contentType, fallback to type
    const contentType = data.contentType || data.type || 'application/octet-stream'
    return {
      key: data.key,
      name: data.name,
      contentType,
      size: data.size,
      width: data.width,
      height: data.height,
      duration: data.duration,
    }
  })

/**
 * Validate and parse attachment JSON from database
 * Returns validated attachments or empty array on failure
 *
 * @param json - Raw JSON from database (Prisma Json type)
 * @returns Validated StoredAttachment array
 */
export function parseStoredAttachments(json: unknown): StoredAttachment[] {
  if (!json || !Array.isArray(json)) {
    return []
  }

  try {
    return z.array(StoredAttachmentSchema).parse(json)
  } catch (err) {
    logger.warn({ err }, 'Failed to parse stored attachments')
    return []
  }
}

/**
 * Transform stored attachments to include signed URLs
 *
 * @param attachments - Stored attachments from database
 * @param urlMap - Map of key → signed URL
 * @param expiresAt - Optional expiration timestamp
 * @returns Attachments with URLs added
 */
export function attachSignedUrls(
  attachments: StoredAttachment[],
  urlMap: Map<string, string>,
  expiresAt?: Date
): AttachmentWithUrl[] {
  return attachments.map((att) => ({
    ...att,
    url: urlMap.get(att.key) || '',
    ...(expiresAt && { expiresAt: expiresAt.toISOString() }),
  }))
}

// Check if storage is configured
const STORAGE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY)

// Lazy-initialized Supabase client
let supabase: SupabaseClient | null = null

function getSupabase(): SupabaseClient {
  if (!STORAGE_CONFIGURED) {
    throw new Error('Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables.')
  }
  if (!supabase) {
    supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_KEY!, {
      auth: { persistSession: false },
    })
  }
  return supabase
}

/**
 * Check if storage service is available
 */
export function isStorageConfigured(): boolean {
  return STORAGE_CONFIGURED
}

// ============================================================================
// AVATAR STORAGE (Public Bucket)
// ============================================================================

/**
 * Get public URL for an avatar (never expires)
 */
export function getAvatarPublicUrl(key: string): string {
  if (!SUPABASE_URL) {
    throw new Error('SUPABASE_URL not configured')
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_CONFIG.AVATARS_BUCKET}/${key}`
}

/**
 * Generate presigned upload URL for avatar
 */
export async function getAvatarUploadUrl(
  filename: string,
  contentType: string,
  userId: string
): Promise<{ uploadUrl: string; key: string; expiresIn: number }> {
  const client = getSupabase()
  const ext = path.extname(filename).toLowerCase()
  const date = new Date().toISOString().split('T')[0]
  const key = `${userId}/${date}/${randomUUID()}${ext}`

  const { data, error } = await client.storage.from(STORAGE_CONFIG.AVATARS_BUCKET).createSignedUploadUrl(key)

  if (error) {
    throw new Error(`Failed to create avatar upload URL: ${error.message}`)
  }

  return {
    uploadUrl: data.signedUrl,
    key,
    expiresIn: STORAGE_CONFIG.UPLOAD_URL_TTL,
  }
}

/**
 * Check if avatar exists in storage
 */
export async function avatarExists(key: string): Promise<boolean> {
  const client = getSupabase()
  const dir = path.dirname(key)
  const file = path.basename(key)

  const { data, error } = await client.storage.from(STORAGE_CONFIG.AVATARS_BUCKET).list(dir, { search: file, limit: 1 })

  if (error) return false
  return data.length > 0 && data[0].name === file
}

/**
 * Delete avatar from storage
 */
export async function deleteAvatar(key: string): Promise<void> {
  const client = getSupabase()
  const { error } = await client.storage.from(STORAGE_CONFIG.AVATARS_BUCKET).remove([key])

  if (error && !error.message.includes('not found')) {
    throw new Error(`Failed to delete avatar: ${error.message}`)
  }
}

/**
 * Extract avatar key from URL (public or signed)
 */
export function extractAvatarKey(avatarUrl: string): string | null {
  if (!avatarUrl) return null
  try {
    const url = new URL(avatarUrl)
    // Public: /storage/v1/object/public/avatars/{key}
    const match = url.pathname.match(/\/storage\/v1\/object\/(?:public|sign)\/avatars\/(.+)/)
    if (match) return decodeURIComponent(match[1].split('?')[0])
    return null
  } catch {
    return null
  }
}

/**
 * MIME type aliases for handling browser/platform inconsistencies
 * Windows sends application/vnd.ms-excel for .csv files
 * macOS sends text/csv (RFC 4180 standard)
 */
const MIME_TYPE_ALIASES: Record<string, string> = {
  // CSV variations
  'application/csv': 'text/csv',
  'text/comma-separated-values': 'text/csv',
  'text/x-comma-separated-values': 'text/csv',

  // Image variations
  'image/jpg': 'image/jpeg',
}

/**
 * Extension to MIME type mapping for application/octet-stream fallback
 */
const EXTENSION_TO_MIME: Record<string, string> = {
  '.csv': 'text/csv',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

/**
 * Normalize MIME type to handle browser/platform inconsistencies
 */
export function normalizeMimeType(mimeType: string, filename: string): string {
  const extension = path.extname(filename).toLowerCase()

  // Handle application/octet-stream by extension lookup
  if (mimeType === 'application/octet-stream') {
    const mappedMime = EXTENSION_TO_MIME[extension]
    if (mappedMime) return mappedMime
  }

  // Handle application/vnd.ms-excel (could be .xls or .csv on Windows)
  if (mimeType === 'application/vnd.ms-excel' && extension === '.csv') {
    return 'text/csv'
  }

  // Apply known aliases
  return MIME_TYPE_ALIASES[mimeType] || mimeType
}

/**
 * Dangerous file extensions that should never be allowed
 * Based on Microsoft Teams weaponizable file types (January 2026)
 */
const DANGEROUS_EXTENSIONS = new Set([
  // Executables
  '.exe',
  '.com',
  '.bat',
  '.cmd',
  '.msi',
  '.msp',
  '.scr',
  '.pif',

  // Scripts
  '.vbs',
  '.vbe',
  '.js',
  '.jse',
  '.wsf',
  '.wsh',
  '.ps1',
  '.psm1',

  // Libraries and system files
  '.dll',
  '.sys',
  '.drv',
  '.ocx',
  '.cpl',

  // Shortcuts and links
  '.lnk',
  '.scf',
  '.url',
  '.inf',

  // Web executable formats
  '.hta',
  '.jar',
  '.jnlp',

  // Installers
  '.appx',
  '.msix',
  '.appxbundle',

  // Other dangerous formats
  '.reg',
  '.iso',
  '.img',
  '.vhd',
  '.vhdx',

  // Mobile executables
  '.apk',
  '.dex',
  '.ipa',

  // Unix/Linux executables
  '.elf',
  '.sh',
  '.bash',
  '.csh',
  '.ksh',
  '.zsh',

  // macOS executables
  '.app',
  '.dmg',
  '.pkg',
  '.command',
])

/**
 * Check if file extension is dangerous
 */
export function isDangerousExtension(filename: string): boolean {
  const extension = path.extname(filename).toLowerCase()
  return DANGEROUS_EXTENSIONS.has(extension)
}

/**
 * Get user-friendly error message for file validation failures
 */
function getValidationErrorMessage(
  reason: 'dangerous_extension' | 'invalid_type' | 'file_too_large',
  details: { extension?: string; contentType?: string; maxSize?: number }
): string {
  switch (reason) {
    case 'dangerous_extension':
      return `File type not allowed: Files with ${details.extension} extension are blocked for security reasons. Please upload a different file format.`
    case 'invalid_type':
      return `File type "${details.contentType}" is not supported. Allowed types: images, PDFs, documents, spreadsheets, and text files.`
    case 'file_too_large':
      return `File is too large. Maximum size is ${(details.maxSize || STORAGE_CONFIG.MAX_FILE_SIZE) / 1024 / 1024}MB.`
    default:
      return 'File validation failed. Please try a different file.'
  }
}

/**
 * Upload context for determining validation rules
 */
export type UploadContext = 'internal' | 'external'

/**
 * Allowed file types organized by category
 */
export const ALLOWED_FILE_TYPES = {
  images: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
  documents: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  ],
  text: ['text/plain', 'text/csv', 'text/markdown', 'application/json'],
  archives: ['application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed'],
} as const

/**
 * Result of a file upload operation
 */
export interface UploadResult {
  key: string
  url: string
  filename: string
  size: number
  contentType: string
}

/**
 * Result of generating a presigned upload URL
 */
export interface PresignedUploadResult {
  uploadUrl: string
  key: string
  expiresIn: number
  expiresAt: Date
}

/**
 * File metadata
 */
export interface FileMetadata {
  key: string
  filename: string
  contentType: string
  size: number
  created: Date
  updated: Date
}

/**
 * Get all allowed content types as a flat array
 */
export function getAllowedContentTypes(): string[] {
  return [
    ...ALLOWED_FILE_TYPES.images,
    ...ALLOWED_FILE_TYPES.documents,
    ...ALLOWED_FILE_TYPES.text,
    ...ALLOWED_FILE_TYPES.archives,
  ]
}

/**
 * Check if content type is allowed for the given context
 * Internal: Permissive (any type except dangerous extensions)
 * External: Strict whitelist
 */
export function isAllowedContentType(
  contentType: string,
  filename?: string,
  context: UploadContext = 'external'
): boolean {
  // Normalize MIME type if filename provided
  const normalizedType = filename ? normalizeMimeType(contentType, filename) : contentType

  // Internal context: Allow all types (dangerous extensions blocked separately)
  if (context === 'internal') {
    return true
  }

  // External context: Strict whitelist
  return getAllowedContentTypes().includes(normalizedType)
}

/**
 * Generate a unique file key with folder structure
 *
 * @param filename - Original filename
 * @param folder - Folder path (e.g., 'data-builder/tenant-id')
 * @returns Unique file key
 */
function generateFileKey(filename: string, folder: string): string {
  const ext = path.extname(filename).toLowerCase()
  const uniqueId = randomUUID()
  // Include date for better organization
  const date = new Date().toISOString().split('T')[0] // YYYY-MM-DD
  return `${folder}/${date}/${uniqueId}${ext}`
}

/**
 * Upload a file buffer to Supabase Storage
 *
 * @param buffer - File content as Buffer
 * @param filename - Original filename
 * @param contentType - MIME type
 * @param folder - Folder path for organization
 * @param context - Upload context (internal or external)
 * @returns Upload result with key and signed URL
 */
export async function uploadFile(
  buffer: Buffer,
  filename: string,
  contentType: string,
  folder: string = 'uploads',
  context: UploadContext = 'external'
): Promise<UploadResult> {
  // 1. Block dangerous extensions
  if (isDangerousExtension(filename)) {
    throw new Error('File type not allowed: Executable and script files are blocked for security reasons.')
  }

  // 2. Normalize MIME type
  const normalizedType = normalizeMimeType(contentType, filename)

  // 3. Validate against allowed types for context
  if (!isAllowedContentType(normalizedType, filename, context)) {
    throw new Error(`File type not allowed: ${contentType}`)
  }

  // 4. Check file size
  if (buffer.length > STORAGE_CONFIG.MAX_FILE_SIZE) {
    throw new Error(`File too large. Maximum size is ${STORAGE_CONFIG.MAX_FILE_SIZE / 1024 / 1024}MB`)
  }

  // 5. Upload to Supabase
  const key = generateFileKey(filename, folder)
  const client = getSupabase()

  const { data, error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).upload(key, buffer, {
    contentType: normalizedType, // Use normalized type
    cacheControl: '3600',
    upsert: false,
  })

  if (error) {
    throw new Error(`Failed to upload file: ${error.message}`)
  }

  // Get signed URL for download
  const url = await getFileUrl(key)

  return {
    key,
    url,
    filename,
    size: buffer.length,
    contentType: normalizedType,
  }
}

/**
 * Get a signed URL for downloading a file
 *
 * @param key - Storage object key
 * @param expiresInSeconds - URL expiry in seconds (default: 1 hour)
 * @returns Signed URL for file access
 */
export async function getFileUrl(
  key: string,
  expiresInSeconds: number = STORAGE_CONFIG.SIGNED_URL_TTL
): Promise<string> {
  const client = getSupabase()

  const { data, error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).createSignedUrl(key, expiresInSeconds)

  if (error) {
    throw new Error(`Failed to get signed URL: ${error.message}`)
  }

  return data.signedUrl
}

/**
 * Generate signed URLs for multiple files in batch (single API call)
 *
 * This is the preferred method for generating URLs for multiple attachments
 * as it avoids N+1 API calls to Supabase Storage.
 *
 * @param keys - Array of storage object keys
 * @param expiresInSeconds - URL expiry in seconds (default: 1 hour)
 * @returns Map of key → signed URL. Failed keys have empty string values.
 */
export async function getFileUrls(
  keys: string[],
  expiresInSeconds: number = STORAGE_CONFIG.SIGNED_URL_TTL
): Promise<Map<string, string>> {
  if (keys.length === 0) {
    return new Map()
  }

  const client = getSupabase()

  try {
    const { data, error } = await client.storage
      .from(STORAGE_CONFIG.BUCKET_NAME)
      .createSignedUrls(keys, expiresInSeconds)

    if (error) {
      logger.error({ error, keyCount: keys.length }, 'Failed to generate batch signed URLs')
      return new Map()
    }

    return new Map(
      data
        .filter((item): item is typeof item & { path: string } => !!item.signedUrl && item.path !== null)
        .map((item) => [item.path, item.signedUrl])
    )
  } catch (err) {
    logger.error({ err, keyCount: keys.length }, 'Error generating batch signed URLs')
    return new Map()
  }
}

/**
 * Generate a presigned URL for direct client upload
 *
 * @param filename - Original filename
 * @param contentType - MIME type
 * @param folder - Folder path for organization
 * @param context - Upload context (internal or external)
 * @returns Object with upload URL, file key, and expiry info
 */
export async function getUploadUrl(
  filename: string,
  contentType: string,
  folder: string = 'uploads',
  context: UploadContext = 'external'
): Promise<PresignedUploadResult> {
  // 1. Block dangerous extensions (for all contexts)
  if (isDangerousExtension(filename)) {
    throw new Error('File type not allowed: Executable and script files are blocked for security reasons.')
  }

  // 2. Normalize and validate MIME type
  const normalizedType = normalizeMimeType(contentType, filename)
  if (!isAllowedContentType(normalizedType, filename, context)) {
    throw new Error(`File type not allowed: ${contentType}`)
  }

  // 3. Generate upload URL
  const key = generateFileKey(filename, folder)
  const client = getSupabase()

  const { data, error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).createSignedUploadUrl(key)

  if (error) {
    throw new Error(`Failed to create upload URL: ${error.message}`)
  }

  const expiresAt = new Date(Date.now() + STORAGE_CONFIG.UPLOAD_URL_TTL * 1000)

  return {
    uploadUrl: data.signedUrl,
    key,
    expiresIn: STORAGE_CONFIG.UPLOAD_URL_TTL,
    expiresAt,
  }
}

/**
 * Delete a file from storage
 *
 * @param key - Storage object key
 */
export async function deleteFile(key: string): Promise<void> {
  const client = getSupabase()

  const { error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).remove([key])

  if (error) {
    // Supabase doesn't have ignoreNotFound option, so check if it's a not found error
    if (!error.message.includes('not found')) {
      throw new Error(`Failed to delete file: ${error.message}`)
    }
  }
}

/**
 * Check if a file exists in storage
 *
 * @param key - Storage object key
 * @returns True if file exists
 */
export async function fileExists(key: string): Promise<boolean> {
  const client = getSupabase()

  // Try to list the file to check existence
  const dirname = path.dirname(key)
  const basename = path.basename(key)

  const { data, error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).list(dirname, {
    search: basename,
    limit: 1,
  })

  if (error) return false
  return data.length > 0 && data[0].name === basename
}

/**
 * Get file metadata without downloading the file
 *
 * @param key - Storage object key
 * @returns File metadata or null if not found
 */
export async function getFileMetadata(key: string): Promise<FileMetadata | null> {
  const client = getSupabase()
  const dirname = path.dirname(key)
  const basename = path.basename(key)

  try {
    const { data, error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).list(dirname, {
      search: basename,
      limit: 1,
    })

    if (error || !data || data.length === 0) {
      return null
    }

    const file = data[0]
    return {
      key,
      filename: file.name,
      contentType: file.metadata?.mimetype || 'application/octet-stream',
      size: file.metadata?.size || 0,
      created: new Date(file.created_at),
      updated: new Date(file.updated_at || file.created_at),
    }
  } catch (error) {
    return null
  }
}

/**
 * Batch delete multiple files
 *
 * @param keys - Array of storage object keys
 * @returns Number of successfully deleted files
 */
export async function deleteFiles(keys: string[]): Promise<number> {
  if (keys.length === 0) return 0

  const client = getSupabase()

  // Supabase allows up to 1000 files per batch delete
  const batchSize = 1000
  let deleted = 0

  for (let i = 0; i < keys.length; i += batchSize) {
    const batch = keys.slice(i, i + batchSize)
    const { data, error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).remove(batch)

    if (!error && data) {
      deleted += data.length
    }
  }

  return deleted
}

/**
 * List files in a folder
 *
 * @param folder - Folder prefix
 * @param options - Listing options
 * @returns List of file keys and optional next page token
 */
export async function listFiles(
  folder: string,
  options: { limit?: number; pageToken?: string; offset?: number } = {}
): Promise<{ files: string[]; nextPageToken?: string }> {
  const client = getSupabase()

  const limit = options.limit || 100
  const offset = options.offset || 0

  const { data, error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).list(folder, {
    limit,
    offset,
  })

  if (error) {
    throw new Error(`Failed to list files: ${error.message}`)
  }

  // Supabase doesn't provide a pageToken, but we can simulate it using offset
  const hasMore = data.length === limit
  const nextPageToken = hasMore ? String(offset + limit) : undefined

  return {
    files: data.map((f) => `${folder}/${f.name}`),
    nextPageToken,
  }
}

/**
 * Copy a file within storage
 *
 * @param sourceKey - Source file key
 * @param destinationKey - Destination file key
 */
export async function copyFile(sourceKey: string, destinationKey: string): Promise<void> {
  const client = getSupabase()

  const { error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).copy(sourceKey, destinationKey)

  if (error) {
    throw new Error(`Failed to copy file: ${error.message}`)
  }
}

/**
 * Move a file within storage (copy + delete)
 *
 * @param sourceKey - Source file key
 * @param destinationKey - Destination file key
 */
export async function moveFile(sourceKey: string, destinationKey: string): Promise<void> {
  const client = getSupabase()

  const { error } = await client.storage.from(STORAGE_CONFIG.BUCKET_NAME).move(sourceKey, destinationKey)

  if (error) {
    throw new Error(`Failed to move file: ${error.message}`)
  }
}
