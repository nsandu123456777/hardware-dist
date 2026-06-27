/**
 * A/B Variant Generator
 * Creates multiple versions of creative for A/B testing
 */

import { aiClient } from '../../integrations/ai/ai-client.js'
import type { TenantContext } from '../../services/base.service.js'
import type { CreativeContent, CreativeChannel } from '../creative.schema.js'

export type VariantType = 'subject' | 'cta' | 'headline' | 'tone'

export interface GenerateVariantsInput {
  originalContent: CreativeContent
  channel: CreativeChannel
  variantCount: number
  variantTypes?: VariantType[]
  brandName: string
  promotionName: string
}

/**
 * Generate A/B test variants of creative content
 */
export async function generateVariants(ctx: TenantContext, input: GenerateVariantsInput): Promise<CreativeContent[]> {
  const variants: CreativeContent[] = []

  // Default to all variant types if none specified
  const types = input.variantTypes || ['subject', 'cta', 'headline']

  for (let i = 0; i < input.variantCount; i++) {
    // Randomly select a variant type for this iteration
    const variantType = types[i % types.length]

    const variant = await generateSingleVariant(
      ctx,
      input.originalContent,
      input.channel,
      variantType,
      input.brandName,
      input.promotionName
    )

    variants.push(variant)
  }

  return variants
}

/**
 * Generate a single variant with specific change
 */
async function generateSingleVariant(
  ctx: TenantContext,
  original: CreativeContent,
  channel: CreativeChannel,
  variantType: VariantType,
  brandName: string,
  promotionName: string
): Promise<CreativeContent> {
  const variant = { ...original }

  switch (channel) {
    case 'email':
      return generateEmailVariant(ctx, variant, variantType, brandName, promotionName)
    case 'sms':
      return generateSmsVariant(ctx, variant, variantType, promotionName)
    case 'social_facebook':
    case 'social_instagram':
      return generateSocialVariant(ctx, variant, variantType, promotionName)
    default:
      return variant
  }
}

/**
 * Generate email variant
 */
async function generateEmailVariant(
  ctx: TenantContext,
  original: CreativeContent,
  variantType: VariantType,
  brandName: string,
  promotionName: string
): Promise<CreativeContent> {
  if (!('subject' in original)) {
    throw new Error('Invalid content type for email variant')
  }

  const variant = { ...original }

  if (variantType === 'subject') {
    // Generate alternative subject line
    const systemPrompt = `You are a marketing copywriter for ${brandName}. Generate alternative email subject lines for A/B testing.`
    const userPrompt = `Generate 1 alternative subject line (max 50 chars) for promotion "${promotionName}".

Original subject: "${original.subject}"

Requirements:
- Different approach or angle than original
- Test hypothesis (e.g., personalization vs urgency vs benefit-focused)
- Still relevant to the promotion
- Under 50 characters

Return JSON: { "subject": "string", "hypothesis": "string (what this variant tests)" }`

    const response = await aiClient.complete(
      {
        systemPrompt,
        prompt: userPrompt,
        temperature: 0.9,
        maxTokens: 200,
      },
      ctx,
      'ab-variant-generator',
      'generate_subject'
    )

    const parsed = JSON.parse(response.content)
    variant.subject = parsed.subject
  }

  if (variantType === 'cta') {
    // Generate alternative CTA
    const systemPrompt = `You are a marketing copywriter for ${brandName}. Generate alternative call-to-action text for A/B testing.`
    const userPrompt = `Generate 1 alternative CTA button text for promotion "${promotionName}".

Original CTA: "${original.callToAction?.text}"

Requirements:
- Different action verb or framing
- Test hypothesis (e.g., urgency vs benefit vs curiosity)
- 2-5 words max
- Clear action

Return JSON: { "text": "string", "hypothesis": "string" }`

    const response = await aiClient.complete(
      {
        systemPrompt,
        prompt: userPrompt,
        temperature: 0.9,
        maxTokens: 150,
      },
      ctx,
      'ab-variant-generator',
      'generate_cta'
    )

    const parsed = JSON.parse(response.content)
    if (variant.callToAction) {
      variant.callToAction.text = parsed.text
    }
  }

  if (variantType === 'headline') {
    // Generate alternative headline
    const systemPrompt = `You are a marketing copywriter for ${brandName}. Generate alternative headlines for A/B testing.`
    const userPrompt = `Generate 1 alternative headline for promotion "${promotionName}".

Original headline: "${original.headline}"

Requirements:
- Different emotional appeal or angle
- Test hypothesis (e.g., benefit vs feature vs transformation)
- Compelling and clear
- 5-15 words

Return JSON: { "headline": "string", "hypothesis": "string" }`

    const response = await aiClient.complete(
      {
        systemPrompt,
        prompt: userPrompt,
        temperature: 0.9,
        maxTokens: 200,
      },
      ctx,
      'ab-variant-generator',
      'generate_headline'
    )

    const parsed = JSON.parse(response.content)
    variant.headline = parsed.headline
  }

  if (variantType === 'tone') {
    // Rewrite with different tone
    const tones = ['urgent', 'professional', 'friendly', 'luxury']
    const randomTone = tones[Math.floor(Math.random() * tones.length)]

    const systemPrompt = `You are a marketing copywriter for ${brandName}. Rewrite email content with a ${randomTone} tone.`
    const userPrompt = `Rewrite this email body with a ${randomTone} tone:

"${original.body}"

Keep the same information and key points, but adjust the tone. Return JSON: { "body": "string" }`

    const response = await aiClient.complete(
      {
        systemPrompt,
        prompt: userPrompt,
        temperature: 0.7,
        maxTokens: 1000,
      },
      ctx,
      'ab-variant-generator',
      'generate_tone'
    )

    const parsed = JSON.parse(response.content)
    variant.body = parsed.body
  }

  return variant
}

