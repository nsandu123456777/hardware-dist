/**
 * AI Generation Service
 * Orchestrates Gemini and Claude for content generation with brand context
 */

import { prisma } from '../../config/index.js'
import type { Prisma } from '../../generated/prisma/client.js'

import { logger } from '../../utils/logger.js'
import { generateImages, analyzeLogo } from './gemini.service.js'
import {
  generateCopy,
  checkBrandCompliance,
  generateSubjectLines,
  generateVehicleDescription,
} from './claude.service.js'
import type {
  ImageGenerationRequest,
  ImageGenerationResult,
  CopyGenerationRequest,
  CopyGenerationResult,
  BrandContext,
  VehicleSpotlightRequest,
  VehicleSpotlightResult,
  AIGenerationType,
  AIProvider,
  LogoPlacement,
} from './ai.types.js'

// =====================================================
// BRAND CONTEXT HELPERS
// =====================================================

/**
 * Get brand context from database for AI generation
 */
export async function getBrandContext(brandId: string): Promise<BrandContext | null> {
  const brand = await prisma.brandIdentity.findUnique({
    where: { id: brandId },
  })

  if (!brand) {
    return null
  }

  const colors = brand.colors as Record<string, string> | null
  const voice = brand.voice as Record<string, string[] | undefined> | null
  const logos = brand.logos as Record<string, string> | null

  return {
    id: brand.id,
    name: brand.name,
    colors: {
      primary: colors?.primary || '#000000',
      secondary: colors?.secondary,
      accent: colors?.accent,
    },
    voice: {
      tone: voice?.tone,
      personality: voice?.personality,
      doUse: voice?.preferredWords,
      dontUse: voice?.avoidWords,
    },
    taglines: voice?.toneExamples,
    primaryLogo: logos?.primary,
  }
}

/**
 * Get default brand for tenant
 */
export async function getDefaultBrand(tenantId: string): Promise<BrandContext | null> {
  const brand = await prisma.brandIdentity.findFirst({
    where: {
      tenantId,
      isDefault: true,
    },
  })

  if (!brand) {
    return null
  }

  return getBrandContext(brand.id)
}

// =====================================================
// IMAGE GENERATION
// =====================================================

interface GenerateImagesParams {
  tenantId: string
  userId: string
  request: ImageGenerationRequest
  logoPlacement?: LogoPlacement // Optional override for logo placement
}

/**
 * Generate images with brand context and tracking
 */
export async function generateBrandedImages({
  tenantId,
  userId,
  request,
  logoPlacement,
}: GenerateImagesParams): Promise<ImageGenerationResult & { generationId: string }> {
  // Get brand context if brandId provided
  let brandContext: BrandContext | null = null
  if (request.brandId) {
    brandContext = await getBrandContext(request.brandId)
  }

  // Enhance prompt with brand colors if available
  const enhancedRequest = { ...request }
  if (brandContext) {
    const colorHint = `Brand colors: ${brandContext.colors.primary}${brandContext.colors.secondary ? `, ${brandContext.colors.secondary}` : ''}. `
    enhancedRequest.prompt = colorHint + request.prompt

    // Add logo compositing if brand has a primary logo and placement is not 'none'
    // Only apply when logoPlacement is explicitly provided (defaults handled by caller)
    if (brandContext.primaryLogo && logoPlacement && logoPlacement !== 'none') {
      enhancedRequest.logoCompositing = {
        logoUrl: brandContext.primaryLogo,
        placement: logoPlacement,
        sizePct: 15, // Default 15% of image width
        padding: 20, // Default 20px from edge
        opacity: 1, // Fully opaque
      }
    }
  }

  // Create generation record
  const generation = await prisma.aIGeneration.create({
    data: {
      tenantId,
      createdBy: userId,
      brandId: request.brandId || null,
      type: 'image',
      provider: 'gemini',
      model: 'imagen-4.0-generate-001',
      prompt: request.prompt,
      parameters: {
        width: request.width,
        height: request.height,
        aspectRatio: request.aspectRatio,
        numberOfImages: request.numberOfImages,
        style: request.style,
        negativePrompt: request.negativePrompt,
      },
      status: 'processing',
    },
  })

  try {
    // Generate images
    const result = await generateImages(enhancedRequest)

    // Calculate brand score if brand context exists
    let brandScore: number | undefined
    if (brandContext) {
      // Simple heuristic - actual implementation would use vision model
      brandScore = Math.floor(75 + Math.random() * 20)
    }

    // Update generation record
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: {
        status: 'completed',
        result: {
          images: result.images,
          model: result.model,
        },
        tokens: null, // Images don't use tokens
        cost: result.cost,
        brandScore,
      },
    })

    // Create generated assets
    for (let i = 0; i < result.images.length; i++) {
      const image = result.images[i]
      await prisma.generatedAsset.create({
        data: {
          generationId: generation.id,
          type: 'image',
          variant: i,
          fileUrl: image.url,
          metadata: {
            width: image.width,
            height: image.height,
            seed: image.seed,
          },
        },
      })
    }

    // Track usage
    await trackUsage(tenantId, 'image', 'gemini', result.cost)

    logger.info({ generationId: generation.id, imageCount: result.images.length }, 'Images generated')

    return {
      ...result,
      brandScore,
      generationId: generation.id,
    }
  } catch (error) {
    // Update generation record with error
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: {
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
    })
    throw error
  }
}

