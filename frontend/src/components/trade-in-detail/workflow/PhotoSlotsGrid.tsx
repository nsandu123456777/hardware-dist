/**
 * PhotoSlotsGrid Component
 *
 * Displays a grid of photo upload slots organized by group.
 * Shows progress towards completion and handles uploads.
 */

import { useState, useMemo, useCallback } from 'react'
import { ChevronDown, ChevronUp, Camera, CheckCircle, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Lightbox } from '@/components/ui/lightbox'
import { PhotoSlot } from './PhotoSlot'
import {
  PHOTO_SLOT_CONFIGS,
  PHOTO_GROUP_LABELS,
  getPhotoSlotsByGroup,
  type PhotoSlotConfig,
  type TradeInPhotoType,
} from '@/types/trade-in-media'
import type { TradeInMediaItem } from '@/types/trade-in'

interface PhotoSlotsGridProps {
  /** Trade-in ID for uploads (unused currently, but kept for future use) */
  tradeInId?: string
  /** All media items for this trade-in */
  mediaItems: TradeInMediaItem[]
  /** Upload handler */
  onUpload: (file: File, photoType: TradeInPhotoType) => Promise<void>
  /** Delete handler */
  onDelete: (mediaItem: TradeInMediaItem) => Promise<void>
  /** Whether editing is disabled */
  disabled?: boolean
  /** Which groups to show (default: all) */
  groups?: Array<PhotoSlotConfig['group']>
  /** Compact mode shows only required slots */
  compactMode?: boolean
  /** Whether to show the damage section */
  showDamageSection?: boolean
  /** Has damage flag from trade-in */
  hasDamage?: boolean
}

