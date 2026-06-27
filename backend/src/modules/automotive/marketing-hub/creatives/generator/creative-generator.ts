/**
 * Creative Generator
 * Main AI-powered creative generation orchestrator
 */

import { aiClient } from '../../integrations/ai/ai-client.js'
import type { TenantContext } from '../../services/base.service.js'
import type { CreativeChannel, CreativeContent } from '../creative.schema.js'
import {
  buildEmailSystemPrompt,
  buildEmailUserPrompt,
  parseEmailContent,
  generateEmailHtml,
  type EmailGenerationContext,
} from './email-template.js'
import { buildSmsSystemPrompt, buildSmsUserPrompt, parseSmsContent, type SmsGenerationContext } from './sms-template.js'

export interface GenerateContentInput {
  channel: CreativeChannel
  promotionName: string
  promotionDescription: string
  promotionValue: string
  promotionTerms: string
  brandName: string
  brandVoice?: string
  brandIdentityId?: string
  targetAudience?: string
  tone?: 'professional' | 'friendly' | 'urgent' | 'luxury' | 'casual'
}

/**
 * Generate creative content using AI
 */
export async function generateCreativeContent(
  ctx: TenantContext,
  input: GenerateContentInput
): Promise<CreativeContent> {
  switch (input.channel) {
    case 'email':
      return generateEmailContent(ctx, input)
    case 'sms':
      return generateSmsContent(ctx, input)
    case 'whatsapp':
      return generateWhatsAppContent(ctx, input)
    case 'social_facebook':
    case 'social_instagram':
      return generateSocialContent(ctx, input)
    default:
      throw new Error(`Unsupported channel: ${input.channel}`)
  }
}

/**
 * Generate email creative content
 */
async function generateEmailContent(ctx: TenantContext, input: GenerateContentInput): Promise<CreativeContent> {
  const generationCtx: EmailGenerationContext = {
    brandName: input.brandName,
    brandVoice: input.brandVoice,
    offerName: input.promotionName,
    offerDescription: input.promotionDescription,
    offerValue: input.promotionValue,
    offerTerms: input.promotionTerms,
    targetAudience: input.targetAudience,
    tone: input.tone,
  }

  const systemPrompt = buildEmailSystemPrompt(generationCtx)
  const userPrompt = buildEmailUserPrompt(generationCtx)

  const response = await aiClient.complete(
    {
      systemPrompt,
      prompt: userPrompt,
      temperature: 0.7,
      maxTokens: 2000,
    },
    ctx,
    'creative-generator',
    'generate_email'
  )

  const emailContent = parseEmailContent(response.content)

  // Generate HTML version
  emailContent.html = generateEmailHtml(emailContent, input.brandName)

  return emailContent
}

/**
 * Generate SMS creative content
 */
async function generateSmsContent(ctx: TenantContext, input: GenerateContentInput): Promise<CreativeContent> {
  const generationCtx: SmsGenerationContext = {
    brandName: input.brandName,
    offerName: input.promotionName,
    offerDescription: input.promotionDescription,
    offerValue: input.promotionValue,
    targetAudience: input.targetAudience,
    tone: input.tone,
  }

  const systemPrompt = buildSmsSystemPrompt(generationCtx)
  const userPrompt = buildSmsUserPrompt(generationCtx)

  const response = await aiClient.complete(
    {
      systemPrompt,
      prompt: userPrompt,
      temperature: 0.7,
      maxTokens: 500,
    },
    ctx,
    'creative-generator',
    'generate_sms'
  )

  return parseSmsContent(response.content)
}

/**
 * Generate WhatsApp creative content
 */