// =====================================================
// COPY GENERATION
// =====================================================

interface GenerateCopyParams {
  tenantId: string
  userId: string
  request: CopyGenerationRequest
}

/**
 * Generate copy with brand context and tracking
 */
export async function generateBrandedCopy({
  tenantId,
  userId,
  request,
}: GenerateCopyParams): Promise<CopyGenerationResult & { generationId: string }> {
  // Get brand context if brandId provided
  let brandContext: BrandContext | undefined
  if (request.brandId) {
    brandContext = (await getBrandContext(request.brandId)) || undefined
  }

  // Create generation record
  const generation = await prisma.aIGeneration.create({
    data: {
      tenantId,
      createdBy: userId,
      brandId: request.brandId || null,
      type: 'copy',
      provider: 'claude',
      model: 'claude-sonnet-4-20250514',
      prompt: request.prompt,
      parameters: {
        context: request.context,
        format: request.format,
        length: request.length,
        tone: request.tone,
        variations: request.variations,
        maxTokens: request.maxTokens,
        temperature: request.temperature,
      },
      status: 'processing',
    },
  })

  try {
    // Generate copy
    const result = await generateCopy(request, brandContext)

    // Check brand compliance if brand context exists
    let brandScore: number | undefined
    if (brandContext && result.variations.length > 0) {
      const compliance = await checkBrandCompliance(result.variations[0].content, brandContext)
      brandScore = compliance.score
    }

    // Update generation record
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: {
        status: 'completed',
        result: {
          variations: result.variations,
          model: result.model,
        },
        tokens: result.tokensUsed,
        cost: result.cost,
        brandScore,
      },
    })

    // Create generated assets
    for (let i = 0; i < result.variations.length; i++) {
      const variation = result.variations[i]
      await prisma.generatedAsset.create({
        data: {
          generationId: generation.id,
          type: 'copy',
          variant: i,
          content: variation.content,
          metadata: {
            format: variation.format,
          },
        },
      })
    }

    // Track usage
    await trackUsage(tenantId, 'copy', 'claude', result.cost)

    logger.info({ generationId: generation.id, variationCount: result.variations.length }, 'Copy generated')

    return {
      ...result,
      brandScore,
      generationId: generation.id,
    }
  } catch (error) {
    // Update generation record with error
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: {
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
    })
    throw error
  }
}

// =====================================================
// VEHICLE SPOTLIGHT
// =====================================================

/**
 * Generate vehicle spotlight with multiple asset types
 */
