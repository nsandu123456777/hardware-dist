/**
 * Brand Hub Service
 * Core business logic for brand identity and asset management
 */

import type { FastifyRequest } from 'fastify'
import { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import type {
  CreateBrandIdentityInput,
  UpdateBrandIdentityInput,
  CreateBrandAssetInput,
  UpdateBrandAssetInput,
  SaveAIImageToBrandHubInput,
} from './brand.schema.js'
import { uploadFile, getFileUrl, getFileUrls } from '../../services/storage.service.js'
import type { BrandIdentityListQuery, BrandAssetListQuery, BrandIdentity, BrandAsset } from './brand.types.js'

// =====================================================
// ACCESS CONTROL
// =====================================================

function buildBrandAccessFilter(request: FastifyRequest) {
  if (!request.tenantUser) {
    return { id: '__NONE__' }
  }

  const { effectiveCorporate, branchIds } = request.tenantUser
  const tenantId = request.tenant!.id

  // Corporate users can access all brands
  if (effectiveCorporate) {
    return { tenantId }
  }

  // Branch users can access tenant-wide brands (branchId: null) + their branch brands
  return {
    tenantId,
    OR: [{ branchId: null }, ...(branchIds.length > 0 ? [{ branchId: { in: branchIds } }] : [])],
  }
}

function canManageBrand(request: FastifyRequest, branchId?: string | null): boolean {
  if (!request.tenantUser) return false

  const { effectiveCorporate, branchIds } = request.tenantUser

  // Corporate users can manage all brands
  if (effectiveCorporate) return true

  // Tenant-wide brands can only be managed by corporate users
  if (!branchId) return false

  // Branch users can only manage their branch's brands
  return branchIds.includes(branchId)
}

// Helper to convert null to Prisma's DbNull for nullable JSON fields
function toJsonValue(
  value: unknown | null | undefined
): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue | undefined {
  if (value === null) {
    return Prisma.DbNull
  }
  if (value === undefined) {
    return undefined
  }
  return value as Prisma.InputJsonValue
}

// =====================================================
// BRAND IDENTITY SERVICE
// =====================================================

class BrandIdentityService {
  /**
   * Create a new brand identity
   */
  async create(request: FastifyRequest, input: CreateBrandIdentityInput): Promise<BrandIdentity> {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Check if user can create brand for this branch
    if (!canManageBrand(request, input.branchId)) {
      throw new ForbiddenError('You do not have permission to create brands for this scope')
    }

    // Check for duplicate name within tenant
    const existing = await prisma.brandIdentity.findFirst({
      where: { tenantId, name: input.name },
    })

    if (existing) {
      throw new BadRequestError(`A brand with name "${input.name}" already exists`)
    }

    // If setting as default, unset other defaults
    if (input.isDefault) {
      await prisma.brandIdentity.updateMany({
        where: { tenantId, isDefault: true },
        data: { isDefault: false },
      })
    }

    const brand = await prisma.brandIdentity.create({
      data: {
        tenantId,
        createdBy: userId,
        name: input.name,
        isDefault: input.isDefault ?? false,
        logos: (input.logos || {}) as Prisma.InputJsonValue,
        colors: (input.colors || { primary: '#000000' }) as Prisma.InputJsonValue,
        typography: (input.typography || {}) as Prisma.InputJsonValue,
        voice: (input.voice || {}) as Prisma.InputJsonValue,
        emailSignature: input.emailSignature,
        socialHandles: toJsonValue(input.socialHandles),
        legalDisclaimer: input.legalDisclaimer,
        privacyNotice: input.privacyNotice,
        branchId: input.branchId,
      },
      include: {
        branch: true,
      },
    })

    logger.info({ brandId: brand.id, tenantId }, 'Brand identity created')

    return brand as unknown as BrandIdentity
  }

  /**
   * Update an existing brand identity
   */
  async update(request: FastifyRequest, id: string, input: UpdateBrandIdentityInput): Promise<BrandIdentity> {
    const accessFilter = buildBrandAccessFilter(request)

    const existing = await prisma.brandIdentity.findFirst({
      where: { id, ...accessFilter },
    })

    if (!existing) {
      throw new NotFoundError('Brand identity not found')
    }

    // Check if user can manage this brand
    if (!canManageBrand(request, existing.branchId)) {
      throw new ForbiddenError('You do not have permission to update this brand')
    }

    // Check for duplicate name if changing
    if (input.name && input.name !== existing.name) {
      const duplicate = await prisma.brandIdentity.findFirst({
        where: { tenantId: request.tenant!.id, name: input.name, id: { not: id } },
      })
      if (duplicate) {
        throw new BadRequestError(`A brand with name "${input.name}" already exists`)
      }
    }

    // If setting as default, unset other defaults
    if (input.isDefault && !existing.isDefault) {
      await prisma.brandIdentity.updateMany({
        where: { tenantId: request.tenant!.id, isDefault: true },
        data: { isDefault: false },
      })
    }

    const updateData: Prisma.BrandIdentityUpdateInput = {}

    if (input.name !== undefined) updateData.name = input.name
    if (input.isDefault !== undefined) updateData.isDefault = input.isDefault
    if (input.logos !== undefined) updateData.logos = input.logos as Prisma.InputJsonValue
    if (input.colors !== undefined) updateData.colors = input.colors as Prisma.InputJsonValue
    if (input.typography !== undefined) updateData.typography = input.typography as Prisma.InputJsonValue
    if (input.voice !== undefined) updateData.voice = input.voice as Prisma.InputJsonValue
    if (input.emailSignature !== undefined) updateData.emailSignature = input.emailSignature
    if (input.socialHandles !== undefined) updateData.socialHandles = toJsonValue(input.socialHandles)
    if (input.legalDisclaimer !== undefined) updateData.legalDisclaimer = input.legalDisclaimer
    if (input.privacyNotice !== undefined) updateData.privacyNotice = input.privacyNotice
    if (input.branchId !== undefined) {
      updateData.branch = input.branchId ? { connect: { id: input.branchId } } : { disconnect: true }
    }

    const brand = await prisma.brandIdentity.update({
      where: { id },
      data: updateData,
      include: {
        branch: true,
      },
    })

    logger.info({ brandId: brand.id, tenantId: request.tenant!.id }, 'Brand identity updated')

    return brand as unknown as BrandIdentity
  }

  /**
   * Get a brand identity by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<BrandIdentity & { _count: Record<string, number> }> {
    const accessFilter = buildBrandAccessFilter(request)

    const brand = await prisma.brandIdentity.findFirst({
      where: { id, ...accessFilter },
      include: {
        branch: true,
        brandAssets: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: {
            brandAssets: true,
            emailTemplates: true,
            campaigns: true,
            aiGenerations: true,
          },
        },
      },
    })

    if (!brand) {
      throw new NotFoundError('Brand identity not found')
    }

    // Convert storage keys to signed URLs for included brand assets
    const assetsWithUrls = await toAssetResponseList(brand.brandAssets)

    return {
      ...brand,
      brandAssets: assetsWithUrls,
    } as unknown as BrandIdentity & { _count: Record<string, number> }
  }

  /**
   * Get the default brand for the tenant
   */
  async getDefault(request: FastifyRequest): Promise<BrandIdentity | null> {
    const accessFilter = buildBrandAccessFilter(request)

    const brand = await prisma.brandIdentity.findFirst({
      where: { ...accessFilter, isDefault: true },
      include: {
        branch: true,
      },
    })

    return brand as unknown as BrandIdentity | null
  }

  /**
   * List brand identities with filtering and pagination
   */
  async list(request: FastifyRequest, query: BrandIdentityListQuery) {
    const page = query.page || 1
    const limit = Math.min(query.limit || 20, 100)
    const skip = (page - 1) * limit

    const accessFilter = buildBrandAccessFilter(request)
    const where: Prisma.BrandIdentityWhereInput = { ...accessFilter }

    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' }
    }

    if (query.branchId) {
      where.branchId = query.branchId
    }

    if (query.isDefault !== undefined) {
      where.isDefault = query.isDefault
    }

    const [brands, total] = await Promise.all([
      prisma.brandIdentity.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        include: {
          branch: true,
          _count: {
            select: {
              brandAssets: true,
              emailTemplates: true,
              campaigns: true,
            },
          },
        },
      }),
      prisma.brandIdentity.count({ where }),
    ])

    return {
      data: brands,
      meta: buildPaginationMeta(total, { page, limit, sortOrder: 'asc' }),
    }
  }

  /**
   * Delete a brand identity
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const accessFilter = buildBrandAccessFilter(request)

    const brand = await prisma.brandIdentity.findFirst({
      where: { id, ...accessFilter },
      include: {
        _count: {
          select: {
            emailTemplates: true,
            campaigns: true,
          },
        },
      },
    })

    if (!brand) {
      throw new NotFoundError('Brand identity not found')
    }

    if (!canManageBrand(request, brand.branchId)) {
      throw new ForbiddenError('You do not have permission to delete this brand')
    }

    // Prevent deletion if brand is in use
    if (brand._count.emailTemplates > 0 || brand._count.campaigns > 0) {
      throw new BadRequestError('Cannot delete brand that is associated with templates or campaigns')
    }

    await prisma.brandIdentity.delete({ where: { id } })

    logger.info({ brandId: id, tenantId: request.tenant!.id }, 'Brand identity deleted')
  }

  /**
   * Update logo analysis results
   */
  async updateLogoAnalysis(
    request: FastifyRequest,
    id: string,
    logoAnalysis: Record<string, unknown>
  ): Promise<BrandIdentity> {
    const accessFilter = buildBrandAccessFilter(request)

    const existing = await prisma.brandIdentity.findFirst({
      where: { id, ...accessFilter },
    })

    if (!existing) {
      throw new NotFoundError('Brand identity not found')
    }

    const brand = await prisma.brandIdentity.update({
      where: { id },
      data: { logoAnalysis: logoAnalysis as Prisma.InputJsonValue },
      include: { branch: true },
    })

    logger.info({ brandId: id }, 'Brand logo analysis updated')

    return brand as unknown as BrandIdentity
  }
}

