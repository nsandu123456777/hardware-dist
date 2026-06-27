/**
 * AI Services Types
 * Types for AI generation requests and responses
 */

// =====================================================
// PROVIDER TYPES
// =====================================================

export type AIProvider = 'gemini' | 'claude' | 'openai'

export type AIGenerationType = 'image' | 'copy' | 'template' | 'email' | 'social'

export type AIGenerationStatus = 'pending' | 'processing' | 'completed' | 'failed'

// =====================================================
// IMAGE GENERATION
// =====================================================

export type LogoPlacement = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center' | 'none'

export interface LogoCompositingOptions {
  logoUrl: string
  placement: LogoPlacement
  sizePct?: number // Logo size as percentage of image width (default: 15)
  padding?: number // Padding from edge in pixels (default: 20)
  opacity?: number // Logo opacity 0-1 (default: 1)
}

export interface ImageGenerationRequest {
  prompt: string
  negativePrompt?: string
  width?: number
  height?: number
  aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4'
  numberOfImages?: number
  style?: string
  seed?: number
  brandId?: string
  logoCompositing?: LogoCompositingOptions
}

export interface ImageGenerationResult {
  images: Array<{
    url: string
    width: number
    height: number
    seed?: number
  }>
  promptUsed: string
  model: string
  provider: AIProvider
  cost: number
  brandScore?: number
}

// =====================================================
// COPY GENERATION
// =====================================================

export interface CopyGenerationRequest {
  prompt: string
  context?: string
  format?: 'plain' | 'html' | 'markdown'
  length?: 'short' | 'medium' | 'long'
  tone?: string[]
  variations?: number
  maxTokens?: number
  temperature?: number
  brandId?: string
}

export interface CopyGenerationResult {
  variations: Array<{
    content: string
    format: string
  }>
  promptUsed: string
  model: string
  provider: AIProvider
  tokensUsed: number
  cost: number
  brandScore?: number
}

// =====================================================
// BRAND COMPLIANCE
// =====================================================

export interface BrandComplianceCheck {
  score: number // 0-100
  passed: boolean
  issues: Array<{
    type: 'color' | 'tone' | 'terminology' | 'style'
    description: string
    severity: 'low' | 'medium' | 'high'
    suggestion?: string
  }>
  suggestions: string[]
}

export interface BrandContext {
  id: string
  name: string
  colors: {
    primary: string
    secondary?: string
    accent?: string
  }
  voice: {
    tone?: string[]
    personality?: string[]
    doUse?: string[]
    dontUse?: string[]
  }
  taglines?: string[]
  primaryLogo?: string // URL to the primary logo for compositing
}

// =====================================================
// VEHICLE SPOTLIGHT
// =====================================================

export type SpotlightOutputType =
  | 'hero_image'
  | 'feature_callout'
  | 'social_post'
  | 'email_banner'
  | 'listing_description'

export interface VehicleSpotlightRequest {
  vehicleId: string
  brandId: string
  requestedOutputs: SpotlightOutputType[]
  backgroundStyle?: string
  toneStyle?: string
  vehicleData: {
    make: string
    model: string
    year: number
    trim?: string
    color?: string
    price?: number
    mileage?: number
    features?: string[]
    images?: string[]
  }
}

export interface VehicleSpotlightResult {
  assets: Array<{
    type: SpotlightOutputType
    content?: string
    imageUrl?: string
    generationId: string
    brandScore?: number
  }>
  totalCost: number
  brandScore: number
}

// =====================================================
// USAGE TRACKING
// =====================================================

export interface AIUsagePeriod {
  tenantId: string
  periodStart: Date
  periodEnd: Date
  imageGenerations: number
  copyGenerations: number
  agentMessages: number
  imageCost: number
  copyCost: number
  agentCost: number
  totalCost: number
}

// =====================================================
// AGENT CONVERSATION
// =====================================================

export interface AgentMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  toolCalls?: Array<{
    name: string
    arguments: Record<string, unknown>
    result?: unknown
  }>
}

export interface AgentConversationContext {
  type: 'campaign' | 'vehicle' | 'brand' | 'general'
  contextId?: string
  brandId?: string
}
