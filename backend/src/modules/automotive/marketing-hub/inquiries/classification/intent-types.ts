/**
 * Intent Classification Taxonomy
 * Defines the classification system for inquiry intents
 */

import type { InquiryIntent, Urgency, Sentiment } from '../inquiry.schema.js'

/**
 * Intent definitions with characteristics
 */
export interface IntentDefinition {
  intent: InquiryIntent
  description: string
  keywords: string[]
  defaultUrgency: Urgency
  responseRequired: boolean
  typicalResponseType: 'acknowledgment' | 'detailed' | 'escalation'
  dealPotential: 'none' | 'low' | 'medium' | 'high'
}

/**
 * Complete intent taxonomy
 */
export const INTENT_TAXONOMY: IntentDefinition[] = [
  {
    intent: 'purchase_inquiry',
    description: 'Customer interested in purchasing a vehicle',
    keywords: [
      'buy',
      'purchase',
      'interested',
      'looking for',
      'want to',
      'price',
      'available',
      'stock',
      'new car',
      'used car',
      'financing',
      'payment',
      'monthly',
      'deposit',
    ],
    defaultUrgency: 'high',
    responseRequired: true,
    typicalResponseType: 'detailed',
    dealPotential: 'high',
  },
  {
    intent: 'trade_in_inquiry',
    description: 'Customer wants to trade in their vehicle',
    keywords: [
      'trade',
      'trade-in',
      'trade in',
      'my car',
      'current vehicle',
      'sell my',
      'value',
      'worth',
      'swap',
      'exchange',
    ],
    defaultUrgency: 'high',
    responseRequired: true,
    typicalResponseType: 'detailed',
    dealPotential: 'high',
  },
  {
    intent: 'finance_inquiry',
    description: 'Questions about financing options',
    keywords: [
      'finance',
      'financing',
      'loan',
      'credit',
      'affordability',
      'monthly payment',
      'deposit',
      'interest rate',
      'terms',
      'balloon',
      'residual',
      'approved',
      'qualify',
    ],
    defaultUrgency: 'medium',
    responseRequired: true,
    typicalResponseType: 'detailed',
    dealPotential: 'medium',
  },
  {
    intent: 'test_drive_request',
    description: 'Customer wants to schedule a test drive',
    keywords: [
      'test drive',
      'test-drive',
      'drive',
      'try',
      'experience',
      'appointment',
      'book',
      'schedule',
      'visit',
      'come in',
    ],
    defaultUrgency: 'high',
    responseRequired: true,
    typicalResponseType: 'detailed',
    dealPotential: 'high',
  },
  {
    intent: 'price_inquiry',
    description: 'Asking about vehicle pricing',
    keywords: [
      'price',
      'cost',
      'how much',
      'what is the',
      'best price',
      'discount',
      'special',
      'deal',
      'offer',
      'negotiate',
    ],
    defaultUrgency: 'medium',
    responseRequired: true,
    typicalResponseType: 'detailed',
    dealPotential: 'medium',
  },
  {
    intent: 'availability_inquiry',
    description: 'Checking if a vehicle is available',
    keywords: ['available', 'in stock', 'still have', 'do you have', 'sold', 'reserved', 'hold', 'when', 'delivery'],
    defaultUrgency: 'high',
    responseRequired: true,
    typicalResponseType: 'detailed',
    dealPotential: 'high',
  },
  {
    intent: 'service_inquiry',
    description: 'Service-related questions or bookings',
    keywords: [
      'service',
      'repair',
      'maintenance',
      'workshop',
      'booking',
      'oil change',
      'brake',
      'tyres',
      'warranty',
      'recall',
    ],
    defaultUrgency: 'medium',
    responseRequired: true,
    typicalResponseType: 'detailed',
    dealPotential: 'low',
  },
  {
    intent: 'parts_inquiry',
    description: 'Parts-related questions or orders',
    keywords: ['parts', 'part', 'spare', 'accessories', 'accessory', 'component', 'replace', 'order', 'fit'],
    defaultUrgency: 'low',
    responseRequired: true,
    typicalResponseType: 'acknowledgment',
    dealPotential: 'low',
  },
  {
    intent: 'complaint',
    description: 'Customer complaint or issue',
    keywords: [
      'complaint',
      'unhappy',
      'disappointed',
      'problem',
      'issue',
      'terrible',
      'worst',
      'never',
      'fraud',
      'scam',
      'lawyer',
      'refund',
      'cancel',
      'manager',
      'ombudsman',
    ],
    defaultUrgency: 'critical',
    responseRequired: true,
    typicalResponseType: 'escalation',
    dealPotential: 'none',
  },
  {
    intent: 'general_inquiry',
    description: 'General questions not fitting other categories',
    keywords: [],
    defaultUrgency: 'low',
    responseRequired: true,
    typicalResponseType: 'acknowledgment',
    dealPotential: 'low',
  },
]