// =====================================================
// BRAND ASSET SERVICE
// =====================================================

/**
 * Convert a brand asset to response format with signed URLs
 * Storage keys are converted to signed URLs for client access
 */
async function toAssetResponse<T extends { fileUrl: string; thumbnailUrl?: string | null }>(asset: T): Promise<T> {
  // Check if fileUrl is a storage key (not already a full URL)
  const isStorageKey = asset.fileUrl && !asset.fileUrl.startsWith('http')

  if (!isStorageKey) {
    return asset
  }

  const signedFileUrl = await getFileUrl(asset.fileUrl)
  const signedThumbnailUrl =
    asset.thumbnailUrl && !asset.thumbnailUrl.startsWith('http')
      ? await getFileUrl(asset.thumbnailUrl)
      : asset.thumbnailUrl

  return {
    ...asset,
    fileUrl: signedFileUrl,
    thumbnailUrl: signedThumbnailUrl,
  }
}

/**
 * Convert multiple brand assets to response format with signed URLs
 * Uses batch URL generation for efficiency
 */
async function toAssetResponseList<T extends { fileUrl: string; thumbnailUrl?: string | null }>(
  assets: T[]
): Promise<T[]> {
  if (assets.length === 0) return assets

  // Collect all storage keys that need signing
  const keysToSign: string[] = []
  for (const asset of assets) {
    if (asset.fileUrl && !asset.fileUrl.startsWith('http')) {
      keysToSign.push(asset.fileUrl)
    }
    if (asset.thumbnailUrl && !asset.thumbnailUrl.startsWith('http')) {
      keysToSign.push(asset.thumbnailUrl)
    }
  }

  if (keysToSign.length === 0) return assets

  // Get all signed URLs in a single batch call
  const signedUrls = await getFileUrls(keysToSign)

  // Map assets with signed URLs
  return assets.map((asset) => {
    const signedFileUrl =
      asset.fileUrl && !asset.fileUrl.startsWith('http')
        ? signedUrls.get(asset.fileUrl) || asset.fileUrl
        : asset.fileUrl
    const signedThumbnailUrl =
      asset.thumbnailUrl && !asset.thumbnailUrl.startsWith('http')
        ? signedUrls.get(asset.thumbnailUrl) || asset.thumbnailUrl
        : asset.thumbnailUrl

    return {
      ...asset,
      fileUrl: signedFileUrl,
      thumbnailUrl: signedThumbnailUrl,
    }
  })
}