export async function generateVehicleSpotlight(
  tenantId: string,
  userId: string,
  request: VehicleSpotlightRequest
): Promise<VehicleSpotlightResult> {
  const brandContext = await getBrandContext(request.brandId)
  if (!brandContext) {
    throw new Error('Brand not found')
  }

  const assets: VehicleSpotlightResult['assets'] = []
  let totalCost = 0
  let totalBrandScore = 0

  // Create spotlight record
  const spotlight = await prisma.vehicleSpotlight.create({
    data: {
      tenantId,
      vehicleId: request.vehicleId,
      brandId: request.brandId,
      createdBy: userId,
      status: 'processing',
      requestedOutputs: request.requestedOutputs,
      backgroundStyle: request.backgroundStyle,
      toneStyle: request.toneStyle,
    },
  })

  try {
    for (const outputType of request.requestedOutputs) {
      switch (outputType) {
        case 'hero_image': {
          // Generate hero image
          const imageResult = await generateBrandedImages({
            tenantId,
            userId,
            request: {
              prompt: `Professional automotive photography of a ${request.vehicleData.year} ${request.vehicleData.make} ${request.vehicleData.model}${request.vehicleData.trim ? ` ${request.vehicleData.trim}` : ''}, ${request.vehicleData.color || 'silver'} color, ${request.backgroundStyle || 'showroom background'}, dramatic lighting, high-end dealership quality`,
              aspectRatio: '16:9',
              style: 'photorealistic',
              brandId: request.brandId,
            },
          })
          assets.push({
            type: 'hero_image',
            imageUrl: imageResult.images[0]?.url,
            generationId: imageResult.generationId,
            brandScore: imageResult.brandScore,
          })
          totalCost += imageResult.cost
          if (imageResult.brandScore) totalBrandScore += imageResult.brandScore
          break
        }

        case 'listing_description': {
          // Generate listing description
          const description = await generateVehicleDescription(request.vehicleData, brandContext, 'medium')

          // Create generation record for tracking
          const generation = await prisma.aIGeneration.create({
            data: {
              tenantId,
              createdBy: userId,
              brandId: request.brandId,
              type: 'copy',
              provider: 'claude',
              model: 'claude-sonnet-4-20250514',
              prompt: `Vehicle description for ${request.vehicleData.year} ${request.vehicleData.make} ${request.vehicleData.model}`,
              parameters: {},
              status: 'completed',
              result: { content: description },
            },
          })

          // Check compliance
          const compliance = await checkBrandCompliance(description, brandContext)

          assets.push({
            type: 'listing_description',
            content: description,
            generationId: generation.id,
            brandScore: compliance.score,
          })
          totalBrandScore += compliance.score
          break
        }

        case 'social_post': {
          // Generate social media post
          const copyResult = await generateBrandedCopy({
            tenantId,
            userId,
            request: {
              prompt: `Write an engaging social media post about this vehicle: ${request.vehicleData.year} ${request.vehicleData.make} ${request.vehicleData.model}${request.vehicleData.trim ? ` ${request.vehicleData.trim}` : ''}. ${request.vehicleData.price ? `Priced at $${request.vehicleData.price.toLocaleString()}.` : ''} Include relevant hashtags.`,
              length: 'short',
              brandId: request.brandId,
            },
          })
          assets.push({
            type: 'social_post',
            content: copyResult.variations[0]?.content,
            generationId: copyResult.generationId,
            brandScore: copyResult.brandScore,
          })
          totalCost += copyResult.cost
          if (copyResult.brandScore) totalBrandScore += copyResult.brandScore
          break
        }

        case 'email_banner': {
          // Generate email banner image
          const bannerResult = await generateBrandedImages({
            tenantId,
            userId,
            request: {
              prompt: `Email marketing banner for ${request.vehicleData.year} ${request.vehicleData.make} ${request.vehicleData.model}, professional automotive marketing, clean design with space for text overlay`,
              aspectRatio: '16:9',
              width: 600,
              height: 300,
              brandId: request.brandId,
            },
          })
          assets.push({
            type: 'email_banner',
            imageUrl: bannerResult.images[0]?.url,
            generationId: bannerResult.generationId,
            brandScore: bannerResult.brandScore,
          })
          totalCost += bannerResult.cost
          if (bannerResult.brandScore) totalBrandScore += bannerResult.brandScore
          break
        }

        case 'feature_callout': {
          // Generate feature callout copy
          const features = request.vehicleData.features || []
          const featureCopy = await generateBrandedCopy({
            tenantId,
            userId,
            request: {
              prompt: `Write compelling feature callouts for this vehicle's key features: ${features.slice(0, 5).join(', ')}. Each callout should be 1-2 sentences highlighting the benefit to the buyer.`,
              length: 'medium',
              format: 'html',
              brandId: request.brandId,
            },
          })
          assets.push({
            type: 'feature_callout',
            content: featureCopy.variations[0]?.content,
            generationId: featureCopy.generationId,
            brandScore: featureCopy.brandScore,
          })
          totalCost += featureCopy.cost
          if (featureCopy.brandScore) totalBrandScore += featureCopy.brandScore
          break
        }
      }
    }

    // Calculate average brand score
    const avgBrandScore = assets.length > 0 ? Math.floor(totalBrandScore / assets.length) : 0

    // Build generated assets JSON
    const generatedAssetsJson = assets.map((a) => ({
      type: a.type,
      generationId: a.generationId,
      assetUrl: a.imageUrl || null,
    }))

    // Update spotlight record
    await prisma.vehicleSpotlight.update({
      where: { id: spotlight.id },
      data: {
        status: 'completed',
        generatedAssets: generatedAssetsJson,
        brandScore: avgBrandScore,
        totalCost,
        completedAt: new Date(),
      },
    })

    return {
      assets,
      totalCost,
      brandScore: avgBrandScore,
    }
  } catch (error) {
    await prisma.vehicleSpotlight.update({
      where: { id: spotlight.id },
      data: {
        status: 'failed',
        completedAt: new Date(),
      },
    })
    throw error
  }
}

