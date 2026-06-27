/**
 * Channel Configuration
 *
 * Defines constraints for each messaging channel including attachment limits,
 * rich text support, and allowed file types.
 */

export type InboxChannel = 'email' | 'sms' | 'whatsapp' | 'chat' | 'instagram' | 'facebook' | 'telegram'

export interface ChannelConfig {
  supportsAttachments: boolean
  supportsRichText: boolean
  maxSize: number // Maximum file size in bytes
  maxFiles: number // Maximum number of attachments per message
  allowedTypes: string[] // MIME types or wildcards like '*/*'
  characterLimit?: number // Maximum message length (undefined = unlimited)
}

export const CHANNEL_CONFIGS: Record<InboxChannel, ChannelConfig> = {
  email: {
    supportsAttachments: true,
    supportsRichText: true,
    maxSize: 25 * 1024 * 1024, // 25MB
    maxFiles: 10,
    allowedTypes: ['*/*'],
    characterLimit: undefined,
  },
  sms: {
    supportsAttachments: false,
    supportsRichText: false,
    maxSize: 0,
    maxFiles: 0,
    allowedTypes: [],
    characterLimit: 160,
  },
  whatsapp: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 16 * 1024 * 1024, // 16MB
    maxFiles: 1, // WhatsApp only allows 1 attachment per message
    allowedTypes: [
      // Images
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      // Videos
      'video/mp4',
      'video/3gpp',
      // Audio
      'audio/aac',
      'audio/mp4',
      'audio/mpeg',
      'audio/amr',
      'audio/ogg',
      // Documents
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
    characterLimit: 4096,
  },
  chat: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 10 * 1024 * 1024, // 10MB
    maxFiles: 5,
    allowedTypes: ['*/*'],
    characterLimit: 10000,
  },
  instagram: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 8 * 1024 * 1024, // 8MB
    maxFiles: 1,
    allowedTypes: ['image/jpeg', 'image/png', 'video/mp4'],
    characterLimit: undefined,
  },
  facebook: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 25 * 1024 * 1024, // 25MB
    maxFiles: 10,
    allowedTypes: ['*/*'],
    characterLimit: undefined,
  },
  telegram: {
    supportsAttachments: true,
    supportsRichText: false, // Telegram uses markdown, not HTML
    maxSize: 50 * 1024 * 1024, // 50MB
    maxFiles: 10,
    allowedTypes: ['*/*'],
    characterLimit: undefined,
  },
}

/**
 * Get channel configuration with fallback to chat defaults
 */
export function getChannelConfig(channel: string): ChannelConfig {
  return CHANNEL_CONFIGS[channel as InboxChannel] || CHANNEL_CONFIGS.chat
}

/**
 * Check if a file type is allowed for a channel
 */
export function isFileTypeAllowed(channel: string, contentType: string): boolean {
  const config = getChannelConfig(channel)

  if (!config.supportsAttachments) return false
  if (config.allowedTypes.includes('*/*')) return true

  // Check exact match or wildcard (e.g., 'image/*')
  return config.allowedTypes.some((allowed) => {
    if (allowed === contentType) return true
    if (allowed.endsWith('/*')) {
      const prefix = allowed.replace('/*', '/')
      return contentType.startsWith(prefix)
    }
    return false
  })
}

/**
 * Check if a file size is within limits for a channel
 */
export function isFileSizeAllowed(channel: string, size: number): boolean {
  const config = getChannelConfig(channel)
  return config.supportsAttachments && size <= config.maxSize
}

/**
 * Format file size limit for display
 */
export function formatSizeLimit(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  return `${mb}MB`
}