class BrandAssetService {
  /**
   * Create a new brand asset
   */
  async create(request: FastifyRequest, input: CreateBrandAssetInput): Promise<BrandAsset> {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Verify brand exists and user has access
    const brand = await prisma.brandIdentity.findFirst({
      where: { id: input.brandId, tenantId },
    })

    if (!brand) {
      throw new NotFoundError('Brand identity not found')
    }

    if (!canManageBrand(request, brand.branchId)) {
      throw new ForbiddenError('You do not have permission to add assets to this brand')
    }

    const asset = await prisma.brandAsset.create({
      data: {
        tenantId,
        createdBy: userId,
        brandId: input.brandId,
        name: input.name,
        type: input.type,
        category: input.category,
        fileUrl: input.fileUrl,
        thumbnailUrl: input.thumbnailUrl,
        fileSize: input.fileSize,
        mimeType: input.mimeType,
        metadata: toJsonValue(input.metadata),
        tags: input.tags || [],
      },
      include: {
        brand: true,
      },
    })

    logger.info({ assetId: asset.id, brandId: input.brandId, tenantId }, 'Brand asset created')

    // Convert storage key to signed URL
    const assetWithUrl = await toAssetResponse(asset)

    return assetWithUrl as unknown as BrandAsset
  }

  /**
   * Update a brand asset
   */
  async update(request: FastifyRequest, id: string, input: UpdateBrandAssetInput): Promise<BrandAsset> {
    const tenantId = request.tenant!.id

    const existing = await prisma.brandAsset.findFirst({
      where: { id, tenantId },
      include: { brand: true },
    })

    if (!existing) {
      throw new NotFoundError('Brand asset not found')
    }

    if (!canManageBrand(request, existing.brand.branchId)) {
      throw new ForbiddenError('You do not have permission to update this asset')
    }

    const updateData: Prisma.BrandAssetUpdateInput = {}

    if (input.name !== undefined) updateData.name = input.name
    if (input.type !== undefined) updateData.type = input.type
    if (input.category !== undefined) updateData.category = input.category
    if (input.fileUrl !== undefined) updateData.fileUrl = input.fileUrl
    if (input.thumbnailUrl !== undefined) updateData.thumbnailUrl = input.thumbnailUrl
    if (input.fileSize !== undefined) updateData.fileSize = input.fileSize
    if (input.mimeType !== undefined) updateData.mimeType = input.mimeType
    if (input.metadata !== undefined) updateData.metadata = toJsonValue(input.metadata)
    if (input.tags !== undefined) updateData.tags = input.tags

    const asset = await prisma.brandAsset.update({
      where: { id },
      data: updateData,
      include: {
        brand: true,
      },
    })

    logger.info({ assetId: id, tenantId }, 'Brand asset updated')

    // Convert storage key to signed URL
    const assetWithUrl = await toAssetResponse(asset)

    return assetWithUrl as unknown as BrandAsset
  }

