/**
 * AI-Powered Inquiry Classifier
 * Uses Claude to classify inquiry intent, sentiment, and urgency
 */

import { aiClient } from '../../integrations/ai/ai-client.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'
import type { ClassificationResult, InquiryIntent, Sentiment, Urgency } from '../inquiry.schema.js'
import { rulesClassifier, type RulesClassifierInput } from './rules-classifier.js'
import { getIntentDefinition, INTENT_TAXONOMY } from './intent-types.js'

export interface AIClassifierInput {
  subject?: string
  message: string
  source: string
  channel: string
  contactName?: string
  vehicleInfo?: {
    make?: string
    model?: string
    year?: number
    stockNumber?: string
    price?: number
  }
  previousInteractions?: number
}

interface AIClassificationResponse {
  intent: string
  sentiment: string
  urgency: string
  confidence: number
  keywords: string[]
  vehicleInterest?: {
    make?: string
    model?: string
    year?: number
    stockNumber?: string
  }
  reasoning: string
}

/**
 * AI-powered classifier using Claude
 * Falls back to rules-based classification if AI fails
 */
export class AIClassifier {
  private readonly systemPrompt: string

  constructor() {
    // Build system prompt with intent definitions
    const intentList = INTENT_TAXONOMY.map((def) => `- ${def.intent}: ${def.description}`).join('\n')

    this.systemPrompt = `You are an expert automotive dealership inquiry classifier. Your job is to analyze customer inquiries and classify them accurately.

## Intent Categories
${intentList}

## Sentiment Categories
- positive: Customer is happy, excited, appreciative
- neutral: Factual inquiry without strong emotion
- negative: Customer is upset, frustrated, complaining

## Urgency Levels
- critical: Requires immediate attention (complaints, safety issues, legal threats)
- high: Time-sensitive (ready to buy, test drive today, availability check)
- medium: Standard inquiry needing timely response
- low: General curiosity, no time pressure

## Your Task
Analyze the inquiry and return a JSON object with:
- intent: One of the intent categories
- sentiment: One of the sentiment categories
- urgency: One of the urgency levels
- confidence: Your confidence in the classification (0.0 to 1.0)
- keywords: Key phrases that influenced your classification (array of strings)
- vehicleInterest: If the customer mentions a specific vehicle (make, model, year, stockNumber)
- reasoning: Brief explanation of your classification

Only respond with valid JSON. Do not include any other text.`
  }

  /**
   * Classify inquiry using AI
   */
  async classify(input: AIClassifierInput, ctx: TenantContext): Promise<ClassificationResult> {
    try {
      // Check if AI is available
      if (!aiClient.isAvailable()) {
        logger.warn({ tenantId: ctx.tenantId }, 'AI unavailable, using rules-based classifier')
        return this.fallbackToRules(input)
      }

      // Build the prompt
      const prompt = this.buildPrompt(input)

      // Call AI
      const response = await aiClient.complete(
        {
          prompt,
          systemPrompt: this.systemPrompt,
          maxTokens: 1024,
          temperature: 0.3, // Lower temperature for more consistent classification
        },
        ctx,
        'ai-classifier',
        'classify_inquiry'
      )

      // Parse response
      const classification = this.parseResponse(response.content)

      // Validate and normalize
      return this.normalizeClassification(classification, input)
    } catch (error) {
      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
        },
        'AI classification failed, falling back to rules'
      )

      return this.fallbackToRules(input)
    }
  }

  /**
   * Build the classification prompt
   */
  private buildPrompt(input: AIClassifierInput): string {
    let prompt = `## Inquiry to Classify\n\n`

    if (input.subject) {
      prompt += `**Subject:** ${input.subject}\n\n`
    }

    prompt += `**Message:**\n${input.message}\n\n`

    prompt += `**Metadata:**\n`
    prompt += `- Source: ${input.source}\n`
    prompt += `- Channel: ${input.channel}\n`

    if (input.contactName) {
      prompt += `- Customer Name: ${input.contactName}\n`
    }

    if (input.previousInteractions !== undefined) {
      prompt += `- Previous Interactions: ${input.previousInteractions}\n`
    }

    if (input.vehicleInfo) {
      prompt += `\n**Vehicle Context:**\n`
      if (input.vehicleInfo.make) prompt += `- Make: ${input.vehicleInfo.make}\n`
      if (input.vehicleInfo.model) prompt += `- Model: ${input.vehicleInfo.model}\n`
      if (input.vehicleInfo.year) prompt += `- Year: ${input.vehicleInfo.year}\n`
      if (input.vehicleInfo.stockNumber) prompt += `- Stock #: ${input.vehicleInfo.stockNumber}\n`
      if (input.vehicleInfo.price) prompt += `- Price: R${input.vehicleInfo.price.toLocaleString()}\n`
    }

    prompt += `\nClassify this inquiry and respond with JSON only.`

    return prompt
  }

  /**
   * Parse AI response JSON
   */
  private parseResponse(content: string): AIClassificationResponse {
    // Try to extract JSON from response
    let jsonStr = content.trim()

    // Handle markdown code blocks
    if (jsonStr.startsWith('```')) {
      const match = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
      if (match) {
        jsonStr = match[1]
      }
    }

    try {
      return JSON.parse(jsonStr)
    } catch {
      logger.warn({ content }, 'Failed to parse AI response as JSON')
      throw new Error('Invalid AI response format')
    }
  }

  /**
   * Normalize and validate classification result
   */
  private normalizeClassification(raw: AIClassificationResponse, input: AIClassifierInput): ClassificationResult {
    // Validate intent
    const validIntents: InquiryIntent[] = INTENT_TAXONOMY.map((def) => def.intent)
    const intent = validIntents.includes(raw.intent as InquiryIntent)
      ? (raw.intent as InquiryIntent)
      : 'general_inquiry'

    // Validate sentiment
    const validSentiments: Sentiment[] = ['positive', 'neutral', 'negative']
    const sentiment = validSentiments.includes(raw.sentiment as Sentiment) ? (raw.sentiment as Sentiment) : 'neutral'

    // Validate urgency
    const validUrgencies: Urgency[] = ['low', 'medium', 'high', 'critical']
    const urgency = validUrgencies.includes(raw.urgency as Urgency) ? (raw.urgency as Urgency) : 'medium'

    // Validate confidence
    const confidence = Math.max(0, Math.min(1, raw.confidence || 0.7))

    // Get suggested response type from intent definition
    const intentDef = getIntentDefinition(intent)

    return {
      intent,
      sentiment,
      urgency,
      confidence,
      keywords: Array.isArray(raw.keywords) ? raw.keywords.slice(0, 10) : [],
      vehicleInterest: raw.vehicleInterest || input.vehicleInfo,
      suggestedResponseType: intentDef?.typicalResponseType || 'acknowledgment',
    }
  }

  /**
   * Fallback to rules-based classification
   */
  private fallbackToRules(input: AIClassifierInput): ClassificationResult {
    const rulesInput: RulesClassifierInput = {
      subject: input.subject,
      message: input.message,
      source: input.source,
      vehicleInfo: input.vehicleInfo,
    }

    return rulesClassifier.classify(rulesInput)
  }
}

// Export singleton
export const aiClassifier = new AIClassifier()
