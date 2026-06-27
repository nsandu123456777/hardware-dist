/**
 * useDocumentSlots Hook
 *
 * Manages document slot state and upload logic for trade-in compliance documents.
 * Wraps useTradeInMedia with document type awareness.
 */

import { useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { useTradeInMedia, useUploadTradeInMedia, useDeleteTradeInMedia } from '@/hooks/api/useTradeInMedia'
import { DOCUMENT_SLOT_CONFIGS, type TradeInDocumentType } from '@/types/trade-in-media'
import type { TradeInMediaItem, TradeInMediaCategory } from '@/types/trade-in'

interface UseDocumentSlotsOptions {
  tradeInId: string
}

interface UseDocumentSlotsReturn {
  /** All document media items */
  documentItems: TradeInMediaItem[]
  /** All media items (for passing to DocumentSlotsGrid) */
  mediaItems: TradeInMediaItem[]
  /** Loading state */
  isLoading: boolean
  /** Upload a document with type */
  uploadDocument: (file: File, documentType: TradeInDocumentType) => Promise<void>
  /** Delete a document */
  deleteDocument: (mediaItem: TradeInMediaItem) => Promise<void>
  /** Get document item for a specific type */
  getDocumentByType: (type: TradeInDocumentType) => TradeInMediaItem | undefined
  /** Completion statistics */
  stats: {
    requiredComplete: number
    requiredTotal: number
    totalComplete: number
    totalSlots: number
    isComplete: boolean
  }
}

/** Set of document type strings for filtering */
const DOCUMENT_TYPES = new Set<string>(DOCUMENT_SLOT_CONFIGS.map((c) => c.type))

export function useDocumentSlots({ tradeInId }: UseDocumentSlotsOptions): UseDocumentSlotsReturn {
  // Fetch existing media
  const { data: mediaItems = [], isLoading } = useTradeInMedia(tradeInId)

  // Mutations
  const uploadMutation = useUploadTradeInMedia()
  const deleteMutation = useDeleteTradeInMedia()

  // Filter to only documents
  const documentItems = useMemo(() => {
    return mediaItems.filter((item) => item.category && DOCUMENT_TYPES.has(item.category))
  }, [mediaItems])

  // Get document by type
  const getDocumentByType = useCallback(
    (type: TradeInDocumentType): TradeInMediaItem | undefined => {
      return documentItems.find((item) => item.category === type)
    },
    [documentItems]
  )

  // Calculate completion stats
  const stats = useMemo(() => {
    const requiredSlots = DOCUMENT_SLOT_CONFIGS.filter((c) => c.required)
    const requiredComplete = requiredSlots.filter((config) => {
      return documentItems.some((item) => item.category === config.type)
    }).length
    const requiredTotal = requiredSlots.length

    const totalComplete = documentItems.length
    const totalSlots = DOCUMENT_SLOT_CONFIGS.length

    const isComplete = requiredTotal === 0 || requiredComplete >= requiredTotal

    return {
      requiredComplete,
      requiredTotal,
      totalComplete,
      totalSlots,
      isComplete,
    }
  }, [documentItems])

  // Upload document with type
  const uploadDocument = useCallback(
    async (file: File, documentType: TradeInDocumentType): Promise<void> => {
      try {
        // Check if slot is already filled
        const existing = getDocumentByType(documentType)
        if (existing) {
          // Delete existing document first (replace behavior)
          await deleteMutation.mutateAsync({ tradeInId, mediaId: existing.id })
        }

        // Upload new document with category set to the document type
        await uploadMutation.mutateAsync({
          tradeInId,
          file,
          category: documentType as TradeInMediaCategory,
        })

        const slotConfig = DOCUMENT_SLOT_CONFIGS.find((c) => c.type === documentType)
        toast.success(`${slotConfig?.label || 'Document'} uploaded`)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Upload failed'
        toast.error(message)
        throw error
      }
    },
    [tradeInId, getDocumentByType, uploadMutation, deleteMutation]
  )

  // Delete document
  const deleteDocument = useCallback(
    async (mediaItem: TradeInMediaItem): Promise<void> => {
      try {
        await deleteMutation.mutateAsync({ tradeInId, mediaId: mediaItem.id })
        toast.success('Document deleted')
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Delete failed'
        toast.error(message)
        throw error
      }
    },
    [tradeInId, deleteMutation]
  )

  return {
    documentItems,
    mediaItems,
    isLoading,
    uploadDocument,
    deleteDocument,
    getDocumentByType,
    stats,
  }
}
