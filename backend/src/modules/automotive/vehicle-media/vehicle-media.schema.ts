import { z } from 'zod'

// Schema for requesting a signed upload URL
export const uploadUrlSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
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
})

export type UploadUrlInput = z.infer<typeof uploadUrlSchema>
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>
export type ReorderMediaInput = z.infer<typeof reorderMediaSchema>
export type SetPrimaryInput = z.infer<typeof setPrimarySchema>
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>
