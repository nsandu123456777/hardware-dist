import { format, parseISO } from 'date-fns'
import { Clock, Calendar, Tag, DollarSign, FileText, Image, Car, RefreshCw } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useVehicleMedia } from '@/hooks/api/useVehicleMedia'
import { useVehicleTestDrives } from '@/hooks/api/useTestDrives'
import type { Vehicle } from '@/types/vehicle'
import type { TestDrive } from '@/types/test-drive'
import type { VehicleMediaItem } from '@/hooks/api/useVehicleMedia'

interface ActivityTabProps {
  vehicle: Vehicle
}

interface ActivityItem {
  id: string
  type: 'created' | 'status_change' | 'price_change' | 'media_added' | 'test_drive' | 'sold'
  title: string
  description?: string
  timestamp: string
  icon: React.ElementType
  iconColor?: string
}

/**
 * Build activity items from vehicle data and related entities
 */
function buildActivityItems(vehicle: Vehicle, mediaItems: VehicleMediaItem[], testDrives: TestDrive[]): ActivityItem[] {
  const items: ActivityItem[] = []

  // Vehicle created
  items.push({
    id: `created-${vehicle.id}`,
    type: 'created',
    title: 'Vehicle added to inventory',
    description: `Stock #${vehicle.stockNumber}`,
    timestamp: vehicle.createdAt,
    icon: Car,
    iconColor: 'text-blue-500',
  })

  // Arrival date
  if (vehicle.arrivalDate && vehicle.arrivalDate !== vehicle.createdAt) {
    items.push({
      id: `arrived-${vehicle.id}`,
      type: 'status_change',
      title: 'Vehicle arrived',
      timestamp: vehicle.arrivalDate,
      icon: Calendar,
      iconColor: 'text-green-500',
    })
  }

  // Purchase date
  if (vehicle.purchaseDate) {
    items.push({
      id: `purchased-${vehicle.id}`,
      type: 'status_change',
      title: 'Vehicle purchased',
      timestamp: vehicle.purchaseDate,
      icon: DollarSign,
      iconColor: 'text-green-600',
    })
  }

  // Sold date
  if (vehicle.soldDate) {
    items.push({
      id: `sold-${vehicle.id}`,
      type: 'sold',
      title: 'Vehicle sold',
      timestamp: vehicle.soldDate,
      icon: Tag,
      iconColor: 'text-primary',
    })
  }

  // Media uploads (first few)
  const recentMedia = mediaItems.slice(0, 5)
  recentMedia.forEach((media) => {
    items.push({
      id: `media-${media.id}`,
      type: 'media_added',
      title: media.type === 'PHOTO' ? 'Photo added' : media.type === 'DOCUMENT' ? 'Document added' : 'Media added',
      description: media.filename,
      timestamp: media.createdAt,
      icon: media.type === 'DOCUMENT' ? FileText : Image,
      iconColor: 'text-purple-500',
    })
  })

  // Test drives
  testDrives.forEach((testDrive) => {
    items.push({
      id: `test-drive-${testDrive.id}`,
      type: 'test_drive',
      title:
        testDrive.status === 'COMPLETED'
          ? 'Test drive completed'
          : testDrive.status === 'NO_SHOW'
            ? 'Test drive no-show'
            : testDrive.status === 'CANCELLED'
              ? 'Test drive cancelled'
              : 'Test drive scheduled',
      description: testDrive.guestName,
      timestamp: testDrive.startTime,
      icon: Car,
      iconColor:
        testDrive.status === 'COMPLETED'
          ? 'text-green-500'
          : testDrive.status === 'NO_SHOW' || testDrive.status === 'CANCELLED'
            ? 'text-red-500'
            : 'text-blue-500',
    })
  })

  // Sort by timestamp descending (most recent first)
  return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
}

/**
 * ActivityTab
 *
 * Displays a timeline of activity for this vehicle including:
 * - Creation date
 * - Status changes
 * - Media uploads
 * - Test drives
 * - Sale date
 */
export function ActivityTab({ vehicle }: ActivityTabProps) {
  const { data: mediaItems = [] } = useVehicleMedia(vehicle.id)
  const { data: testDrives = [] } = useVehicleTestDrives(vehicle.id)

  const activityItems = buildActivityItems(vehicle, mediaItems, testDrives)

  if (activityItems.length === 0) {
    return (
      <div className="p-6 text-center py-12">
        <RefreshCw className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
        <h3 className="text-sm font-medium mb-1">No Activity</h3>
        <p className="text-xs text-muted-foreground">Activity will appear here as changes are made to this vehicle.</p>
      </div>
    )
  }

  return (
    <div className="p-6">
      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Activity Timeline</h3>

      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-[11px] top-2 bottom-2 w-px bg-border" />

        {/* Activity items */}
        <div className="space-y-4">
          {activityItems.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.id} className="relative flex gap-3">
                {/* Icon */}
                <div
                  className={cn(
                    'relative z-10 flex h-6 w-6 items-center justify-center rounded-full bg-background border',
                    item.iconColor
                  )}
                >
                  <Icon className="h-3 w-3" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 pt-0.5">
                  <p className="text-sm font-medium">{item.title}</p>
                  {item.description && <p className="text-xs text-muted-foreground truncate">{item.description}</p>}
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {format(parseISO(item.timestamp), 'MMM d, yyyy · h:mm a')}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
