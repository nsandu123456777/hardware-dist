/* eslint-disable @typescript-eslint/no-empty-object-type -- Semantic Partial<T> aliases for Update operations */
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
  createdAt: string
  updatedAt: string
  createdBy: string
  branch?: {
    id: string
    name: string
  } | null
  _count?: {
    brandAssets: number
    emailTemplates: number
    campaigns: number
    aiGenerations: number
  }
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
  createdAt: string
  updatedAt: string
  createdBy: string
  brand?: {
    id: string
    name: string
  }
}

// =====================================================
// CREATE/UPDATE INPUT TYPES
// =====================================================

export interface CreateBrandIdentityInput {
  name: string
  isDefault?: boolean
  logos?: BrandLogos
  colors?: BrandColors
  typography?: BrandTypography
  voice?: BrandVoice
  emailSignature?: string | null
  socialHandles?: SocialHandles | null
  legalDisclaimer?: string | null
  privacyNotice?: string | null
  branchId?: string | null
}

export interface UpdateBrandIdentityInput extends Partial<CreateBrandIdentityInput> {}

export interface CreateBrandAssetInput {
  brandId: string
  name: string
  type: BrandAssetType
  category: string
  fileUrl: string
  thumbnailUrl?: string | null
  fileSize?: number | null
  mimeType?: string | null
  metadata?: Record<string, unknown> | null
  tags?: string[]
}

export interface UpdateBrandAssetInput extends Partial<Omit<CreateBrandAssetInput, 'brandId'>> {}

// =====================================================
// LIST QUERY TYPES
// =====================================================

export interface BrandIdentityListParams {
  page?: number
  limit?: number
  search?: string
  branchId?: string
  isDefault?: boolean
}

export interface BrandAssetListParams {
  page?: number
  limit?: number
  search?: string
  brandId?: string
  type?: BrandAssetType
  category?: string
  tags?: string[]
}

// =====================================================
// SAVE AI IMAGE TO BRAND HUB
// =====================================================

export interface SaveAIImageToBrandHubInput {
  brandId: string
  name: string
  tags: string[]
  imageData: string // Base64 data URI
  metadata?: {
    width?: number
    height?: number
    generationId?: string
    source?: string
  }
}
