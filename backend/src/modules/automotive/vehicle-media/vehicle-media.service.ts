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
import type { ReorderMediaInput, UpdateMediaInput, UploadUrlInput, ConfirmUploadInput } from './vehicle-media.schema.js'

interface MediaItemResponse {
  id: string
  vehicleId: string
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
  width: number | null
  height: number | null
  createdAt: string
}

async function toMediaItemResponse(item: any): Promise<MediaItemResponse> {
  // Generate signed URL for the stored key (stored in `url` field)
  const signedUrl = await getFileUrl(item.url)
  const signedThumbnailUrl = item.thumbnailUrl ? await getFileUrl(item.thumbnailUrl) : null

  return {
    id: item.id,
    vehicleId: item.vehicleId,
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
    width: item.width,
    height: item.height,
    createdAt: item.createdAt.toISOString(),
  }
}

export class VehicleMediaService {
  /**
   * Get signed upload URL for vehicle media
   * Frontend uploads directly to Supabase, then confirms
   */
  async getUploadUrl(
    request: FastifyRequest,
    vehicleId: string,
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

    // Verify vehicle exists and belongs to tenant
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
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
    const folder = `automotive/${tenantId}/vehicles/${vehicleId}/media`
    const result = await getUploadUrl(input.filename, input.contentType, folder, 'internal')

    return {
      uploadUrl: result.uploadUrl,
      key: result.key,
      expiresIn: result.expiresIn,
    }
  }

  /**
   * Confirm media upload after frontend uploads to signed URL
   */
  async confirmUpload(
    request: FastifyRequest,
    vehicleId: string,
    input: ConfirmUploadInput
  ): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Verify file was uploaded
    const exists = await fileExists(input.key)
    if (!exists) {
      throw new BadRequestError('File not found at the specified key. Please upload the file first.')
    }

    // Determine media type from content type
    let type: 'PHOTO' | 'VIDEO' | 'DOCUMENT' | 'TOUR_360' = 'PHOTO'
    if (input.contentType.startsWith('video/')) {
      type = 'VIDEO'
    } else if (input.contentType === 'application/pdf') {
      type = 'DOCUMENT'
    }

    // Get next sort order
    const maxSortOrder = await prisma.vehicleMediaItem.aggregate({
      where: { vehicleId, deletedAt: null },
      _max: { sortOrder: true },
    })
    const sortOrder = (maxSortOrder._max.sortOrder ?? -1) + 1

    // Check if this is the first image (make it primary)
    const existingCount = await prisma.vehicleMediaItem.count({
      where: { vehicleId, deletedAt: null },
    })
    const isPrimary = existingCount === 0 && type === 'PHOTO'

    // Create media item record
    const mediaItem = await prisma.vehicleMediaItem.create({
      data: {
        vehicleId,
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
        width: input.width ?? null,
        height: input.height ?? null,
        uploadedBy: userId,
      },
    })

    return toMediaItemResponse(mediaItem)
  }

  async listByVehicle(request: FastifyRequest, vehicleId: string): Promise<MediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    const items = await prisma.vehicleMediaItem.findMany({
      where: { vehicleId, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    })

    return Promise.all(items.map(toMediaItemResponse))
  }

  async delete(request: FastifyRequest, vehicleId: string, mediaId: string): Promise<void> {
    const tenantId = (request as any).tenant!.id

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Find media item
    const mediaItem = await prisma.vehicleMediaItem.findFirst({
      where: { id: mediaId, vehicleId, deletedAt: null },
    })
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId)
    }

    // Soft delete in database
    await prisma.vehicleMediaItem.update({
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
      const firstImage = await prisma.vehicleMediaItem.findFirst({
        where: { vehicleId, type: 'PHOTO', deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      })
      if (firstImage) {
        await prisma.vehicleMediaItem.update({
          where: { id: firstImage.id },
          data: { isPrimary: true },
        })
      }
    }
  }

  async reorder(request: FastifyRequest, vehicleId: string, input: ReorderMediaInput): Promise<MediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Update sort orders in a transaction
    await prisma.$transaction(
      input.items.map((item) =>
        prisma.vehicleMediaItem.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        })
      )
    )

    return this.listByVehicle(request, vehicleId)
  }

  async setPrimary(request: FastifyRequest, vehicleId: string, mediaId: string): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Find media item
    const mediaItem = await prisma.vehicleMediaItem.findFirst({
      where: { id: mediaId, vehicleId, deletedAt: null },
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
      prisma.vehicleMediaItem.updateMany({
        where: { vehicleId, deletedAt: null },
        data: { isPrimary: false },
      }),
      // Set this item as primary
      prisma.vehicleMediaItem.update({
        where: { id: mediaId },
        data: { isPrimary: true },
      }),
    ])

    // Refetch to get updated data
    const updated = await prisma.vehicleMediaItem.findUnique({
      where: { id: mediaId },
    })

    return toMediaItemResponse(updated!)
  }

  async update(
    request: FastifyRequest,
    vehicleId: string,
    mediaId: string,
    input: UpdateMediaInput
  ): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })
    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Find and update media item
    const mediaItem = await prisma.vehicleMediaItem.findFirst({
      where: { id: mediaId, vehicleId, deletedAt: null },
    })
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId)
    }

    const updated = await prisma.vehicleMediaItem.update({
      where: { id: mediaId },
      data: {
        caption: input.caption !== undefined ? input.caption : mediaItem.caption,
        altText: input.altText !== undefined ? input.altText : mediaItem.altText,
      },
    })

    return toMediaItemResponse(updated)
  }
}
