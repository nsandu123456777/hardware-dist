/**
 * Brand Hub Types
 * Types for brand identity, assets, and AI generation
 */

// =====================================================
// BRAND IDENTITY TYPES
// =====================================================

export interface BrandLogos {
  primary?: string
  secondary?: string
  icon?: string
  dark?: string
  light?: string
}

export interface BrandColors {
  primary: string
  secondary?: string
  accent?: string
  background?: string
  text?: string
  success?: string
  warning?: string
  error?: string
  muted?: string
}

export interface BrandTypography {
  headingFont?: string
  bodyFont?: string
  headingWeight?: string
  bodyWeight?: string
}

export interface BrandVoice {
  tone?: string[]
  personality?: string[]
  doUse?: string[]
  dontUse?: string[]
  taglines?: string[]
}

export interface LogoAnalysis {
  dominantColors?: string[]
  suggestedColors?: BrandColors
  detectedText?: string
  style?: string
  analyzedAt?: string
}

export interface SocialHandles {
  facebook?: string
  instagram?: string
  twitter?: string
  linkedin?: string
  youtube?: string
  tiktok?: string
}

export interface BrandIdentity {
  id: string
  tenantId: string
  name: string
  isDefault: boolean
  logos: BrandLogos
  colors: BrandColors
  typography: BrandTypography
  voice: BrandVoice
  emailSignature?: string | null
  socialHandles?: SocialHandles | null
  legalDisclaimer?: string | null
  privacyNotice?: string | null
  branchId?: string | null
  logoAnalysis?: LogoAnalysis | null
  createdAt: Date
  updatedAt: Date
  createdBy: string
}

// =====================================================
// BRAND ASSET TYPES
// =====================================================

export type BrandAssetType = 'logo' | 'image' | 'document' | 'template' | 'icon' | 'video'

export interface AssetDominantColors {
  colors: string[]
  palette?: string[]
}

export interface AssetAnalysis {
  width?: number
  height?: number
  format?: string
  hasTransparency?: boolean
  quality?: string
  suggestedUse?: string[]
}

export interface BrandAsset {
  id: string
  tenantId: string
  brandId: string
  name: string
  type: BrandAssetType
  category: string
  fileUrl: string
  thumbnailUrl?: string | null
  fileSize?: number | null
  mimeType?: string | null
  metadata?: Record<string, unknown> | null
  tags: string[]
  dominantColors?: AssetDominantColors | null
  analysis?: AssetAnalysis | null
  createdAt: Date
  updatedAt: Date
  createdBy: string
}

// =====================================================
// AI GENERATION TYPES
// =====================================================

export type AIGenerationType = 'image' | 'copy' | 'template' | 'email' | 'social'

export type AIProvider = 'gemini' | 'claude' | 'openai' | 'replicate'

export type AIGenerationStatus = 'pending' | 'processing' | 'completed' | 'failed'

export interface ImageGenerationParameters {
  width?: number
  height?: number
  aspectRatio?: string
  style?: string
  numberOfImages?: number
  negativePrompt?: string
  seed?: number
}

export interface CopyGenerationParameters {
  maxTokens?: number
  temperature?: number
  format?: 'plain' | 'html' | 'markdown'
  length?: 'short' | 'medium' | 'long'
  variations?: number
}

export interface AIGenerationResult {
  outputs: Array<{
    id: string
    type: string
    url?: string
    content?: string
    metadata?: Record<string, unknown>
  }>
  brandScore?: number
  processingTime?: number
}

export interface AIGeneration {
  id: string
  tenantId: string
  type: AIGenerationType
  provider: AIProvider
  model: string
  prompt: string
  parameters: ImageGenerationParameters | CopyGenerationParameters
  status: AIGenerationStatus
  result?: AIGenerationResult | null
  error?: string | null
  cost: number
  tokens?: number | null
  brandId?: string | null
  brandScore?: number | null
  campaignId?: string | null
  vehicleId?: string | null
  createdAt: Date
  updatedAt: Date
  createdBy: string
}

// =====================================================
// VEHICLE SPOTLIGHT TYPES
// =====================================================

export type SpotlightStatus = 'pending' | 'processing' | 'completed' | 'failed'

export type SpotlightOutputType =
  | 'hero_image'
  | 'feature_callout'
  | 'social_post'
  | 'email_banner'
  | 'listing_description'

export interface SpotlightGeneratedAsset {
  type: SpotlightOutputType
  fileUrl?: string
  content?: string
  generationId: string
  brandScore?: number
}

export interface VehicleSpotlight {
  id: string
  tenantId: string
  vehicleId: string
  brandId: string
  status: SpotlightStatus
  requestedOutputs: SpotlightOutputType[]
  backgroundStyle?: string | null
  toneStyle?: string | null
  generatedAssets: SpotlightGeneratedAsset[]
  totalCost: number
  brandScore?: number | null
  downloadUrl?: string | null
  expiresAt?: Date | null
  createdAt: Date
  updatedAt: Date
  createdBy: string
}

// =====================================================
// LIST QUERY TYPES
// =====================================================

export interface BrandIdentityListQuery {
  page?: number
  limit?: number
  search?: string
  branchId?: string
  isDefault?: boolean
}

export interface BrandAssetListQuery {
  page?: number
  limit?: number
  search?: string
  brandId?: string
  type?: BrandAssetType
  category?: string
  tags?: string[]
}

export interface AIGenerationListQuery {
  page?: number
  limit?: number
  type?: AIGenerationType
  status?: AIGenerationStatus
  brandId?: string
  campaignId?: string
  vehicleId?: string
}
