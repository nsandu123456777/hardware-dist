/**
 * Avatar Upload Hook
 *
 * Handles avatar upload flow with presigned URLs:
 * 1. Get presigned upload URL from backend
 * 2. Upload cropped image directly to Supabase Storage
 * 3. Confirm upload to verify file exists and save to user profile
 */

import { useState } from 'react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import type { ApiResponse } from '@/types/api'

interface UploadUrlResponse {
  uploadUrl: string
  key: string
  expiresIn: number
}

interface ConfirmUploadResponse {
  avatarUrl: string
}

interface UseAvatarUploadReturn {
  uploadAvatar: (blob: Blob, filename?: string) => Promise<void>
  deleteAvatar: () => Promise<void>
  isUploading: boolean
  isDeleting: boolean
  progress: number
}

export function useAvatarUpload(): UseAvatarUploadReturn {
  const [isUploading, setIsUploading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [progress, setProgress] = useState(0)
  const { user, updateProfile } = useAuthStore()

  const uploadAvatar = async (blob: Blob, filename = 'avatar.jpg') => {
    if (!user) {
      toast.error('You must be logged in to upload an avatar')
      return
    }

    setIsUploading(true)
    setProgress(0)

    try {
      // Step 1: Get presigned upload URL
      const contentType = blob.type || 'image/jpeg'
      const { data: urlResponse } = await api.post<ApiResponse<UploadUrlResponse>>('/auth/avatar/upload-url', {
        filename,
        contentType,
      })

      const { uploadUrl, key } = urlResponse.data
      setProgress(20)

      // Step 2: Upload directly to storage using presigned URL
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
        },
        body: blob,
      })

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed with status ${uploadResponse.status}`)
      }

      setProgress(60)

      // Step 3: Confirm upload to verify file exists and get download URL
      const { data: confirmResponse } = await api.post<ApiResponse<ConfirmUploadResponse>>('/auth/avatar/confirm', {
        key,
      })

      const { avatarUrl } = confirmResponse.data
      setProgress(80)

      // Step 4: Update user profile with new avatar URL
      await updateProfile({ avatar: avatarUrl })

      setProgress(100)
      toast.success('Avatar updated successfully')
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { error?: { message?: string }; message?: string }; status?: number }
        message?: string
      }

      // Extract error message from various response formats
      let message = 'Failed to upload avatar'
      if (err.response?.data?.error?.message) {
        message = err.response.data.error.message
      } else if (err.response?.data?.message) {
        message = err.response.data.message
      } else if (err.response?.status === 500) {
        message = 'Server error. Please try again later.'
      } else if (err.message) {
        message = err.message
      }

      toast.error(message)
    } finally {
      setIsUploading(false)
      setProgress(0)
    }
  }

  const deleteAvatar = async () => {
    if (!user) {
      toast.error('You must be logged in')
      return
    }

    setIsDeleting(true)

    try {
      await api.delete('/auth/avatar')
      // Update local state
      await updateProfile({ avatar: null })
      toast.success('Avatar removed')
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } }; message?: string }
      const message = err.response?.data?.error?.message || err.message || 'Failed to remove avatar'
      toast.error(message)
    } finally {
      setIsDeleting(false)
    }
  }

  return {
    uploadAvatar,
    deleteAvatar,
    isUploading,
    isDeleting,
    progress,
  }
}
