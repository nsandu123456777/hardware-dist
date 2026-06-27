/**
 * Rules-Based Classifier
 * Fallback classifier using keyword matching when AI is unavailable
 */

import type { InquiryIntent, ClassificationResult, Urgency, Sentiment } from '../inquiry.schema.js'
import {
  INTENT_TAXONOMY,
  calculateKeywordScore,
  detectSentimentRuleBased,
  detectUrgencyRuleBased,
  getIntentDefinition,
} from './intent-types.js'

export interface RulesClassifierInput {
  subject?: string
  message: string
  source: string
  vehicleInfo?: {
    make?: string
    model?: string
    year?: number
    stockNumber?: string
  }
}

/**
 * Rules-based classifier for when AI is unavailable
 * Uses keyword matching and heuristics
 */
export class RulesClassifier {
  /**
   * Classify inquiry using rule-based approach
   */
  classify(input: RulesClassifierInput): ClassificationResult {
    const fullText = `${input.subject || ''} ${input.message}`.toLowerCase()

    // Calculate intent scores
    const intentScores = this.calculateIntentScores(fullText)

    // Get best matching intent
    const bestIntent = this.getBestIntent(intentScores)

    // Get intent definition for defaults
    const intentDef = getIntentDefinition(bestIntent)

    // Detect sentiment and urgency
    const sentiment = detectSentimentRuleBased(fullText)
    const urgency = this.adjustUrgency(detectUrgencyRuleBased(fullText), sentiment, bestIntent)

    // Extract keywords found
    const keywords = this.extractMatchedKeywords(fullText)

    // Confidence based on best score
    const confidence = Math.min(intentScores.get(bestIntent) || 0.3, 0.85)

    return {
      intent: bestIntent,
      sentiment,
      urgency,
      confidence,
      keywords,
      vehicleInterest: input.vehicleInfo,
      suggestedResponseType: intentDef?.typicalResponseType || 'acknowledgment',
    }
  }

  /**
   * Calculate scores for each intent based on keyword matching
   */
  private calculateIntentScores(text: string): Map<InquiryIntent, number> {
    const scores = new Map<InquiryIntent, number>()

    for (const def of INTENT_TAXONOMY) {
      if (def.keywords.length === 0) {
        // General inquiry is fallback
        scores.set(def.intent, 0.1)
        continue
      }

      const score = calculateKeywordScore(text, def.keywords)
      scores.set(def.intent, score)
    }

    return scores
  }

  /**
   * Get best matching intent from scores
   */
  private getBestIntent(scores: Map<InquiryIntent, number>): InquiryIntent {
    let bestIntent: InquiryIntent = 'general_inquiry'
    let bestScore = 0

    for (const [intent, score] of scores) {
      if (score > bestScore) {
        bestScore = score
        bestIntent = intent
      }
    }

    // If no good match, use general_inquiry
    if (bestScore < 0.1) {
      return 'general_inquiry'
    }

    return bestIntent
  }

  /**
   * Adjust urgency based on sentiment and intent
   */
  private adjustUrgency(baseUrgency: Urgency, sentiment: Sentiment, intent: InquiryIntent): Urgency {
    const intentDef = getIntentDefinition(intent)

    // Complaints are always high priority
    if (intent === 'complaint') {
      return 'critical'
    }

    // Negative sentiment increases urgency
    if (sentiment === 'negative') {
      if (baseUrgency === 'low') return 'medium'
      if (baseUrgency === 'medium') return 'high'
    }

    // Use intent default if base urgency is low
    if (baseUrgency === 'low' && intentDef?.defaultUrgency) {
      return intentDef.defaultUrgency
    }

    return baseUrgency
  }

  /**
   * Extract keywords that matched from all taxonomies
   */
  private extractMatchedKeywords(text: string): string[] {
    const keywords: string[] = []

    for (const def of INTENT_TAXONOMY) {
      for (const keyword of def.keywords) {
        if (text.includes(keyword.toLowerCase()) && !keywords.includes(keyword)) {
          keywords.push(keyword)
        }
      }
    }

    return keywords.slice(0, 10) // Limit to 10 keywords
  }
}

// Export singleton
export const rulesClassifier = new RulesClassifier()
