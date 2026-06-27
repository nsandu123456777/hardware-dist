import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { NotFoundError, BadRequestError } from '../../../utils/errors.js'
import {
  getUploadUrl,
  getFileUrl,
  deleteFile,
  fileExists,
  isStorageConfigured,
} from '../../../services/storage.service.js'
import type {
  ReorderMediaInput,
  UpdateMediaInput,
  UploadUrlInput,
  ConfirmUploadInput,
} from './trade-in-media.schema.js'
import { checkTradeInAutoProgression, type AutoProgressionResult } from '../trade-in/trade-in-auto-progression.js'

interface MediaItemResponse {
  id: string
  tradeInId: string
  type: string
  filename: string
  url: string
  thumbnailUrl: string | null
  mimeType: string
  size: number
  sortOrder: number
  isPrimary: boolean
  caption: string | null
  altText: string | null
  category: string | null
  width: number | null
  height: number | null
  createdAt: string
}

interface MediaItemResponseWithProgression extends MediaItemResponse {
  autoProgressed: boolean
  newStatus: string | null
  progressionReason: string | null
}

async function toMediaItemResponse(item: any): Promise<MediaItemResponse> {
  // Generate signed URL for the stored key (stored in `url` field)
  const signedUrl = await getFileUrl(item.url)
  const signedThumbnailUrl = item.thumbnailUrl ? await getFileUrl(item.thumbnailUrl) : null

  return {
    id: item.id,
    tradeInId: item.tradeInId,
    type: item.type,
    filename: item.filename,
    url: signedUrl,
    thumbnailUrl: signedThumbnailUrl,
    mimeType: item.mimeType,
    size: item.size,
    sortOrder: item.sortOrder,
    isPrimary: item.isPrimary,
    caption: item.caption,
    altText: item.altText,
    category: item.category,
    width: item.width,
    height: item.height,
    createdAt: item.createdAt.toISOString(),
  }
}

export class TradeInMediaService {
  /**
   * Get signed upload URL for trade-in media
   * Frontend uploads directly to Supabase, then confirms
   */
  async getUploadUrl(
    request: FastifyRequest,
    tradeInId: string,
    input: UploadUrlInput
  ): Promise<{
    uploadUrl: string
    key: string
    expiresIn: number
  }> {
    const tenantId = (request as any).tenant!.id

    // Check storage is configured
    if (!isStorageConfigured()) {
      throw new BadRequestError('File storage is not configured')
    }

    // Verify trade-in exists and belongs to tenant
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Validate content type
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'application/pdf',
    ]
    if (!allowedTypes.includes(input.contentType)) {
      throw new BadRequestError(`Invalid file type: ${input.contentType}. Allowed: ${allowedTypes.join(', ')}`)
    }

    // Generate upload URL with folder structure
    const folder = `automotive/${tenantId}/trade-ins/${tradeInId}/media`
    const result = await getUploadUrl(input.filename, input.contentType, folder, 'internal')

