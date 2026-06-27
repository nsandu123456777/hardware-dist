import type { VehicleMediaType } from '../../../generated/prisma/client.js'

export interface VehicleMediaItemResponse {
  id: string
  vehicleId: string
  type: VehicleMediaType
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
  duration: number | null
  createdAt: string
}
