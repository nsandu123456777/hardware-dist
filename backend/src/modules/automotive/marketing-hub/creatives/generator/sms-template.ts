/**
 * SMS Creative Generator
 * AI prompts and templates for SMS content generation
 */

import type { SmsContent } from '../creative.schema.js'

export interface SmsGenerationContext {
  brandName: string
  offerName: string
  offerDescription: string
  offerValue: string
  targetAudience?: string
  tone?: 'professional' | 'friendly' | 'urgent' | 'luxury' | 'casual'
}

/**
 * Build system prompt for SMS generation
 */
export function buildSmsSystemPrompt(ctx: SmsGenerationContext): string {
  const tone = ctx.tone || 'friendly'

  return `You are an expert marketing copywriter for ${ctx.brandName}, an automotive dealership.

Tone: ${tone}

Your task is to write concise, impactful SMS marketing messages that drive immediate action.

Guidelines:
- Keep messages under 160 characters (including brand name and URL)
- Front-load the most important information
- Use clear, direct language
- Create urgency with time-sensitive offers
- Include a clear call to action
- Avoid marketing jargon or complex terms
- Make every character count
- Don't use emojis unless specifically requested
- End with a short URL placeholder like "Reply STOP to opt out"`
}

/**
 * Build user prompt for SMS generation
 */
export function buildSmsUserPrompt(ctx: SmsGenerationContext): string {
  return `Generate an SMS marketing message for the following promotional offer:

Offer Name: ${ctx.offerName}
Description: ${ctx.offerDescription}
Value: ${ctx.offerValue}
${ctx.targetAudience ? `Target Audience: ${ctx.targetAudience}` : ''}

Requirements:
- Must be under 160 characters total
- Include brand name "${ctx.brandName}"
- Include placeholder for short URL: [LINK]
- Create urgency
- Clear call to action

Return the content in JSON format:
{
  "message": "string (complete SMS text under 160 chars)"
}`
}

/**
 * Parse AI response to SmsContent
 */
export function parseSmsContent(response: string): SmsContent {
  try {
    const parsed = JSON.parse(response)
    return {
      message: parsed.message,
    }
  } catch (error) {
    throw new Error('Failed to parse AI SMS response')
  }
}

/**
 * Validate SMS length
 */
export function validateSmsLength(message: string): {
  valid: boolean
  length: number
  segments: number
  warning?: string
} {
  const length = message.length

  // SMS segments: 160 chars for single, 153 chars per segment for multi
  const segments = length <= 160 ? 1 : Math.ceil(length / 153)

  return {
    valid: length <= 160,
    length,
    segments,
    ...(length > 160 && {
      warning: `Message exceeds 160 characters and will be sent as ${segments} segments`,
    }),
  }
}

/**
 * Insert short URL into SMS message
 */
export function insertShortUrl(message: string, shortUrl: string): string {
  return message.replace(/\[LINK\]/g, shortUrl)
}

/**
 * Truncate SMS message to fit character limit
 */
export function truncateSms(message: string, maxLength: number = 160): string {
  if (message.length <= maxLength) {
    return message
  }

  // Try to truncate at last space before limit
  const truncated = message.substring(0, maxLength - 3)
  const lastSpace = truncated.lastIndexOf(' ')

  if (lastSpace > maxLength * 0.8) {
    return truncated.substring(0, lastSpace) + '...'
  }

  return truncated + '...'
}

/**
 * Estimate SMS cost (based on segments)
 */
export function estimateSmsCost(
  message: string,
  costPerSegment: number = 0.1
): {
  segments: number
  estimatedCost: number
} {
  const validation = validateSmsLength(message)

  return {
    segments: validation.segments,
    estimatedCost: validation.segments * costPerSegment,
  }
}
