import { VehicleMediaGallery } from '@/components/vehicles/VehicleMediaGallery'

interface GalleryTabProps {
  vehicleId: string
}

/**
 * GalleryTab
 *
 * Displays the full vehicle media gallery with upload functionality.
 * Wraps the existing VehicleMediaGallery component which includes:
 * - Drag & drop upload zone
 * - Sortable gallery grid
 * - Lightbox viewer
 * - Set primary image
 * - Delete media
 */
export function GalleryTab({ vehicleId }: GalleryTabProps) {
  return (
    <div className="p-6">
      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Photos & Media</h3>
      <VehicleMediaGallery vehicleId={vehicleId} />
    </div>
  )
}
