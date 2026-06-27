/**
 * DocumentSlotsGrid Component
 *
 * Displays a list of document upload slots for trade-in compliance documents.
 * Used in the Finance stage of the workflow.
 */

import { useMemo, useCallback } from 'react'
import { FileText, CheckCircle, AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { DocumentSlot } from './DocumentSlot'
import { DOCUMENT_SLOT_CONFIGS, type TradeInDocumentType } from '@/types/trade-in-media'
import type { TradeInMediaItem } from '@/types/trade-in'

interface DocumentSlotsGridProps {
  mediaItems: TradeInMediaItem[]
  onUpload: (file: File, documentType: TradeInDocumentType) => Promise<void>
  onDelete: (mediaItem: TradeInMediaItem) => Promise<void>
  disabled?: boolean
  /** Only show specific document types */
  documentTypes?: TradeInDocumentType[]
  /** Show only finance-related documents */
  financeOnly?: boolean
}

/** Finance-related document types for the Finance stage */
const FINANCE_DOCUMENT_TYPES: TradeInDocumentType[] = [
  'finance_clearance_letter',
  'settlement_letter',
  'roadworthy_certificate',
  'natis_document',
  'registration_document',
]

export function DocumentSlotsGrid({
  mediaItems,
  onUpload,
  onDelete,
  disabled = false,
  documentTypes,
  financeOnly = false,
}: DocumentSlotsGridProps) {
  // Determine which document types to show
  const activeConfigs = useMemo(() => {
    if (documentTypes) {
      return DOCUMENT_SLOT_CONFIGS.filter((c) => documentTypes.includes(c.type))
    }
    if (financeOnly) {
      return DOCUMENT_SLOT_CONFIGS.filter((c) => FINANCE_DOCUMENT_TYPES.includes(c.type))
    }
    return DOCUMENT_SLOT_CONFIGS
  }, [documentTypes, financeOnly])

  // Map media items to document types
  const mediaByDocumentType = useMemo(() => {
    const map = new Map<string, TradeInMediaItem>()
    mediaItems.forEach((item) => {
      if (item.category) {
        map.set(item.category, item)
      }
    })
    return map
  }, [mediaItems])

  // Calculate completion stats
  const completionStats = useMemo(() => {
    const requiredSlots = activeConfigs.filter((c) => c.required)
    const uploadedRequired = requiredSlots.filter((c) => mediaByDocumentType.has(c.type)).length
    const totalRequired = requiredSlots.length

    const totalUploaded = activeConfigs.filter((c) => mediaByDocumentType.has(c.type)).length

    return {
      requiredComplete: uploadedRequired,
      requiredTotal: totalRequired,
      totalComplete: totalUploaded,
      totalSlots: activeConfigs.length,
      isComplete: totalRequired === 0 || uploadedRequired >= totalRequired,
    }
  }, [activeConfigs, mediaByDocumentType])

  const handleUpload = useCallback(
    async (file: File, documentType: TradeInDocumentType) => {
      await onUpload(file, documentType)
    },
    [onUpload]
  )

  const handleDelete = useCallback(
    async (mediaItem: TradeInMediaItem) => {
      await onDelete(mediaItem)
    },
    [onDelete]
  )

  return (
    <div className="space-y-4">
      {/* Progress Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">
            {completionStats.totalComplete} of {completionStats.totalSlots} documents
          </span>
          {completionStats.isComplete ? (
            <Badge variant="outline" className="text-green-600 border-green-600">
              <CheckCircle className="h-3 w-3 mr-1" />
              {completionStats.requiredTotal > 0 ? 'Complete' : 'Optional'}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-amber-600 border-amber-600">
              <AlertTriangle className="h-3 w-3 mr-1" />
              {completionStats.requiredTotal - completionStats.requiredComplete} required
            </Badge>
          )}
        </div>
      </div>

      {/* Document Slots */}
      <div className="space-y-3">
        {activeConfigs.map((config) => (
          <DocumentSlot
            key={config.type}
            config={config}
            mediaItem={mediaByDocumentType.get(config.type)}
            onUpload={handleUpload}
            onDelete={handleDelete}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  )
}
