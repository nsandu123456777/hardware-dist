/**
 * Channel Validation Schemas
 *
 * Zod schemas for validating channel connection inputs.
 * Uses shared base schemas to avoid duplication.
 *
 * All string inputs use .trim() to handle whitespace from copy-paste,
 * which is a common source of validation failures.
 */

import { z } from 'zod'

// =============================================================================
// Shared Validation Patterns
// =============================================================================

/**
 * E.164 phone number format validation.
 * @see https://www.twilio.com/docs/glossary/what-e164
 *
 * Format: +[country code][number]
 * - Starts with +
 * - Country code: 1-3 digits (no leading 0)
 * - Total digits: 1-15 (including country code)
 */
const e164PhoneNumber = z
  .string()
  .trim()
  .min(1, 'Phone number is required')
  .regex(/^\+[1-9]\d{1,14}$/, 'Phone number must be in E.164 format (e.g., +12025551234)')

/**
 * Twilio Account SID format validation.
 * @see https://www.twilio.com/docs/glossary/what-is-a-sid
 *
 * Format: AC followed by 32 hexadecimal characters (0-9, a-f, A-F).
 * Total length: 34 characters.
 */
const twilioAccountSid = z
  .string()
  .trim()
  .min(1, 'Account SID is required')
  .regex(/^AC[a-f0-9]{32}$/i, 'Invalid Twilio Account SID format')

/**
 * Twilio Auth Token validation.
 * Auth tokens are 32 alphanumeric characters.
 */
const twilioAuthToken = z.string().trim().min(1, 'Auth Token is required').min(32, 'Auth Token appears to be invalid')

/**
 * Numeric page ID validation (for Facebook/Instagram).
 */
const numericPageId = z.string().trim().min(1, 'Page ID is required').regex(/^\d+$/, 'Page ID must be numeric')

/**
 * Page access token validation (for Facebook/Instagram).
 */
const pageAccessToken = z.string().trim().min(1, 'Page access token is required')

// =============================================================================
// Shared Base Schemas
// =============================================================================

/**
 * Base schema for Twilio-based channels (SMS, WhatsApp).
 * Contains common fields for all Twilio integrations.
 */
const twilioCredentialsSchema = z.object({
  phoneNumber: e164PhoneNumber,
  accountSid: twilioAccountSid,
  authToken: twilioAuthToken,
})

/**
 * Base schema for Meta-based channels (Facebook, Instagram).
 * Contains common fields for Facebook/Instagram integrations.
 */
const metaPageCredentialsSchema = z.object({
  pageId: numericPageId,
  pageAccessToken: pageAccessToken,
})

// =============================================================================
// Channel-Specific Schemas
// =============================================================================

/**
 * SMS channel via Twilio.
 */
export const twilioSmsSchema = twilioCredentialsSchema

/**
 * WhatsApp channel via Twilio.
 * Uses same credentials as SMS.
 */
export const twilioWhatsappSchema = twilioCredentialsSchema

/**
 * Web Chat widget configuration.
 */
export const webChatSchema = z.object({
  websiteUrl: z
    .string()
    .trim()
    .min(1, 'Website URL is required')
    .url('Must be a valid URL')
    .regex(/^https?:\/\//, 'URL must start with http:// or https://'),
  welcomeTitle: z.string().trim().max(100, 'Welcome title must be 100 characters or less').optional(),
  welcomeTagline: z.string().trim().max(200, 'Welcome tagline must be 200 characters or less').optional(),
  primaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code (e.g., #1F93FF)')
    .optional(),
  replyTime: z.enum(['few_minutes', 'few_hours', 'one_day']).optional(),
})

/**
 * Telegram bot configuration.
 * @see https://core.telegram.org/bots/api#authorizing-your-bot
 *
 * Format: {bot_id}:{token}
 * - bot_id: numeric
 * - token: 35+ alphanumeric characters with hyphens/underscores
 */
export const telegramSchema = z.object({
  botToken: z
    .string()
    .trim()
    .min(1, 'Bot token is required')
    .regex(/^\d+:[A-Za-z0-9_-]{35,}$/, 'Invalid Telegram bot token format'),
})

/**
 * Facebook Messenger channel.
 */
export const facebookSchema = metaPageCredentialsSchema

/**
 * Instagram DM channel.
 * Uses same credentials as Facebook (Instagram Business accounts are linked to FB Pages).
 */
export const instagramSchema = metaPageCredentialsSchema.extend({
  // Override error message to be more specific for Instagram
  pageId: z.string().trim().min(1, 'Facebook Page ID is required').regex(/^\d+$/, 'Page ID must be numeric'),
})

// =============================================================================
// Inferred Types
// =============================================================================

export type TwilioSmsInput = z.infer<typeof twilioSmsSchema>
export type TwilioWhatsappInput = z.infer<typeof twilioWhatsappSchema>
export type WebChatInput = z.infer<typeof webChatSchema>
export type TelegramInput = z.infer<typeof telegramSchema>
export type FacebookInput = z.infer<typeof facebookSchema>
export type InstagramInput = z.infer<typeof instagramSchema>