/**
 * Get intent definition by intent type
 */
export function getIntentDefinition(intent: InquiryIntent): IntentDefinition | undefined {
  return INTENT_TAXONOMY.find((def) => def.intent === intent)
}

/**
 * Sentiment indicators for rule-based classification
 */
export const SENTIMENT_INDICATORS: Record<Sentiment, string[]> = {
  positive: [
    'love',
    'great',
    'excellent',
    'amazing',
    'wonderful',
    'fantastic',
    'happy',
    'pleased',
    'satisfied',
    'thank you',
    'thanks',
    'appreciate',
    'excited',
    'looking forward',
    'recommend',
    'best',
  ],
  negative: [
    'hate',
    'terrible',
    'awful',
    'worst',
    'horrible',
    'disappointed',
    'unhappy',
    'angry',
    'frustrated',
    'annoyed',
    'problem',
    'issue',
    'complaint',
    'scam',
    'fraud',
    'never',
    'refund',
  ],
  neutral: [],
}

/**
 * Urgency indicators for rule-based classification
 */
export const URGENCY_INDICATORS: Record<Urgency, string[]> = {
  critical: [
    'urgent',
    'emergency',
    'asap',
    'immediately',
    'right now',
    'lawyer',
    'legal',
    'ombudsman',
    'fraud',
    'police',
    'dangerous',
    'safety',
    'accident',
  ],
  high: [
    'today',
    'tomorrow',
    'this week',
    'soon',
    'quickly',
    'ready to buy',
    'decision',
    'serious',
    'cash buyer',
    'pre-approved',
    'approved',
  ],
  medium: ['interested', 'considering', 'looking', 'exploring', 'comparing', 'research', 'information', 'details'],
  low: ['curious', 'just asking', 'wondering', 'future', 'later', 'sometime', 'eventually', 'maybe'],
}

/**
 * Calculate keyword match score
 */
export function calculateKeywordScore(text: string, keywords: string[]): number {
  const lowerText = text.toLowerCase()
  let matches = 0

  for (const keyword of keywords) {
    if (lowerText.includes(keyword.toLowerCase())) {
      matches++
    }
  }

  return keywords.length > 0 ? matches / keywords.length : 0
}

/**
 * Detect sentiment from text using rule-based approach
 */
export function detectSentimentRuleBased(text: string): Sentiment {
  const positiveScore = calculateKeywordScore(text, SENTIMENT_INDICATORS.positive)
  const negativeScore = calculateKeywordScore(text, SENTIMENT_INDICATORS.negative)

  if (negativeScore > positiveScore && negativeScore > 0.1) {
    return 'negative'
  }
  if (positiveScore > negativeScore && positiveScore > 0.1) {
    return 'positive'
  }
  return 'neutral'
}

/**
 * Detect urgency from text using rule-based approach
 */
export function detectUrgencyRuleBased(text: string): Urgency {
  const scores: Record<Urgency, number> = {
    critical: calculateKeywordScore(text, URGENCY_INDICATORS.critical),
    high: calculateKeywordScore(text, URGENCY_INDICATORS.high),
    medium: calculateKeywordScore(text, URGENCY_INDICATORS.medium),
    low: calculateKeywordScore(text, URGENCY_INDICATORS.low),
  }

  // Return highest scoring urgency
  const entries = Object.entries(scores) as [Urgency, number][]
  entries.sort((a, b) => b[1] - a[1])

  if (entries[0][1] > 0) {
    return entries[0][0]
  }

  return 'medium' // Default
}