async function generateWhatsAppContent(ctx: TenantContext, input: GenerateContentInput): Promise<CreativeContent> {
  const systemPrompt = `You are an expert marketing copywriter for ${input.brandName}, an automotive dealership.

Your task is to write engaging WhatsApp marketing messages that feel personal and conversational.

Guidelines:
- Keep messages under 1000 characters
- Use a conversational, friendly tone
- Include emojis sparingly (1-2 relevant ones)
- Create urgency
- Include clear call to action
- Can be longer than SMS but still concise
- Make it feel personal, not automated`

  const userPrompt = `Generate a WhatsApp marketing message for:

Offer: ${input.promotionName}
Description: ${input.promotionDescription}
Value: ${input.promotionValue}
${input.targetAudience ? `Target Audience: ${input.targetAudience}` : ''}

Return JSON format:
{
  "message": "string (under 1000 chars)",
  "ctaText": "string (button text)",
  "ctaUrl": "string (placeholder URL)"
}`

  const response = await aiClient.complete(
    {
      systemPrompt,
      prompt: userPrompt,
      temperature: 0.7,
      maxTokens: 1000,
    },
    ctx,
    'creative-generator',
    'generate_whatsapp'
  )

  try {
    const parsed = JSON.parse(response.content)
    return {
      message: parsed.message,
      ctaText: parsed.ctaText,
      ctaUrl: parsed.ctaUrl,
    }
  } catch (error) {
    throw new Error('Failed to parse AI WhatsApp response')
  }
}

/**
 * Generate social media creative content
 */
async function generateSocialContent(ctx: TenantContext, input: GenerateContentInput): Promise<CreativeContent> {
  const platform = input.channel === 'social_facebook' ? 'Facebook' : 'Instagram'
  const maxLength = input.channel === 'social_instagram' ? 2200 : 5000

  const systemPrompt = `You are an expert social media marketer for ${input.brandName}, an automotive dealership.

Your task is to create engaging ${platform} posts that drive engagement and conversions.

Guidelines:
- Keep captions under ${maxLength} characters
- Use 5-10 relevant hashtags
- Create thumb-stopping hooks in first line
- Include call to action
- Be authentic and relatable
- Focus on visual storytelling
- ${platform === 'Instagram' ? 'Use Instagram-style formatting with line breaks' : 'Keep Facebook tone more conversational'}`

  const userPrompt = `Generate a ${platform} post for:

Offer: ${input.promotionName}
Description: ${input.promotionDescription}
Value: ${input.promotionValue}
${input.targetAudience ? `Target Audience: ${input.targetAudience}` : ''}

Return JSON format:
{
  "caption": "string (under ${maxLength} chars, use \\n for line breaks)",
  "hashtags": ["string"],
  "linkDescription": "string (what to say about the link)"
}`

  const response = await aiClient.complete(
    {
      systemPrompt,
      prompt: userPrompt,
      temperature: 0.8,
      maxTokens: 1500,
    },
    ctx,
    'creative-generator',
    'generate_social'
  )

  try {
    const parsed = JSON.parse(response.content)
    return {
      caption: parsed.caption,
      hashtags: parsed.hashtags,
      linkDescription: parsed.linkDescription,
    }
  } catch (error) {
    throw new Error('Failed to parse AI social response')
  }
}

/**
 * Regenerate specific parts of content
 */
export async function regenerateContentPart(
  ctx: TenantContext,
  channel: CreativeChannel,
  part: 'subject' | 'headline' | 'body' | 'cta' | 'caption',
  currentContent: CreativeContent,
  input: GenerateContentInput
): Promise<Partial<CreativeContent>> {
  // Build focused prompt for specific part
  const systemPrompt = `You are a marketing copywriter. Generate only the requested part of marketing content.`

  let userPrompt = ''
  let maxTokens = 200

  switch (part) {
    case 'subject':
      userPrompt = `Generate 3 alternative email subject lines (max 50 chars each) for: ${input.promotionName}. Return JSON: { "options": ["string"] }`
      break
    case 'headline':
      userPrompt = `Generate 3 alternative headlines for: ${input.promotionName}. Make them compelling and benefit-focused. Return JSON: { "options": ["string"] }`
      maxTokens = 300
      break
    case 'cta':
      userPrompt = `Generate 3 alternative call-to-action buttons for: ${input.promotionName}. Keep them action-oriented and urgent. Return JSON: { "options": ["string"] }`
      break
    default:
      throw new Error(`Regeneration not supported for part: ${part}`)
  }

  const response = await aiClient.complete(
    {
      systemPrompt,
      prompt: userPrompt,
      temperature: 0.9, // Higher temp for more variation
      maxTokens,
    },
    ctx,
    'creative-generator',
    `regenerate_${part}`
  )

  const parsed = JSON.parse(response.content)
  return { [part]: parsed.options[0] } // Return first option
}