  /**
   * Get a brand asset by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<BrandAsset> {
    const tenantId = request.tenant!.id

    const asset = await prisma.brandAsset.findFirst({
      where: { id, tenantId },
      include: {
        brand: true,
      },
    })

    if (!asset) {
      throw new NotFoundError('Brand asset not found')
    }

    // Convert storage key to signed URL
    const assetWithUrl = await toAssetResponse(asset)

    return assetWithUrl as unknown as BrandAsset
  }

  /**
   * List brand assets with filtering and pagination
   */
  async list(request: FastifyRequest, query: BrandAssetListQuery) {
    const page = query.page || 1
    const limit = Math.min(query.limit || 20, 100)
    const skip = (page - 1) * limit

    const tenantId = request.tenant!.id
    const where: Prisma.BrandAssetWhereInput = { tenantId }

    if (query.search) {
      where.OR = [{ name: { contains: query.search, mode: 'insensitive' } }, { tags: { has: query.search } }]
    }

    if (query.brandId) {
      where.brandId = query.brandId
    }

    if (query.type) {
      where.type = query.type
    }

    if (query.category) {
      where.category = query.category
    }

    if (query.tags?.length) {
      where.tags = { hasSome: query.tags }
    }

    const [assets, total] = await Promise.all([
      prisma.brandAsset.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          brand: {
            select: { id: true, name: true },
          },
        },
      }),
      prisma.brandAsset.count({ where }),
    ])

    // Convert storage keys to signed URLs
    const assetsWithUrls = await toAssetResponseList(assets)

    return {
      data: assetsWithUrls,
      meta: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  /**
   * Delete a brand asset
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const asset = await prisma.brandAsset.findFirst({
      where: { id, tenantId },
      include: { brand: true },
    })

    if (!asset) {
      throw new NotFoundError('Brand asset not found')
    }

    if (!canManageBrand(request, asset.brand.branchId)) {
      throw new ForbiddenError('You do not have permission to delete this asset')
    }

    await prisma.brandAsset.delete({ where: { id } })

    logger.info({ assetId: id, tenantId }, 'Brand asset deleted')
  }

  /**
   * Update asset analysis results (colors, dimensions, etc.)
   */
  async updateAnalysis(
    request: FastifyRequest,
    id: string,
    dominantColors: Record<string, unknown>,
    analysis: Record<string, unknown>
  ): Promise<BrandAsset> {
    const tenantId = request.tenant!.id

    const existing = await prisma.brandAsset.findFirst({
      where: { id, tenantId },
    })

    if (!existing) {
      throw new NotFoundError('Brand asset not found')
    }

    const asset = await prisma.brandAsset.update({
      where: { id },
      data: {
        dominantColors: dominantColors as Prisma.InputJsonValue,
        analysis: analysis as Prisma.InputJsonValue,
      },
      include: { brand: true },
    })

    logger.info({ assetId: id }, 'Brand asset analysis updated')

    // Convert storage key to signed URL
    const assetWithUrl = await toAssetResponse(asset)

    return assetWithUrl as unknown as BrandAsset
  }

  /**
   * Get all categories for a tenant
   */
  async getCategories(request: FastifyRequest): Promise<string[]> {
    const tenantId = request.tenant!.id

    const assets = await prisma.brandAsset.findMany({
      where: { tenantId },
      select: { category: true },
      distinct: ['category'],
    })

    return assets.map((a) => a.category).sort()
  }

  /**
   * Save an AI-generated image to Brand Hub
   * Handles base64 data URI upload to storage and creates asset record
   */
  async saveAIGeneratedImage(request: FastifyRequest, input: SaveAIImageToBrandHubInput): Promise<BrandAsset> {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Verify brand exists and user has access
    const brand = await prisma.brandIdentity.findFirst({
      where: { id: input.brandId, tenantId },
    })

    if (!brand) {
      throw new NotFoundError('Brand identity not found')
    }

    if (!canManageBrand(request, brand.branchId)) {
      throw new ForbiddenError('You do not have permission to add assets to this brand')
    }

    // Parse base64 data URI
    const dataUriMatch = input.imageData.match(/^data:([^;]+);base64,(.+)$/)
    if (!dataUriMatch) {
      throw new BadRequestError('Invalid image data format. Expected base64 data URI.')
    }

    const mimeType = dataUriMatch[1]
    const base64Data = dataUriMatch[2]

    // Validate mime type is an image
    if (!mimeType.startsWith('image/')) {
      throw new BadRequestError('Invalid file type. Only images are allowed.')
    }

    // Convert base64 to buffer
    const buffer = Buffer.from(base64Data, 'base64')

    // Determine file extension from mime type
    const extensionMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/gif': 'gif',
      'image/webp': 'webp',
    }
    const extension = extensionMap[mimeType] || 'png'
    const filename = `ai-generated-${Date.now()}.${extension}`

    // Upload to storage
    const folder = `brand-assets/${tenantId}/${input.brandId}`
    const uploadResult = await uploadFile(buffer, filename, mimeType, folder, 'internal')

    // Create brand asset record
    const asset = await prisma.brandAsset.create({
      data: {
        tenantId,
        createdBy: userId,
        brandId: input.brandId,
        name: input.name,
        type: 'image',
        category: 'ai-generated',
        fileUrl: uploadResult.key, // Store the storage key
        fileSize: uploadResult.size,
        mimeType: uploadResult.contentType,
        metadata: toJsonValue({
          width: input.metadata?.width,
          height: input.metadata?.height,
          generationId: input.metadata?.generationId,
          source: input.metadata?.source || 'ai-assistant',
        }),
        tags: input.tags || [],
      },
      include: {
        brand: true,
      },
    })

    logger.info({ assetId: asset.id, brandId: input.brandId, tenantId }, 'AI-generated image saved to Brand Hub')

    // Return asset with signed URL instead of storage key
    return {
      ...asset,
      fileUrl: uploadResult.url,
    } as unknown as BrandAsset
  }
}

// Export service instances
export const brandIdentityService = new BrandIdentityService()
export const brandAssetService = new BrandAssetService()
