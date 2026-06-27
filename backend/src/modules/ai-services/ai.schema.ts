/**
 * AI Services Validation Schemas
 * Zod schemas for AI generation requests
 */

import { z } from 'zod'

// =====================================================
// IMAGE GENERATION
// =====================================================

export const generateImagesSchema = z.object({
  prompt: z.string().min(1).max(2000),
  negativePrompt: z.string().max(1000).optional(),
  width: z.number().int().min(256).max(2048).optional(),
  height: z.number().int().min(256).max(2048).optional(),
  aspectRatio: z.enum(['1:1', '16:9', '9:16', '4:3', '3:4']).optional(),
  numberOfImages: z.number().int().min(1).max(4).optional(),
  style: z.string().max(100).optional(),
  seed: z.number().int().optional(),
  brandId: z.string().uuid().optional(),
})

export type GenerateImagesInput = z.infer<typeof generateImagesSchema>

// =====================================================
// COPY GENERATION
// =====================================================

export const generateCopySchema = z.object({
  prompt: z.string().min(1).max(5000),
  context: z.string().max(2000).optional(),
  format: z.enum(['plain', 'html', 'markdown']).optional(),
  length: z.enum(['short', 'medium', 'long']).optional(),
  tone: z.array(z.string()).optional(),
  variations: z.number().int().min(1).max(5).optional(),
  maxTokens: z.number().int().min(100).max(4000).optional(),
  temperature: z.number().min(0).max(1).optional(),
  brandId: z.string().uuid().optional(),
})

export type GenerateCopyInput = z.infer<typeof generateCopySchema>

// =====================================================
// SUBJECT LINES
// =====================================================

export const generateSubjectLinesSchema = z.object({
  context: z.string().min(1).max(2000),
  brandId: z.string().uuid().optional(),
  count: z.number().int().min(1).max(10).optional(),
})

export type GenerateSubjectLinesInput = z.infer<typeof generateSubjectLinesSchema>

// =====================================================
// VEHICLE DESCRIPTION
// =====================================================

export const generateVehicleDescriptionSchema = z.object({
  vehicleData: z.object({
    make: z.string(),
    model: z.string(),
    year: z.number().int(),
    trim: z.string().optional(),
    color: z.string().optional(),
    price: z.number().optional(),
    mileage: z.number().optional(),
    features: z.array(z.string()).optional(),
  }),
  brandId: z.string().uuid().optional(),
  length: z.enum(['short', 'medium', 'long']).optional(),
})

export type GenerateVehicleDescriptionInput = z.infer<typeof generateVehicleDescriptionSchema>

// =====================================================
// VEHICLE SPOTLIGHT
// =====================================================

export const generateVehicleSpotlightSchema = z.object({
  vehicleId: z.string().uuid(),
  brandId: z.string().uuid(),
  requestedOutputs: z
    .array(z.enum(['hero_image', 'feature_callout', 'social_post', 'email_banner', 'listing_description']))
    .min(1),
  backgroundStyle: z.string().max(200).optional(),
  toneStyle: z.string().max(200).optional(),
  vehicleData: z.object({
    make: z.string(),
    model: z.string(),
    year: z.number().int(),
    trim: z.string().optional(),
    color: z.string().optional(),
    price: z.number().optional(),
    mileage: z.number().optional(),
    features: z.array(z.string()).optional(),
    images: z.array(z.string()).optional(),
  }),
})

export type GenerateVehicleSpotlightInput = z.infer<typeof generateVehicleSpotlightSchema>

// =====================================================
// BRAND COMPLIANCE
// =====================================================

export const checkBrandComplianceSchema = z.object({
  content: z.string().min(1).max(10000),
  brandId: z.string().uuid(),
})

export type CheckBrandComplianceInput = z.infer<typeof checkBrandComplianceSchema>

// =====================================================
// LOGO ANALYSIS
// =====================================================

export const analyzeLogoSchema = z.object({
  logoUrl: z.string().url().or(z.string().startsWith('data:')),
})

export type AnalyzeLogoInput = z.infer<typeof analyzeLogoSchema>

// =====================================================
// QUERY PARAMS
// =====================================================

export const generationHistoryQuerySchema = z.object({
  type: z.enum(['image', 'copy', 'template', 'email', 'social']).optional(),
  brandId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})

export const generatedAssetsQuerySchema = z.object({
  type: z.enum(['image', 'copy']).optional(),
  brandId: z.string().uuid().optional(),
  savedToLibrary: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})

export const usageQuerySchema = z.object({
  periodStart: z.coerce.date().optional(),
})
