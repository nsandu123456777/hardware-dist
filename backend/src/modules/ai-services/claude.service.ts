/**
 * Claude AI Service
 * Integration with Anthropic Claude for copy generation
 */

import Anthropic from '@anthropic-ai/sdk'
import { logger } from '../../utils/logger.js'
import type {
  CopyGenerationRequest,
  CopyGenerationResult,
  BrandComplianceCheck,
  BrandContext,
  AIProvider,
} from './ai.types.js'

// Claude model configuration
const CLAUDE_MODEL = 'claude-sonnet-4-20250514'

// Pricing per 1M tokens (in USD)
const CLAUDE_INPUT_COST_PER_MILLION = 3.0
const CLAUDE_OUTPUT_COST_PER_MILLION = 15.0

let anthropicClient: Anthropic | null = null

function getClient(): Anthropic {
  if (!anthropicClient) {
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set')
    }
    anthropicClient = new Anthropic({ apiKey })
  }
  return anthropicClient
}

/**
 * Public accessor for the shared Anthropic client singleton.
 *
 * Vertical modules that need their own Claude calls (with their own prompts,
 * tools, model selection, etc.) should import this rather than instantiate
 * their own client — keeps API-key bootstrap centralised. Caller owns the
 * prompt, tool definitions, and response parsing.
 */
export function getAnthropicClient(): Anthropic {
  return getClient()
}

/**
 * Generate marketing copy using Claude
 */
export async function generateCopy(
  request: CopyGenerationRequest,
  brandContext?: BrandContext
): Promise<CopyGenerationResult> {
  const client = getClient()
  const variations = request.variations || 1
  const maxTokens = request.maxTokens || 1000
  const temperature = request.temperature ?? 0.7

  // Build the system prompt with brand context
  let systemPrompt = `You are an expert marketing copywriter. Generate compelling, engaging copy that converts.`

  if (brandContext) {
    systemPrompt += `

You are writing for the brand "${brandContext.name}".

Brand Voice Guidelines:
${brandContext.voice.tone?.length ? `- Tone: ${brandContext.voice.tone.join(', ')}` : ''}
${brandContext.voice.personality?.length ? `- Personality: ${brandContext.voice.personality.join(', ')}` : ''}
${brandContext.voice.doUse?.length ? `- Words/phrases to USE: ${brandContext.voice.doUse.join(', ')}` : ''}
${brandContext.voice.dontUse?.length ? `- Words/phrases to AVOID: ${brandContext.voice.dontUse.join(', ')}` : ''}
${brandContext.taglines?.length ? `- Brand taglines for reference: ${brandContext.taglines.join(' | ')}` : ''}

Brand Colors (for reference when mentioning visuals):
- Primary: ${brandContext.colors.primary}
${brandContext.colors.secondary ? `- Secondary: ${brandContext.colors.secondary}` : ''}
${brandContext.colors.accent ? `- Accent: ${brandContext.colors.accent}` : ''}`
  }

  if (request.tone?.length) {
    systemPrompt += `

Desired tone for this piece: ${request.tone.join(', ')}`
  }

  // Build the user prompt
  let userPrompt = request.prompt

  if (request.context) {
    userPrompt = `Context: ${request.context}

${userPrompt}`
  }

  if (variations > 1) {
    userPrompt += `

Generate ${variations} different variations of this copy, each with a slightly different approach. Label them as Variation 1, Variation 2, etc.`
  }

  if (request.length) {
    const lengthGuide = {
      short: 'Keep the copy concise, around 50-100 words.',
      medium: 'Aim for a moderate length, around 150-250 words.',
      long: 'Create detailed, comprehensive copy, around 300-500 words.',
    }
    userPrompt += `

${lengthGuide[request.length]}`
  }

  if (request.format === 'html') {
    userPrompt += `

Format the output as HTML with appropriate tags (p, strong, em, ul, li, etc.).`
  } else if (request.format === 'markdown') {
    userPrompt += `

Format the output as Markdown.`
  }

  try {
    logger.info({ prompt: userPrompt.slice(0, 100), variations }, 'Generating copy with Claude')

    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      temperature,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude')
    }

    // Parse variations from response
    const text = content.text
    const variationsList: Array<{ content: string; format: string }> = []

    if (variations > 1) {
      // Try to split by variation markers
      const variationRegex = /Variation\s*(\d+)[:\s]*/gi
      const parts = text.split(variationRegex).filter((p) => p.trim() && !/^\d+$/.test(p.trim()))

      for (const part of parts) {
        variationsList.push({
          content: part.trim(),
          format: request.format || 'plain',
        })
      }

      // If splitting didn't work, just use the whole response
      if (variationsList.length === 0) {
        variationsList.push({
          content: text,
          format: request.format || 'plain',
        })
      }
    } else {
      variationsList.push({
        content: text,
        format: request.format || 'plain',
      })
    }

    // Calculate cost
    const inputTokens = response.usage.input_tokens
    const outputTokens = response.usage.output_tokens
    const cost =
      (inputTokens * CLAUDE_INPUT_COST_PER_MILLION) / 1_000_000 +
      (outputTokens * CLAUDE_OUTPUT_COST_PER_MILLION) / 1_000_000

    logger.info(
      { variationCount: variationsList.length, inputTokens, outputTokens, cost },
      'Copy generated successfully'
    )

    return {
      variations: variationsList,
      promptUsed: userPrompt,
      model: CLAUDE_MODEL,
      provider: 'claude' as AIProvider,
      tokensUsed: inputTokens + outputTokens,
      cost,
    }
  } catch (error) {
    logger.error({ error }, 'Failed to generate copy with Claude')
    throw error
  }
}

