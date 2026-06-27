import { z } from 'zod'
import { FIClaimDocumentCategory } from '../../../generated/prisma/client.js'

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return z.preprocess((val) => (val === '' ? null : val), base.optional().nullable())
}

// =========================================================================
// Upload URL Request
// =========================================================================

export const uploadDocumentUrlSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
  category: z.nativeEnum(FIClaimDocumentCategory),
})

// =========================================================================
// Confirm Upload
// =========================================================================

export const confirmDocumentUploadSchema = z.object({
  key: z.string().min(1),
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
  size: z.number().int().min(0),
  category: z.nativeEnum(FIClaimDocumentCategory),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  description: optionalString(500),
})

// =========================================================================
// Update Document Metadata
// =========================================================================

export const updateDocumentSchema = z.object({
  category: z.nativeEnum(FIClaimDocumentCategory).optional(),
  description: optionalString(500),
})

// =========================================================================
// Reorder Documents
// =========================================================================

export const reorderDocumentsSchema = z.object({
  documentIds: z.array(z.string().uuid()).min(1),
})

// =========================================================================
// List Documents Query
// =========================================================================

export const listDocumentsQuerySchema = z.object({
  category: z.nativeEnum(FIClaimDocumentCategory).optional(),
})

// =========================================================================
// Type Exports
// =========================================================================

export type UploadDocumentUrlInput = z.infer<typeof uploadDocumentUrlSchema>
export type ConfirmDocumentUploadInput = z.infer<typeof confirmDocumentUploadSchema>
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>
export type ReorderDocumentsInput = z.infer<typeof reorderDocumentsSchema>
export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>
