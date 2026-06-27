import { TradeInMediaGallery } from '@/components/trade-ins/TradeInMediaGallery'

interface GalleryTabProps {
  tradeInId: string
}

/**
 * GalleryTab
 *
 * View-only display of trade-in photos (no documents).
 * Photos are uploaded from the workflow form (AppraisalStage), this tab is for viewing.
 * Includes:
 * - Category filtering (Exterior, Interior, Damage)
 * - Lightbox viewer
 *
 * Note: Upload, reorder, delete, and set primary are disabled in view-only mode.
 * Documents are shown in the separate Documents tab.
 */
export function GalleryTab({ tradeInId }: GalleryTabProps) {
  return (
    <div className="p-6">
      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Photos</h3>
      <TradeInMediaGallery tradeInId={tradeInId} viewOnly photosOnly />
    </div>
  )
}