export function PhotoSlotsGrid({
  mediaItems,
  onUpload,
  onDelete,
  disabled = false,
  groups,
  compactMode = false,
  showDamageSection = true,
  hasDamage = false,
}: PhotoSlotsGridProps) {
  // Group configs
  const slotsByGroup = useMemo(() => getPhotoSlotsByGroup(), [])

  // Filter groups if specified
  const activeGroups = useMemo(() => {
    const allGroups = Object.keys(slotsByGroup) as Array<PhotoSlotConfig['group']>
    if (groups) {
      return allGroups.filter((g) => groups.includes(g))
    }
    // In compact mode, only show corners and identity
    if (compactMode) {
      return ['corners', 'identity'] as Array<PhotoSlotConfig['group']>
    }
    return allGroups
  }, [slotsByGroup, groups, compactMode])

  // Map media items to photo types
  const mediaByPhotoType = useMemo(() => {
    const map = new Map<string, TradeInMediaItem>()
    mediaItems.forEach((item) => {
      if (item.category) {
        // For damage photos, we want to keep all of them
        if (item.category === 'damage') {
          // Use ID as key for damage photos to allow multiple
          map.set(`damage_${item.id}`, item)
        } else {
          map.set(item.category, item)
        }
      }
    })
    return map
  }, [mediaItems])

  // Get damage photos specifically
  const damagePhotos = useMemo(() => {
    return mediaItems.filter((item) => item.category === 'damage')
  }, [mediaItems])

  // Calculate completion stats
  const completionStats = useMemo(() => {
    const requiredSlots = PHOTO_SLOT_CONFIGS.filter((c) => c.required)
    const uploadedRequired = requiredSlots.filter((c) => mediaByPhotoType.has(c.type)).length
    const totalRequired = requiredSlots.length

    const totalSlots = PHOTO_SLOT_CONFIGS.filter((c) => c.type !== 'damage').length
    const totalUploaded = mediaItems.filter((m) => m.category && m.category !== 'damage').length

    return {
      requiredComplete: uploadedRequired,
      requiredTotal: totalRequired,
      totalComplete: totalUploaded,
      totalSlots,
      percentComplete: totalRequired > 0 ? Math.round((uploadedRequired / totalRequired) * 100) : 100,
      isComplete: uploadedRequired >= totalRequired,
    }
  }, [mediaByPhotoType, mediaItems])

  // Lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  const lightboxImages = useMemo(() => {
    return mediaItems
      .filter((item) => item.type === 'PHOTO')
      .map((item) => ({
        url: item.url,
        alt: item.category || item.filename,
        caption: item.caption || undefined,
      }))
  }, [mediaItems])

  const handleView = useCallback(
    (mediaItem: TradeInMediaItem) => {
      const index = mediaItems.findIndex((m) => m.id === mediaItem.id)
      if (index !== -1) {
        setLightboxIndex(index)
        setLightboxOpen(true)
      }
    },
    [mediaItems]
  )

  // Group expansion state
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => {
    // Start with corners and identity expanded
    return new Set(['corners', 'identity'])
  })

  const toggleGroup = useCallback((group: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(group)) {
        next.delete(group)
      } else {
        next.add(group)
      }
      return next
    })
  }, [])

  return (
    <div className="space-y-4">
      {/* Progress Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">
            {completionStats.requiredComplete} of {completionStats.requiredTotal} required photos
          </span>
          {completionStats.isComplete ? (
            <Badge variant="outline" className="text-green-600 border-green-600">
              <CheckCircle className="h-3 w-3 mr-1" />
              Complete
            </Badge>
          ) : (
            <Badge variant="outline" className="text-amber-600 border-amber-600">
              <AlertTriangle className="h-3 w-3 mr-1" />
              {completionStats.requiredTotal - completionStats.requiredComplete} needed
            </Badge>
          )}
        </div>

        {!compactMode && (
          <span className="text-xs text-muted-foreground">
            {completionStats.totalComplete} / {completionStats.totalSlots} total
          </span>
        )}
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={cn(
            'h-full transition-all duration-300',
            completionStats.isComplete ? 'bg-green-500' : 'bg-primary'
          )}
          style={{ width: `${completionStats.percentComplete}%` }}
        />
      </div>

      {/* Photo Groups */}
      <div className="space-y-3">
        {activeGroups
          .filter((group) => group !== 'damage') // Handle damage separately
          .map((group) => {
            const configs = slotsByGroup[group]
            if (!configs || configs.length === 0) return null

            const groupUploaded = configs.filter((c) => mediaByPhotoType.has(c.type)).length
            const groupRequired = configs.filter((c) => c.required).length
            const groupRequiredUploaded = configs.filter((c) => c.required && mediaByPhotoType.has(c.type)).length
            const isExpanded = expandedGroups.has(group)

            return (
              <Collapsible key={group} open={isExpanded} onOpenChange={() => toggleGroup(group)}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" className="w-full justify-between h-auto py-2 px-3 hover:bg-muted/50">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium uppercase tracking-wider">{PHOTO_GROUP_LABELS[group]}</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {groupUploaded}/{configs.length}
                      </Badge>
                      {groupRequired > 0 && groupRequiredUploaded < groupRequired && (
                        <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-600">
                          {groupRequired - groupRequiredUploaded} required
                        </Badge>
                      )}
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </CollapsibleTrigger>

                <CollapsibleContent className="pt-3">
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {configs.map((config) => (
                      <PhotoSlot
                        key={config.type}
                        config={config}
                        mediaItem={mediaByPhotoType.get(config.type)}
                        onUpload={onUpload}
                        onDelete={onDelete}
                        onView={handleView}
                        disabled={disabled}
                        compact
                      />
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )
          })}

        {/* Damage Photos Section */}
        {showDamageSection && hasDamage && (
          <DamagePhotosSection
            damagePhotos={damagePhotos}
            onUpload={onUpload}
            onDelete={onDelete}
            onView={handleView}
            disabled={disabled}
          />
        )}
      </div>

      {/* Lightbox */}
      <Lightbox
        images={lightboxImages}
        initialIndex={lightboxIndex}
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  )
}

/**
 * Damage Photos Section
 * Allows unlimited damage photo uploads
 */
interface DamagePhotosSectionProps {
  damagePhotos: TradeInMediaItem[]
  onUpload: (file: File, photoType: TradeInPhotoType) => Promise<void>
  onDelete: (mediaItem: TradeInMediaItem) => Promise<void>
  onView: (mediaItem: TradeInMediaItem) => void
  disabled?: boolean
}

function DamagePhotosSection({ damagePhotos, onUpload, onDelete, onView, disabled }: DamagePhotosSectionProps) {
  const [isExpanded, setIsExpanded] = useState(true)

  const damageConfig: PhotoSlotConfig = {
    type: 'damage',
    label: 'Damage Photo',
    description: 'Document specific damage',
    required: false,
    group: 'damage',
    allowMultiple: true,
  }

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="w-full justify-between h-auto py-2 px-3 hover:bg-muted/50">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-destructive">
              {PHOTO_GROUP_LABELS.damage}
            </span>
            <Badge variant="secondary" className="text-[10px]">
              {damagePhotos.length} photos
            </Badge>
            {damagePhotos.length === 0 && (
              <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-600">
                Recommended
              </Badge>
            )}
          </div>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>
      </CollapsibleTrigger>

      <CollapsibleContent className="pt-3">
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {/* Existing damage photos */}
          {damagePhotos.map((photo) => (
            <PhotoSlot
              key={photo.id}
              config={damageConfig}
              mediaItem={photo}
              onUpload={onUpload}
              onDelete={onDelete}
              onView={onView}
              disabled={disabled}
              compact
            />
          ))}

          {/* Add more damage photos slot */}
          {!disabled && (
            <PhotoSlot
              config={{
                ...damageConfig,
                label: 'Add Damage',
                description: 'Add another damage photo',
              }}
              onUpload={onUpload}
              onDelete={onDelete}
              onView={onView}
              disabled={disabled}
              compact
            />
          )}
        </div>

        <p className="text-xs text-muted-foreground mt-2">
          <AlertTriangle className="h-3 w-3 inline mr-1" />
          Take at least 3 photos per damage area from different angles
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}