/**
 * Generate SMS variant
 */
async function generateSmsVariant(
  ctx: TenantContext,
  original: CreativeContent,
  variantType: VariantType,
  promotionName: string
): Promise<CreativeContent> {
  if (!('message' in original)) {
    throw new Error('Invalid content type for SMS variant')
  }

  const variant = { ...original }

  // For SMS, main variation is the message itself
  const systemPrompt = `You are a marketing copywriter. Generate alternative SMS messages for A/B testing.`
  const userPrompt = `Generate 1 alternative SMS message (under 160 chars) for promotion "${promotionName}".

Original message: "${original.message}"

Requirements:
- Different approach (e.g., urgency vs benefit vs curiosity)
- Under 160 characters
- Clear call to action
- Test a specific hypothesis

Return JSON: { "message": "string", "hypothesis": "string" }`

  const response = await aiClient.complete(
    {
      systemPrompt,
      prompt: userPrompt,
      temperature: 0.9,
      maxTokens: 200,
    },
    ctx,
    'ab-variant-generator',
    'generate_sms_variant'
  )

  const parsed = JSON.parse(response.content)
  variant.message = parsed.message

  return variant
}

/**
 * Generate social media variant
 */
async function generateSocialVariant(
  ctx: TenantContext,
  original: CreativeContent,
  variantType: VariantType,
  promotionName: string
): Promise<CreativeContent> {
  if (!('caption' in original)) {
    throw new Error('Invalid content type for social variant')
  }

  const variant = { ...original }

  if (variantType === 'headline') {
    // Vary the opening hook
    const systemPrompt = `You are a social media marketer. Generate alternative opening lines for A/B testing.`
    const userPrompt = `Generate 1 alternative opening line for social post about "${promotionName}".

Original caption start: "${original.caption.split('\n')[0]}"

Requirements:
- Hook that stops scrolling
- Different angle or emotion
- 1-2 sentences
- Test hypothesis

Return JSON: { "hook": "string", "hypothesis": "string" }`

    const response = await aiClient.complete(
      {
        systemPrompt,
        prompt: userPrompt,
        temperature: 0.9,
        maxTokens: 200,
      },
      ctx,
      'ab-variant-generator',
      'generate_social_hook'
    )

    const parsed = JSON.parse(response.content)
    const lines = variant.caption.split('\n')
    lines[0] = parsed.hook
    variant.caption = lines.join('\n')
  } else {
    // Generate different hashtag strategy
    const systemPrompt = `You are a social media marketer. Generate alternative hashtag sets for A/B testing.`
    const userPrompt = `Generate an alternative hashtag set for social post about "${promotionName}".

Original hashtags: ${original.hashtags?.join(', ') || 'none'}

Requirements:
- 5-10 relevant hashtags
- Mix of broad and niche
- Different strategy (e.g., branded vs trending vs niche)

Return JSON: { "hashtags": ["string"], "strategy": "string" }`

    const response = await aiClient.complete(
      {
        systemPrompt,
        prompt: userPrompt,
        temperature: 0.9,
        maxTokens: 300,
      },
      ctx,
      'ab-variant-generator',
      'generate_hashtags'
    )

    const parsed = JSON.parse(response.content)
    variant.hashtags = parsed.hashtags
  }

  return variant
}

/**
 * Analyze which variant performed better
 */
export function compareVariantPerformance(
  variantA: { impressions: number; clicks: number; conversions: number },
  variantB: { impressions: number; clicks: number; conversions: number }
): {
  winner: 'A' | 'B' | 'tie'
  confidence: number
  metrics: {
    ctrA: number
    ctrB: number
    conversionRateA: number
    conversionRateB: number
    improvement: number
  }
} {
  // Calculate CTR
  const ctrA = variantA.impressions > 0 ? (variantA.clicks / variantA.impressions) * 100 : 0
  const ctrB = variantB.impressions > 0 ? (variantB.clicks / variantB.impressions) * 100 : 0

  // Calculate conversion rates
  const conversionRateA = variantA.clicks > 0 ? (variantA.conversions / variantA.clicks) * 100 : 0
  const conversionRateB = variantB.clicks > 0 ? (variantB.conversions / variantB.clicks) * 100 : 0

  // Determine winner based on conversions (primary metric)
  let winner: 'A' | 'B' | 'tie'
  let improvement = 0

  if (conversionRateA > conversionRateB * 1.1) {
    // A is at least 10% better
    winner = 'A'
    improvement = ((conversionRateA - conversionRateB) / conversionRateB) * 100
  } else if (conversionRateB > conversionRateA * 1.1) {
    // B is at least 10% better
    winner = 'B'
    improvement = ((conversionRateB - conversionRateA) / conversionRateA) * 100
  } else {
    winner = 'tie'
  }

  // Simple confidence calculation (would use proper statistical test in production)
  const totalSamples = variantA.impressions + variantB.impressions
  const confidence = Math.min(95, (totalSamples / 1000) * 95) // Rough approximation

  return {
    winner,
    confidence,
    metrics: {
      ctrA,
      ctrB,
      conversionRateA,
      conversionRateB,
      improvement: Math.abs(improvement),
    },
  }
}