/**
 * Check content for brand compliance using Claude
 */
export async function checkBrandCompliance(content: string, brandContext: BrandContext): Promise<BrandComplianceCheck> {
  const client = getClient()

  const systemPrompt = `You are a brand compliance expert. Analyze content for adherence to brand guidelines and provide a detailed compliance report.`

  const userPrompt = `Analyze the following content for compliance with this brand's guidelines:

Brand: ${brandContext.name}

Brand Voice Guidelines:
${brandContext.voice.tone?.length ? `- Tone: ${brandContext.voice.tone.join(', ')}` : ''}
${brandContext.voice.personality?.length ? `- Personality: ${brandContext.voice.personality.join(', ')}` : ''}
${brandContext.voice.doUse?.length ? `- Words/phrases to USE: ${brandContext.voice.doUse.join(', ')}` : ''}
${brandContext.voice.dontUse?.length ? `- Words/phrases to AVOID: ${brandContext.voice.dontUse.join(', ')}` : ''}

Content to analyze:
"""
${content}
"""

Provide your analysis as JSON with:
- score: 0-100 compliance score
- passed: true if score >= 70
- issues: array of { type, description, severity, suggestion }
  - type: one of "color", "tone", "terminology", "style"
  - severity: one of "low", "medium", "high"
- suggestions: array of improvement suggestions

Return ONLY the JSON object, no other text.`

  try {
    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 1000,
      temperature: 0.3, // Lower temperature for more consistent analysis
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude')
    }

    // Parse JSON from response
    const jsonMatch = content.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('Failed to parse compliance check response')
    }

    return JSON.parse(jsonMatch[0]) as BrandComplianceCheck
  } catch (error) {
    logger.error({ error }, 'Failed to check brand compliance with Claude')
    throw error
  }
}

/**
 * Generate email subject lines using Claude
 */
export async function generateSubjectLines(
  context: string,
  brandContext?: BrandContext,
  count: number = 5
): Promise<string[]> {
  const client = getClient()

  let systemPrompt = `You are an email marketing expert. Generate compelling, high-converting email subject lines.`

  if (brandContext) {
    systemPrompt += `

Writing for brand "${brandContext.name}".
${brandContext.voice.tone?.length ? `Tone: ${brandContext.voice.tone.join(', ')}` : ''}`
  }

  const userPrompt = `Generate ${count} email subject lines for the following:

${context}

Requirements:
- Keep under 50 characters when possible
- Create urgency or curiosity
- Be specific and relevant
- Avoid spam trigger words

Return ONLY the subject lines, one per line, numbered 1-${count}.`

  try {
    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 500,
      temperature: 0.8, // Higher temperature for creativity
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude')
    }

    // Parse subject lines from response
    const lines = content.text
      .split('\n')
      .map((line) => line.replace(/^\d+[\.\):\-]\s*/, '').trim())
      .filter((line) => line.length > 0)

    return lines.slice(0, count)
  } catch (error) {
    logger.error({ error }, 'Failed to generate subject lines with Claude')
    throw error
  }
}

/**
 * Generate vehicle listing description using Claude
 */
export async function generateVehicleDescription(
  vehicleData: {
    make: string
    model: string
    year: number
    trim?: string
    color?: string
    price?: number
    mileage?: number
    features?: string[]
  },
  brandContext?: BrandContext,
  length: 'short' | 'medium' | 'long' = 'medium'
): Promise<string> {
  const client = getClient()

  let systemPrompt = `You are an expert automotive copywriter. Write compelling vehicle descriptions that highlight value and create desire.`

  if (brandContext) {
    systemPrompt += `

Writing for dealership "${brandContext.name}".
${brandContext.voice.tone?.length ? `Tone: ${brandContext.voice.tone.join(', ')}` : ''}
${brandContext.voice.personality?.length ? `Personality: ${brandContext.voice.personality.join(', ')}` : ''}`
  }

  const lengthGuide = {
    short: '50-100 words, focused on key selling points',
    medium: '150-200 words, balanced overview with highlights',
    long: '250-350 words, comprehensive description with all details',
  }

  const userPrompt = `Write a ${length} vehicle listing description for:

${vehicleData.year} ${vehicleData.make} ${vehicleData.model}${vehicleData.trim ? ` ${vehicleData.trim}` : ''}
${vehicleData.color ? `Color: ${vehicleData.color}` : ''}
${vehicleData.mileage ? `Mileage: ${vehicleData.mileage.toLocaleString()} miles` : ''}
${vehicleData.price ? `Price: $${vehicleData.price.toLocaleString()}` : ''}
${vehicleData.features?.length ? `Features: ${vehicleData.features.join(', ')}` : ''}

Requirements:
- ${lengthGuide[length]}
- Highlight key selling points
- Create emotional appeal
- Include a call to action
- Professional but engaging tone`

  try {
    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 800,
      temperature: 0.7,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude')
    }

    return content.text.trim()
  } catch (error) {
    logger.error({ error }, 'Failed to generate vehicle description with Claude')
    throw error
  }
}