    return {
      uploadUrl: result.uploadUrl,
      key: result.key,
      expiresIn: result.expiresIn,
    }
  }

  /**
   * Confirm media upload after frontend uploads to signed URL
   * Also checks for auto-progression after photo upload
   */
  async confirmUpload(
    request: FastifyRequest,
    tradeInId: string,
    input: ConfirmUploadInput
  ): Promise<MediaItemResponseWithProgression> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Verify file was uploaded
    const exists = await fileExists(input.key)
    if (!exists) {
      throw new BadRequestError('File not found at the specified key. Please upload the file first.')
    }

    // Determine media type from content type
    let type: 'PHOTO' | 'VIDEO' | 'DOCUMENT' = 'PHOTO'
    if (input.contentType.startsWith('video/')) {
      type = 'VIDEO'
    } else if (input.contentType === 'application/pdf') {
      type = 'DOCUMENT'
    }

    // Get next sort order
    const maxSortOrder = await prisma.tradeInMediaItem.aggregate({
      where: { tradeInId, deletedAt: null },
      _max: { sortOrder: true },
    })
    const sortOrder = (maxSortOrder._max.sortOrder ?? -1) + 1

    // Check if this is the first image (make it primary)
    const existingCount = await prisma.tradeInMediaItem.count({
      where: { tradeInId, deletedAt: null },
    })
    const isPrimary = existingCount === 0 && type === 'PHOTO'

    // Create media item record
    const mediaItem = await prisma.tradeInMediaItem.create({
      data: {
        tradeInId,
        tenantId,
        type,
        filename: input.filename,
        url: input.key, // Store the storage key in url field
        thumbnailUrl: null, // Could generate thumbnail async later
        mimeType: input.contentType,
        size: input.size,
        sortOrder,
        isPrimary,
        caption: input.caption ?? null,
        altText: input.altText ?? null,
        category: input.category ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
        uploadedBy: userId,
      },
    })

    // Check for auto-progression after photo upload
    let autoProgressionResult: AutoProgressionResult | null = null
    if (type === 'PHOTO') {
      autoProgressionResult = await checkTradeInAutoProgression(tradeIn, tenantId)

      if (autoProgressionResult.shouldProgress && autoProgressionResult.newStatus) {
        // Execute the progression
        const statusUpdateData: any = { status: autoProgressionResult.newStatus }

        if (['APPROVED', 'PENDING_APPROVAL'].includes(autoProgressionResult.newStatus)) {
          statusUpdateData.appraisedAt = new Date()
          statusUpdateData.appraisedBy = userId
        }

        statusUpdateData.internalNotes = tradeIn.internalNotes
          ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Auto-progressed: ${autoProgressionResult.reason}`
          : `[${new Date().toISOString()}] Auto-progressed: ${autoProgressionResult.reason}`

        await prisma.tradeIn.update({
          where: { id: tradeInId },
          data: statusUpdateData,
        })
      }
    }

    const response = await toMediaItemResponse(mediaItem)

    // Include auto-progression info in response
    return {
      ...response,
      autoProgressed: autoProgressionResult?.shouldProgress ?? false,
      newStatus: autoProgressionResult?.newStatus ?? null,
      progressionReason: autoProgressionResult?.reason ?? null,
    }
  }

  async listByTradeIn(request: FastifyRequest, tradeInId: string): Promise<MediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    const items = await prisma.tradeInMediaItem.findMany({
      where: { tradeInId, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    })

    return Promise.all(items.map(toMediaItemResponse))
  }

  async delete(request: FastifyRequest, tradeInId: string, mediaId: string): Promise<void> {
    const tenantId = (request as any).tenant!.id

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Find media item
    const mediaItem = await prisma.tradeInMediaItem.findFirst({
      where: { id: mediaId, tradeInId, deletedAt: null },
    })
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId)
    }

    // Soft delete in database
    await prisma.tradeInMediaItem.update({
      where: { id: mediaId },
      data: { deletedAt: new Date() },
    })

    // Delete from storage (fire and forget, don't fail if storage delete fails)
    try {
      if (mediaItem.url) {
        await deleteFile(mediaItem.url)
      }
      if (mediaItem.thumbnailUrl) {
        await deleteFile(mediaItem.thumbnailUrl)
      }
    } catch (error) {
      // Log but don't throw - DB record is already soft deleted
      console.error('Failed to delete file from storage:', error)
    }

    // If deleted item was primary, make the first remaining image primary
    if (mediaItem.isPrimary) {
      const firstImage = await prisma.tradeInMediaItem.findFirst({
        where: { tradeInId, type: 'PHOTO', deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      })
      if (firstImage) {
        await prisma.tradeInMediaItem.update({
          where: { id: firstImage.id },
          data: { isPrimary: true },
        })
      }
    }
  }

  async reorder(request: FastifyRequest, tradeInId: string, input: ReorderMediaInput): Promise<MediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Update sort orders in a transaction
    await prisma.$transaction(
      input.items.map((item) =>
        prisma.tradeInMediaItem.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        })
      )
    )

    return this.listByTradeIn(request, tradeInId)
  }

  async setPrimary(request: FastifyRequest, tradeInId: string, mediaId: string): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Find media item
    const mediaItem = await prisma.tradeInMediaItem.findFirst({
      where: { id: mediaId, tradeInId, deletedAt: null },
    })
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId)
    }

    // Must be a photo
    if (mediaItem.type !== 'PHOTO') {
      throw new BadRequestError('Only photos can be set as primary')
    }

    // Update in transaction
    await prisma.$transaction([
      // Remove primary from all other items
      prisma.tradeInMediaItem.updateMany({
        where: { tradeInId, deletedAt: null },
        data: { isPrimary: false },
      }),
      // Set this item as primary
      prisma.tradeInMediaItem.update({
        where: { id: mediaId },
        data: { isPrimary: true },
      }),
    ])

    // Refetch to get updated data
    const updated = await prisma.tradeInMediaItem.findUnique({
      where: { id: mediaId },
    })

    return toMediaItemResponse(updated!)
  }

  async update(
    request: FastifyRequest,
    tradeInId: string,
    mediaId: string,
    input: UpdateMediaInput
  ): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Find and update media item
    const mediaItem = await prisma.tradeInMediaItem.findFirst({
      where: { id: mediaId, tradeInId, deletedAt: null },
    })
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId)
    }

    const updated = await prisma.tradeInMediaItem.update({
      where: { id: mediaId },
      data: {
        caption: input.caption !== undefined ? input.caption : mediaItem.caption,
        altText: input.altText !== undefined ? input.altText : mediaItem.altText,
        category: input.category !== undefined ? input.category : mediaItem.category,
      },
    })

    return toMediaItemResponse(updated)
  }
}