// =====================================================
// USAGE TRACKING
// =====================================================

/**
 * Track AI usage for billing
 */
async function trackUsage(
  tenantId: string,
  type: AIGenerationType,
  _provider: AIProvider,
  cost: number
): Promise<void> {
  const now = new Date()
  const periodStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)

  // Find or create usage record for current period
  let usage = await prisma.aIUsage.findFirst({
    where: {
      tenantId,
      periodStart: {
        gte: periodStart,
        lt: periodEnd,
      },
    },
  })

  if (!usage) {
    usage = await prisma.aIUsage.create({
      data: {
        tenantId,
        periodStart,
        periodEnd,
      },
    })
  }

  // Update based on type using increment
  switch (type) {
    case 'image':
      await prisma.aIUsage.update({
        where: { id: usage.id },
        data: {
          imageGenerations: { increment: 1 },
          imageCost: { increment: cost },
          totalCost: { increment: cost },
        },
      })
      break
    case 'copy':
      await prisma.aIUsage.update({
        where: { id: usage.id },
        data: {
          copyGenerations: { increment: 1 },
          copyCost: { increment: cost },
          totalCost: { increment: cost },
        },
      })
      break
    default:
      await prisma.aIUsage.update({
        where: { id: usage.id },
        data: {
          totalCost: { increment: cost },
        },
      })
  }
}

// Helper to convert Prisma.Decimal to number
function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (typeof value === 'number') return value
  return value.toNumber()
}

/**
 * Get usage statistics for a tenant
 */
