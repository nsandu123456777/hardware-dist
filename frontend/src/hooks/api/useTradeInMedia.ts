import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { TradeInMediaItem, TradeInMediaCategory } from '@/types/trade-in'

const MEDIA_KEY = 'trade-in-media'

export function useTradeInMedia(tradeInId: string) {
  return useQuery({
    queryKey: [MEDIA_KEY, tradeInId],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { items: TradeInMediaItem[] } }>(
        `/automotive/trade-ins/${tradeInId}/media`
      )
      return response.data.data.items
    },
    enabled: !!tradeInId,
  })
}

/**
 * Upload trade-in media using signed URL pattern:
 * 1. Get signed upload URL from backend
 * 2. Upload file directly to Supabase storage
 * 3. Get image dimensions if applicable
 * 4. Confirm upload with backend to create DB record
 */
export function useUploadTradeInMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      tradeInId,
      file,
      caption,
      altText,
      category,
    }: {
      tradeInId: string
      file: File
      caption?: string
      altText?: string
      category?: TradeInMediaCategory
    }) => {
      // Step 1: Get signed upload URL
      const uploadUrlResponse = await api.post<{
        success: boolean
        data: { uploadUrl: string; key: string; expiresIn: number }
      }>(`/automotive/trade-ins/${tradeInId}/media/upload-url`, {
        filename: file.name,
        contentType: file.type,
        category,
      })

      const { uploadUrl, key } = uploadUrlResponse.data.data

      // Step 2: Upload file directly to storage
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      })

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.statusText}`)
      }

      // Step 3: Get image dimensions if it's an image
      let width: number | undefined
      let height: number | undefined
      if (file.type.startsWith('image/')) {
        const dimensions = await getImageDimensions(file)
        width = dimensions.width
        height = dimensions.height
      }

      // Step 4: Confirm upload with backend
      const confirmResponse = await api.post<{
        success: boolean
        data: { item: TradeInMediaItem }
      }>(`/automotive/trade-ins/${tradeInId}/media/confirm`, {
        key,
        filename: file.name,
        contentType: file.type,
        size: file.size,
        width,
        height,
        caption,
        altText,
        category,
      })

      return confirmResponse.data.data.item
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, tradeInId] })
      queryClient.invalidateQueries({ queryKey: ['trade-ins', tradeInId] })
    },
  })
}

/**
 * Helper to get image dimensions from a File
 */
function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
      URL.revokeObjectURL(img.src)
    }
    img.onerror = () => {
      reject(new Error('Failed to load image'))
      URL.revokeObjectURL(img.src)
    }
    img.src = URL.createObjectURL(file)
  })
}

export function useDeleteTradeInMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ tradeInId, mediaId }: { tradeInId: string; mediaId: string }) => {
      await api.delete(`/automotive/trade-ins/${tradeInId}/media/${mediaId}`)
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, tradeInId] })
      queryClient.invalidateQueries({ queryKey: ['trade-ins', tradeInId] })
    },
  })
}

export function useReorderTradeInMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      tradeInId,
      items,
    }: {
      tradeInId: string
      items: Array<{ id: string; sortOrder: number }>
    }) => {
      const response = await api.patch<{ success: boolean; data: { items: TradeInMediaItem[] } }>(
        `/automotive/trade-ins/${tradeInId}/media/reorder`,
        { items }
      )
      return response.data.data.items
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, tradeInId] })
    },
  })
}

export function useSetPrimaryTradeInMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ tradeInId, mediaId }: { tradeInId: string; mediaId: string }) => {
      const response = await api.patch<{ success: boolean; data: { item: TradeInMediaItem } }>(
        `/automotive/trade-ins/${tradeInId}/media/primary`,
        { mediaId }
      )
      return response.data.data.item
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, tradeInId] })
      queryClient.invalidateQueries({ queryKey: ['trade-ins', tradeInId] })
    },
  })
}

export function useUpdateTradeInMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      tradeInId,
      mediaId,
      data,
    }: {
      tradeInId: string
      mediaId: string
      data: {
        caption?: string | null
        altText?: string | null
        category?: TradeInMediaCategory
      }
    }) => {
      const response = await api.patch<{ success: boolean; data: { item: TradeInMediaItem } }>(
        `/automotive/trade-ins/${tradeInId}/media/${mediaId}`,
        data
      )
      return response.data.data.item
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, tradeInId] })
    },
  })
}
