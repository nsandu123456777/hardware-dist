import { z } from 'zod'

/**
 * Trade-in media category values
 * - Base categories: exterior, interior, damage, documents
 * - Extended photo types: specific photo slots for appraisal
 * - Document types: compliance documents
 */
const mediaCategoryEnum = z.enum([
  // Base categories (legacy)
  'exterior',
  'interior',
  'damage',
  'documents',
  // Extended photo types (appraisal slots)
  'front_left',
  'front_right',
  'rear_left',
  'rear_right',
  'vin_plate',
  'odometer',
  'dashboard',
  'interior_front',
  'interior_rear',
  'front_direct',
  'rear_direct',
  'driver_side',
  'passenger_side',
  'engine_bay',
  'cargo',
  'tire_front_left',
  'tire_front_right',
  'tire_rear_left',
  'tire_rear_right',
  // Document types
  'roadworthy_certificate',
  'finance_clearance_letter',
  'natis_document',
  'registration_document',
  'service_history',
  'purchase_agreement',
  'settlement_letter',
  'other',
])

// Schema for requesting a signed upload URL
export const uploadUrlSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
  category: mediaCategoryEnum.optional(),
})

// Schema for confirming upload after file is uploaded to signed URL
export const confirmUploadSchema = z.object({
  key: z.string().min(1),
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
  size: z.number().int().min(0),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  caption: z.string().max(500).optional(),
  altText: z.string().max(200).optional(),
  category: mediaCategoryEnum.optional(),
})

export const reorderMediaSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      sortOrder: z.number().int().min(0),
    })
  ),
})

export const setPrimarySchema = z.object({
  mediaId: z.string().uuid(),
})

export const updateMediaSchema = z.object({
  caption: z.string().max(500).optional().nullable(),
  altText: z.string().max(200).optional().nullable(),
  category: mediaCategoryEnum.optional(),
})

export type UploadUrlInput = z.infer<typeof uploadUrlSchema>
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>
export type ReorderMediaInput = z.infer<typeof reorderMediaSchema>
export type SetPrimaryInput = z.infer<typeof setPrimarySchema>
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>