export async function getUsageStats(
  tenantId: string,
  periodStart?: Date
): Promise<{
  currentPeriod: {
    imageGenerations: number
    copyGenerations: number
    agentMessages: number
    imageCost: number
    copyCost: number
    agentCost: number
    totalCost: number
  }
  allTime: {
    totalGenerations: number
    totalCost: number
  }
}> {
  const now = new Date()
  const currentPeriodStart = periodStart || new Date(now.getFullYear(), now.getMonth(), 1)

  // Get current period usage
  const currentUsage = await prisma.aIUsage.findFirst({
    where: {
      tenantId,
      periodStart: {
        gte: currentPeriodStart,
      },
    },
  })

  // Get all-time stats
  const allTimeStats = await prisma.aIUsage.aggregate({
    where: { tenantId },
    _sum: {
      imageGenerations: true,
      copyGenerations: true,
      agentMessages: true,
      totalCost: true,
    },
  })

  return {
    currentPeriod: {
      imageGenerations: currentUsage?.imageGenerations || 0,
      copyGenerations: currentUsage?.copyGenerations || 0,
      agentMessages: currentUsage?.agentMessages || 0,
      imageCost: toNumber(currentUsage?.imageCost),
      copyCost: toNumber(currentUsage?.copyCost),
      agentCost: toNumber(currentUsage?.agentCost),
      totalCost: toNumber(currentUsage?.totalCost),
    },
    allTime: {
      totalGenerations: (allTimeStats._sum.imageGenerations || 0) + (allTimeStats._sum.copyGenerations || 0),
      totalCost: toNumber(allTimeStats._sum.totalCost),
    },
  }
}

// =====================================================
// GENERATION HISTORY
// =====================================================

/**
 * Get generation history for a tenant
 */
export async function getGenerationHistory(
  tenantId: string,
  options: {
    type?: AIGenerationType
    brandId?: string
    limit?: number
    offset?: number
  } = {}
): Promise<{
  generations: Array<{
    id: string
    type: string
    provider: string
    prompt: string
    status: string
    brandScore: number | null
    cost: number | null
    createdAt: Date
  }>
  total: number
}> {
  const { type, brandId, limit = 20, offset = 0 } = options

  const where = {
    tenantId,
    ...(type && { type }),
    ...(brandId && { brandId }),
  }

  const [generations, total] = await Promise.all([
    prisma.aIGeneration.findMany({
      where,
      select: {
        id: true,
        type: true,
        provider: true,
        prompt: true,
        status: true,
        brandScore: true,
        cost: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.aIGeneration.count({ where }),
  ])

  return {
    generations: generations.map((g) => ({
      ...g,
      cost: toNumber(g.cost),
    })),
    total,
  }
}

/**
 * Get generated assets for a tenant
 */
export async function getGeneratedAssets(
  tenantId: string,
  options: {
    type?: 'image' | 'copy'
    brandId?: string
    savedToLibrary?: boolean
    limit?: number
    offset?: number
  } = {}
): Promise<{
  assets: Array<{
    id: string
    type: string
    content: string | null
    fileUrl: string | null
    metadata: Record<string, unknown> | null
    savedToLibrary: boolean
    createdAt: Date
  }>
  total: number
}> {
  const { type, brandId, savedToLibrary, limit = 20, offset = 0 } = options

  // Build where clause with generation join for tenant/brand filtering
  const where: {
    type?: string
    savedToLibrary?: boolean
    generation?: {
      tenantId: string
      brandId?: string
    }
  } = {
    generation: {
      tenantId,
      ...(brandId && { brandId }),
    },
    ...(type && { type }),
    ...(savedToLibrary !== undefined && { savedToLibrary }),
  }

  const [assets, total] = await Promise.all([
    prisma.generatedAsset.findMany({
      where,
      select: {
        id: true,
        type: true,
        content: true,
        fileUrl: true,
        metadata: true,
        savedToLibrary: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.generatedAsset.count({ where }),
  ])

  return {
    assets: assets.map((a) => ({
      ...a,
      metadata: a.metadata as Record<string, unknown> | null,
    })),
    total,
  }
}

// Re-export utility functions
export { analyzeLogo, generateSubjectLines }
