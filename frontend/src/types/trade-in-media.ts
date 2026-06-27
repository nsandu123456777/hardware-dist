/**
 * Trade-In Media Types
 *
 * Defines photo types for vehicle appraisal and document types for compliance.
 * These map to the `category` field in TradeInMediaItem for structured organization.
 */

/**
 * Photo types for vehicle appraisal
 * Based on industry standards for trade-in documentation
 */
export type TradeInPhotoType =
  // Four corners (required) - 45° angle shots
  | 'front_left'
  | 'front_right'
  | 'rear_left'
  | 'rear_right'
  // Identity/Verification (required)
  | 'vin_plate'
  | 'odometer'
  // Interior overview
  | 'dashboard'
  | 'interior_front'
  | 'interior_rear'
  // Exterior direct views
  | 'front_direct'
  | 'rear_direct'
  | 'driver_side'
  | 'passenger_side'
  // Additional
  | 'engine_bay'
  | 'cargo'
  // Damage (unlimited)
  | 'damage'
  // Tires
  | 'tire_front_left'
  | 'tire_front_right'
  | 'tire_rear_left'
  | 'tire_rear_right'

/**
 * Document types for compliance tracking
 */
export type TradeInDocumentType =
  | 'roadworthy_certificate'
  | 'finance_clearance_letter'
  | 'natis_document'
  | 'registration_document'
  | 'service_history'
  | 'purchase_agreement'
  | 'settlement_letter'
  | 'other'

/**
 * Combined media type (used in category field)
 */
export type TradeInMediaTypeExtended = TradeInPhotoType | TradeInDocumentType

/**
 * Photo slot configuration
 */
export interface PhotoSlotConfig {
  type: TradeInPhotoType
  label: string
  description: string
  required: boolean
  group: 'corners' | 'identity' | 'interior' | 'exterior' | 'damage' | 'tires'
  allowMultiple?: boolean
}

/**
 * Document slot configuration
 */
export interface DocumentSlotConfig {
  type: TradeInDocumentType
  label: string
  description: string
  required: boolean
  hasExpiry?: boolean
  expiryLabel?: string
}

/**
 * Photo slot configurations
 * Organized by industry-standard appraisal requirements
 */
export const PHOTO_SLOT_CONFIGS: PhotoSlotConfig[] = [
  // Four corners - required for all appraisals
  {
    type: 'front_left',
    label: 'Front Left',
    description: 'Front left corner at 45° angle',
    required: true,
    group: 'corners',
  },
  {
    type: 'front_right',
    label: 'Front Right',
    description: 'Front right corner at 45° angle',
    required: true,
    group: 'corners',
  },
  {
    type: 'rear_left',
    label: 'Rear Left',
    description: 'Rear left corner at 45° angle',
    required: true,
    group: 'corners',
  },
  {
    type: 'rear_right',
    label: 'Rear Right',
    description: 'Rear right corner at 45° angle',
    required: true,
    group: 'corners',
  },
  // Identity - required for verification
  {
    type: 'vin_plate',
    label: 'VIN Plate',
    description: 'VIN plate through windshield or door jamb',
    required: true,
    group: 'identity',
  },
  {
    type: 'odometer',
    label: 'Odometer',
    description: 'Clear shot of odometer reading',
    required: true,
    group: 'identity',
  },
  // Interior
  {
    type: 'dashboard',
    label: 'Dashboard',
    description: 'Full dashboard and instrument cluster',
    required: false,
    group: 'interior',
  },
  {
    type: 'interior_front',
    label: 'Front Seats',
    description: 'Driver and passenger seats',
    required: false,
    group: 'interior',
  },
  {
    type: 'interior_rear',
    label: 'Rear Seats',
    description: 'Rear passenger area',
    required: false,
    group: 'interior',
  },
  {
    type: 'cargo',
    label: 'Cargo/Boot',
    description: 'Cargo area or boot space',
    required: false,
    group: 'interior',
  },
  // Exterior direct views
  {
    type: 'front_direct',
    label: 'Front View',
    description: 'Direct front view',
    required: false,
    group: 'exterior',
  },
  {
    type: 'rear_direct',
    label: 'Rear View',
    description: 'Direct rear view',
    required: false,
    group: 'exterior',
  },
  {
    type: 'driver_side',
    label: 'Driver Side',
    description: 'Full driver side profile',
    required: false,
    group: 'exterior',
  },
  {
    type: 'passenger_side',
    label: 'Passenger Side',
    description: 'Full passenger side profile',
    required: false,
    group: 'exterior',
  },
  {
    type: 'engine_bay',
    label: 'Engine Bay',
    description: 'Under the hood/bonnet',
    required: false,
    group: 'exterior',
  },
  // Tires
  {
    type: 'tire_front_left',
    label: 'FL Tire',
    description: 'Front left tire tread',
    required: false,
    group: 'tires',
  },
  {
    type: 'tire_front_right',
    label: 'FR Tire',
    description: 'Front right tire tread',
    required: false,
    group: 'tires',
  },
  {
    type: 'tire_rear_left',
    label: 'RL Tire',
    description: 'Rear left tire tread',
    required: false,
    group: 'tires',
  },
  {
    type: 'tire_rear_right',
    label: 'RR Tire',
    description: 'Rear right tire tread',
    required: false,
    group: 'tires',
  },
  // Damage - allows multiple
  {
    type: 'damage',
    label: 'Damage Photo',
    description: 'Document specific damage areas',
    required: false,
    group: 'damage',
    allowMultiple: true,
  },
]

