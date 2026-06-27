import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export interface VehicleMediaItem {
  id: string
  vehicleId: string
  type: 'PHOTO' | 'VIDEO' | 'DOCUMENT' | 'TOUR_360'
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

const MEDIA_KEY = 'vehicle-media'

export function useVehicleMedia(vehicleId: string) {
  return useQuery({
    queryKey: [MEDIA_KEY, vehicleId],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { items: VehicleMediaItem[] } }>(
        `/automotive/vehicles/${vehicleId}/media`
      )
      return response.data.data.items
    },
    enabled: !!vehicleId,
  })
}

/**
 * Upload vehicle media using signed URL pattern:
 * 1. Get signed upload URL from backend
 * 2. Upload file directly to Supabase storage
 * 3. Confirm upload with backend to create DB record
 */
export function useUploadVehicleMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      vehicleId,
      file,
      caption,
      altText,
    }: {
      vehicleId: string
      file: File
      caption?: string
      altText?: string
    }) => {
      // Step 1: Get signed upload URL
      const uploadUrlResponse = await api.post<{
        success: boolean
        data: { uploadUrl: string; key: string; expiresIn: number }
      }>(`/automotive/vehicles/${vehicleId}/media/upload-url`, {
        filename: file.name,
        contentType: file.type,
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

      // Get image dimensions if it's an image
      let width: number | undefined
      let height: number | undefined
      if (file.type.startsWith('image/')) {
        const dimensions = await getImageDimensions(file)
        width = dimensions.width
        height = dimensions.height
      }

      // Step 3: Confirm upload with backend
      const confirmResponse = await api.post<{
        success: boolean
        data: { item: VehicleMediaItem }
      }>(`/automotive/vehicles/${vehicleId}/media/confirm`, {
        key,
        filename: file.name,
        contentType: file.type,
        size: file.size,
        width,
        height,
        caption,
        altText,
      })

      return confirmResponse.data.data.item
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] })
      queryClient.invalidateQueries({ queryKey: ['vehicles', vehicleId] })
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

export function useDeleteVehicleMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ vehicleId, mediaId }: { vehicleId: string; mediaId: string }) => {
      await api.delete(`/automotive/vehicles/${vehicleId}/media/${mediaId}`)
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] })
      queryClient.invalidateQueries({ queryKey: ['vehicles', vehicleId] })
    },
  })
}

export function useReorderVehicleMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      vehicleId,
      items,
    }: {
      vehicleId: string
      items: Array<{ id: string; sortOrder: number }>
    }) => {
      const response = await api.patch<{ success: boolean; data: { items: VehicleMediaItem[] } }>(
        `/automotive/vehicles/${vehicleId}/media/reorder`,
        { items }
      )
      return response.data.data.items
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] })
    },
  })
}

export function useSetPrimaryMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ vehicleId, mediaId }: { vehicleId: string; mediaId: string }) => {
      const response = await api.patch<{ success: boolean; data: { item: VehicleMediaItem } }>(
        `/automotive/vehicles/${vehicleId}/media/primary`,
        { mediaId }
      )
      return response.data.data.item
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] })
      queryClient.invalidateQueries({ queryKey: ['vehicles', vehicleId] })
    },
  })
}

export function useUpdateVehicleMedia() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      vehicleId,
      mediaId,
      data,
    }: {
      vehicleId: string
      mediaId: string
      data: { caption?: string | null; altText?: string | null }
    }) => {
      const response = await api.patch<{ success: boolean; data: { item: VehicleMediaItem } }>(
        `/automotive/vehicles/${vehicleId}/media/${mediaId}`,
        data
      )
      return response.data.data.item
    },
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: [MEDIA_KEY, vehicleId] })
    },
  })
}
