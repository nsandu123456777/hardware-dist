/**
 * usePhotoSlots Hook
 *
 * Manages photo slot state and upload logic for trade-in appraisal.
 * Wraps useTradeInMedia with photo type awareness.
 */

import { useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { useTradeInMedia, useUploadTradeInMedia, useDeleteTradeInMedia } from '@/hooks/api/useTradeInMedia'
import { PHOTO_SLOT_CONFIGS, getRequiredPhotoSlots, type TradeInPhotoType } from '@/types/trade-in-media'
import type { TradeInMediaItem, TradeInMediaCategory } from '@/types/trade-in'

interface UsePhotoSlotsOptions {
  /** Trade-in ID */
  tradeInId: string
  /** Whether trade-in has damage (affects required damage photos) */
  hasDamage?: boolean
  /** Minimum damage photos required when hasDamage is true */
  minDamagePhotos?: number
}

interface UsePhotoSlotsReturn {
  /** All media items */
  mediaItems: TradeInMediaItem[]
  /** Loading state */
  isLoading: boolean
  /** Upload a photo with type */
  uploadPhoto: (file: File, photoType: TradeInPhotoType) => Promise<void>
  /** Delete a photo */
  deletePhoto: (mediaItem: TradeInMediaItem) => Promise<void>
  /** Get media item for a specific photo type */
  getPhotoByType: (type: TradeInPhotoType) => TradeInMediaItem | undefined
  /** Get all damage photos */
  damagePhotos: TradeInMediaItem[]
  /** Completion statistics */
  stats: {
    requiredComplete: number
    requiredTotal: number
    damagePhotosCount: number
    damagePhotosRequired: number
    isComplete: boolean
    percentComplete: number
  }
}

export function usePhotoSlots({
  tradeInId,
  hasDamage = false,
  minDamagePhotos = 3,
}: UsePhotoSlotsOptions): UsePhotoSlotsReturn {
  // Fetch existing media
  const { data: mediaItems = [], isLoading } = useTradeInMedia(tradeInId)

  // Mutations
  const uploadMutation = useUploadTradeInMedia()
  const deleteMutation = useDeleteTradeInMedia()

  // Filter to only photos (not videos/documents)
  const photoItems = useMemo(() => {
    return mediaItems.filter((item) => item.type === 'PHOTO')
  }, [mediaItems])

  // Get damage photos
  const damagePhotos = useMemo(() => {
    return photoItems.filter((item) => item.category === 'damage')
  }, [photoItems])

  // Get photo by type (using category field)
  const getPhotoByType = useCallback(
    (type: TradeInPhotoType): TradeInMediaItem | undefined => {
      // For damage, we don't return a single item
      if (type === 'damage') return undefined

      // Find item where category matches the photo type
      // Note: We store the specific type in category field
      return photoItems.find((item) => item.category === type)
    },
    [photoItems]
  )

  // Calculate completion stats
  const stats = useMemo(() => {
    const requiredSlots = getRequiredPhotoSlots()
    const requiredComplete = requiredSlots.filter((config) => {
      return photoItems.some((item) => item.category === config.type)
    }).length
    const requiredTotal = requiredSlots.length

    const damagePhotosCount = damagePhotos.length
    const damagePhotosRequired = hasDamage ? minDamagePhotos : 0

    const isRequiredComplete = requiredComplete >= requiredTotal
    const isDamageComplete = !hasDamage || damagePhotosCount >= damagePhotosRequired
    const isComplete = isRequiredComplete && isDamageComplete

    const totalRequired = requiredTotal + damagePhotosRequired
    const totalComplete = requiredComplete + Math.min(damagePhotosCount, damagePhotosRequired)
    const percentComplete = totalRequired > 0 ? Math.round((totalComplete / totalRequired) * 100) : 100

    return {
      requiredComplete,
      requiredTotal,
      damagePhotosCount,
      damagePhotosRequired,
      isComplete,
      percentComplete,
    }
  }, [photoItems, damagePhotos.length, hasDamage, minDamagePhotos])

  // Upload photo with type
  const uploadPhoto = useCallback(
    async (file: File, photoType: TradeInPhotoType): Promise<void> => {
      try {
        // For non-damage photos, check if slot is already filled
        if (photoType !== 'damage') {
          const existing = getPhotoByType(photoType)
          if (existing) {
            // Delete existing photo first (replace behavior)
            await deleteMutation.mutateAsync({ tradeInId, mediaId: existing.id })
          }
        }

        // Upload new photo with category set to the photo type
        // The category field stores the specific photo type for mapping
        await uploadMutation.mutateAsync({
          tradeInId,
          file,
          category: photoType as TradeInMediaCategory, // Store the specific type
        })

        const slotConfig = PHOTO_SLOT_CONFIGS.find((c) => c.type === photoType)
        toast.success(`${slotConfig?.label || 'Photo'} uploaded`)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Upload failed'
        toast.error(message)
        throw error
      }
    },
    [tradeInId, getPhotoByType, uploadMutation, deleteMutation]
  )

  // Delete photo
  const deletePhoto = useCallback(
    async (mediaItem: TradeInMediaItem): Promise<void> => {
      try {
        await deleteMutation.mutateAsync({ tradeInId, mediaId: mediaItem.id })
        toast.success('Photo deleted')
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Delete failed'
        toast.error(message)
        throw error
      }
    },
    [tradeInId, deleteMutation]
  )

  return {
    mediaItems: photoItems,
    isLoading,
    uploadPhoto,
    deletePhoto,
    getPhotoByType,
    damagePhotos,
    stats,
  }
}
