/**
 * Inbox Utilities
 *
 * Utility functions for inbox attachments including storage download and base64 conversion.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js'
import { logger } from '../../utils/logger.js'

// Configuration
const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const BUCKET_NAME = process.env.STORAGE_BUCKET || 'zorah-files'
const DOWNLOAD_TIMEOUT_MS = 30000 // 30 seconds

// Check if storage is configured
const STORAGE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY)

// Lazy-init Supabase client
let supabase: SupabaseClient | null = null

function getSupabase(): SupabaseClient {
  if (!STORAGE_CONFIGURED) {
    throw new Error('Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  }
  if (!supabase) {
    supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_KEY!, {
      auth: { persistSession: false },
    })
  }
  return supabase
}

/**
 * Download a file from Supabase Storage as a Buffer
 *
 * @param key - Storage object key
 * @param timeoutMs - Timeout in milliseconds (default: 30s)
 * @returns File content as Buffer
 */
export async function downloadFromStorage(key: string, timeoutMs: number = DOWNLOAD_TIMEOUT_MS): Promise<Buffer> {
  const client = getSupabase()

  // Create timeout promise
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Download timeout: ${key} took longer than ${timeoutMs}ms`))
    }, timeoutMs)
  })

  try {
    // Race between download and timeout
    const result = await Promise.race([client.storage.from(BUCKET_NAME).download(key), timeoutPromise])

    if (result.error) {
      throw new Error(`Failed to download file: ${result.error.message}`)
    }

    if (!result.data) {
      throw new Error('No data returned from storage')
    }

    // Convert Blob to Buffer
    const arrayBuffer = await result.data.arrayBuffer()
    return Buffer.from(arrayBuffer)
  } catch (error) {
    logger.error({ error, key }, 'Failed to download file from storage')
    throw error
  }
}

// Keep backward-compatible alias during transition
export const downloadFromGCS = downloadFromStorage

/**
 * Convert a Buffer to base64 string
 *
 * @param buffer - File content as Buffer
 * @returns Base64-encoded string
 */
export function toBase64(buffer: Buffer): string {
  return buffer.toString('base64')
}

/**
 * Download a file from storage and convert to base64
 *
 * @param key - Storage object key
 * @param timeoutMs - Timeout in milliseconds (default: 30s)
 * @returns Base64-encoded file content
 */
export async function downloadAsBase64(key: string, timeoutMs: number = DOWNLOAD_TIMEOUT_MS): Promise<string> {
  const buffer = await downloadFromStorage(key, timeoutMs)
  return toBase64(buffer)
}

/**
 * Channel configuration for attachments
 */
export interface ChannelAttachmentConfig {
  supportsAttachments: boolean
  maxSize: number
  maxFiles: number
}

export const CHANNEL_ATTACHMENT_CONFIGS: Record<string, ChannelAttachmentConfig> = {
  email: {
    supportsAttachments: true,
    maxSize: 25 * 1024 * 1024, // 25MB
    maxFiles: 10,
  },
  sms: {
    supportsAttachments: false,
    maxSize: 0,
    maxFiles: 0,
  },
  whatsapp: {
    supportsAttachments: true,
    maxSize: 16 * 1024 * 1024, // 16MB
    maxFiles: 1,
  },
  chat: {
    supportsAttachments: true,
    maxSize: 10 * 1024 * 1024, // 10MB
    maxFiles: 5,
  },
  instagram: {
    supportsAttachments: true,
    maxSize: 8 * 1024 * 1024, // 8MB
    maxFiles: 1,
  },
  facebook: {
    supportsAttachments: true,
    maxSize: 25 * 1024 * 1024, // 25MB
    maxFiles: 10,
  },
  telegram: {
    supportsAttachments: true,
    maxSize: 50 * 1024 * 1024, // 50MB
    maxFiles: 10,
  },
  internal: {
    supportsAttachments: true,
    maxSize: 25 * 1024 * 1024, // 25MB
    maxFiles: 10,
  },
}

/**
 * Get channel attachment configuration with fallback
 */
export function getChannelAttachmentConfig(channel: string): ChannelAttachmentConfig {
  return CHANNEL_ATTACHMENT_CONFIGS[channel] || CHANNEL_ATTACHMENT_CONFIGS.chat
}