/**
 * Document slot configurations
 */
export const DOCUMENT_SLOT_CONFIGS: DocumentSlotConfig[] = [
  {
    type: 'roadworthy_certificate',
    label: 'Roadworthy Certificate',
    description: 'Valid roadworthy/COF certificate',
    required: false,
    hasExpiry: true,
    expiryLabel: 'Valid until',
  },
  {
    type: 'finance_clearance_letter',
    label: 'Finance Clearance',
    description: 'Clearance letter from finance company',
    required: false,
  },
  {
    type: 'natis_document',
    label: 'NaTIS Document',
    description: 'Vehicle registration certificate',
    required: false,
  },
  {
    type: 'registration_document',
    label: 'Registration',
    description: 'Vehicle registration papers',
    required: false,
  },
  {
    type: 'service_history',
    label: 'Service History',
    description: 'Service book or maintenance records',
    required: false,
  },
  {
    type: 'purchase_agreement',
    label: 'Purchase Agreement',
    description: 'Signed trade-in purchase agreement',
    required: false,
  },
  {
    type: 'settlement_letter',
    label: 'Settlement Letter',
    description: 'Finance settlement confirmation',
    required: false,
  },
  {
    type: 'other',
    label: 'Other Document',
    description: 'Other supporting documents',
    required: false,
  },
]

/**
 * Get photo slots grouped by category
 */
export function getPhotoSlotsByGroup(): Record<PhotoSlotConfig['group'], PhotoSlotConfig[]> {
  return PHOTO_SLOT_CONFIGS.reduce(
    (acc, config) => {
      if (!acc[config.group]) {
        acc[config.group] = []
      }
      acc[config.group].push(config)
      return acc
    },
    {} as Record<PhotoSlotConfig['group'], PhotoSlotConfig[]>
  )
}

/**
 * Get required photo slots only
 */
export function getRequiredPhotoSlots(): PhotoSlotConfig[] {
  return PHOTO_SLOT_CONFIGS.filter((config) => config.required)
}

/**
 * Get photo slot config by type
 */
export function getPhotoSlotConfig(type: TradeInPhotoType): PhotoSlotConfig | undefined {
  return PHOTO_SLOT_CONFIGS.find((config) => config.type === type)
}

/**
 * Get document slot config by type
 */
export function getDocumentSlotConfig(type: TradeInDocumentType): DocumentSlotConfig | undefined {
  return DOCUMENT_SLOT_CONFIGS.find((config) => config.type === type)
}

/**
 * Group labels for display
 */
export const PHOTO_GROUP_LABELS: Record<PhotoSlotConfig['group'], string> = {
  corners: 'Four Corners',
  identity: 'Identity & Verification',
  interior: 'Interior',
  exterior: 'Exterior',
  damage: 'Damage Documentation',
  tires: 'Tires',
}
