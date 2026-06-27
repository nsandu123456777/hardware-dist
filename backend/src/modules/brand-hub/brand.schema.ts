/**
 * Brand Hub Zod Schemas
 * Validation schemas for brand identity and assets
 */

import { z } from 'zod'

// =====================================================
// BRAND IDENTITY SCHEMAS
// =====================================================

export const brandLogosSchema = z
  .object({
    primary: z.string().url().optional(),
    secondary: z.string().url().optional(),
    icon: z.string().url().optional(),
    dark: z.string().url().optional(),
    light: z.string().url().optional(),
  })
  .default({})

export const brandColorsSchema = z
  .object({
    primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    secondary: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    accent: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    background: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    text: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    success: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    warning: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    error: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    muted: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
  })
  .default({ primary: '#000000' })

export const brandTypographySchema = z
  .object({
    headingFont: z.string().optional(),
    bodyFont: z.string().optional(),
    headingWeight: z.string().optional(),
    bodyWeight: z.string().optional(),
  })
  .default({})

export const brandVoiceSchema = z
  .object({
    tone: z.array(z.string()).optional(),
    personality: z.array(z.string()).optional(),
    doUse: z.array(z.string()).optional(),
    dontUse: z.array(z.string()).optional(),
    taglines: z.array(z.string()).optional(),
  })
  .default({})

export const socialHandlesSchema = z
  .object({
    facebook: z.string().optional(),
    instagram: z.string().optional(),
    twitter: z.string().optional(),
    linkedin: z.string().optional(),
    youtube: z.string().optional(),
    tiktok: z.string().optional(),
  })
  .nullable()
  .optional()

export const createBrandIdentitySchema = z.object({
  name: z.string().min(1).max(100),
  isDefault: z.boolean().default(false),
  logos: brandLogosSchema.optional(),
  colors: brandColorsSchema.optional(),
  typography: brandTypographySchema.optional(),
  voice: brandVoiceSchema.optional(),
  emailSignature: z.string().max(5000).nullable().optional(),
  socialHandles: socialHandlesSchema,
  legalDisclaimer: z.string().max(5000).nullable().optional(),
  privacyNotice: z.string().max(5000).nullable().optional(),
  branchId: z.string().uuid().nullable().optional(),
})

export const updateBrandIdentitySchema = createBrandIdentitySchema.partial()

export type CreateBrandIdentityInput = z.infer<typeof createBrandIdentitySchema>
export type UpdateBrandIdentityInput = z.infer<typeof updateBrandIdentitySchema>

// =====================================================
// BRAND ASSET SCHEMAS
// =====================================================

export const assetTypeSchema = z.enum(['logo', 'image', 'document', 'template', 'icon', 'video'])

export const createBrandAssetSchema = z.object({
  brandId: z.string().uuid(),
  name: z.string().min(1).max(200),
  type: assetTypeSchema,
  category: z.string().min(1).max(100),
  fileUrl: z.string().url(),
  thumbnailUrl: z.string().url().nullable().optional(),
  fileSize: z.number().int().positive().nullable().optional(),
  mimeType: z.string().max(100).nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
  tags: z.array(z.string().max(50)).default([]),
})

export const updateBrandAssetSchema = createBrandAssetSchema.partial().omit({ brandId: true })

export type CreateBrandAssetInput = z.infer<typeof createBrandAssetSchema>
export type UpdateBrandAssetInput = z.infer<typeof updateBrandAssetSchema>

// =====================================================
// AI GENERATION SCHEMAS
// =====================================================

export const aiGenerationTypeSchema = z.enum(['image', 'copy', 'template', 'email', 'social'])
export const aiProviderSchema = z.enum(['gemini', 'claude', 'openai', 'replicate'])

export const imageGenerationParamsSchema = z.object({
  width: z.number().int().min(256).max(2048).optional(),
  height: z.number().int().min(256).max(2048).optional(),
  aspectRatio: z.enum(['1:1', '16:9', '9:16', '4:3', '3:4']).optional(),
  style: z.string().optional(),
  numberOfImages: z.number().int().min(1).max(4).default(1),
  negativePrompt: z.string().max(1000).optional(),
  seed: z.number().int().optional(),
})

export const copyGenerationParamsSchema = z.object({
  maxTokens: z.number().int().min(50).max(4000).default(500),
  temperature: z.number().min(0).max(1).default(0.7),
  format: z.enum(['plain', 'html', 'markdown']).default('plain'),
  length: z.enum(['short', 'medium', 'long']).default('medium'),
  variations: z.number().int().min(1).max(5).default(1),
})

export const createImageGenerationSchema = z.object({
  prompt: z.string().min(10).max(2000),
  parameters: imageGenerationParamsSchema.default({}),
  brandId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
})

export const createCopyGenerationSchema = z.object({
  prompt: z.string().min(10).max(5000),
  parameters: copyGenerationParamsSchema.default({}),
  brandId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
})

export type CreateImageGenerationInput = z.infer<typeof createImageGenerationSchema>
export type CreateCopyGenerationInput = z.infer<typeof createCopyGenerationSchema>

// =====================================================
// VEHICLE SPOTLIGHT SCHEMAS
// =====================================================

export const spotlightOutputTypeSchema = z.enum([
  'hero_image',
  'feature_callout',
  'social_post',
  'email_banner',
  'listing_description',
])

export const createVehicleSpotlightSchema = z.object({
  vehicleId: z.string().uuid(),
  brandId: z.string().uuid(),
  requestedOutputs: z.array(spotlightOutputTypeSchema).min(1),
  backgroundStyle: z.string().max(100).optional(),
  toneStyle: z.string().max(100).optional(),
})

export type CreateVehicleSpotlightInput = z.infer<typeof createVehicleSpotlightSchema>

// =====================================================
// LOGO ANALYSIS SCHEMAS
// =====================================================

export const analyzeLogoSchema = z.object({
  brandId: z.string().uuid(),
  logoUrl: z.string().url(),
})

export type AnalyzeLogoInput = z.infer<typeof analyzeLogoSchema>

// =====================================================
// SAVE AI-GENERATED IMAGE TO BRAND HUB
// =====================================================

export const saveAIImageToBrandHubSchema = z.object({
  brandId: z.string().uuid(),
  name: z.string().min(1).max(200),
  tags: z.array(z.string().max(50)).default([]),
  imageData: z.string().min(1), // Base64 data URI (data:image/png;base64,...)
  metadata: z
    .object({
      width: z.number().int().positive().optional(),
      height: z.number().int().positive().optional(),
      generationId: z.string().optional(),
      source: z.string().default('ai-assistant'),
    })
    .optional(),
})

export type SaveAIImageToBrandHubInput = z.infer<typeof saveAIImageToBrandHubSchema>
