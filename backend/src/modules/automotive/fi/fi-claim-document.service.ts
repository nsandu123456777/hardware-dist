import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { NotFoundError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { canAccessBranch } from '../../../utils/branchAccess.js'
import {
  getUploadUrl,
  getFileUrl,
  deleteFile,
  fileExists,
  isStorageConfigured,
} from '../../../services/storage.service.js'
import type {
  UploadDocumentUrlInput,
  ConfirmDocumentUploadInput,
  UpdateDocumentInput,
  ReorderDocumentsInput,
} from './fi-claim-document.schema.js'
import type { FIClaimDocumentResponse } from './fi-claim-v2.types.js'
import { FIClaimStatus } from '../../../generated/prisma/client.js'

async function toDocumentResponse(item: any): Promise<FIClaimDocumentResponse> {
  // Generate signed URL for the stored key
  const signedUrl = await getFileUrl(item.storageKey)
  const signedThumbnailUrl = item.thumbnailKey ? await getFileUrl(item.thumbnailKey) : null

  return {
    id: item.id,
    tenantId: item.tenantId,
    claimId: item.claimId,
    category: item.category,
    filename: item.filename,
    url: signedUrl,
    thumbnailUrl: signedThumbnailUrl,
    mimeType: item.mimeType,
    size: item.size,
    width: item.width,
    height: item.height,
    description: item.description,
    sortOrder: item.sortOrder,
    uploadedBy: item.uploadedBy,
    uploadedAt: item.uploadedAt.toISOString(),
  }
}

export class FIClaimDocumentService {
  // =========================================================================
  // Internal (authenticated) methods
  // =========================================================================

  async getUploadUrl(
    request: FastifyRequest,
    claimId: string,
    input: UploadDocumentUrlInput
  ): Promise<{
    uploadUrl: string
    key: string
    expiresIn: number
  }> {
    const tenantId = (request as any).tenant!.id

    if (!isStorageConfigured()) {
      throw new BadRequestError('File storage is not configured')
    }

    // Verify claim exists and user has access
    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Validate content type
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]
    if (!allowedTypes.includes(input.contentType)) {
      throw new BadRequestError(`Invalid file type: ${input.contentType}. Allowed: images, PDF, Word documents`)
    }

    // Generate upload URL with folder structure
    const folder = `fi-claims/${tenantId}/${claimId}`
    const result = await getUploadUrl(input.filename, input.contentType, folder, 'internal')

    return {
      uploadUrl: result.uploadUrl,
      key: result.key,
      expiresIn: result.expiresIn,
    }
  }

  async confirmUpload(
    request: FastifyRequest,
    claimId: string,
    input: ConfirmDocumentUploadInput
  ): Promise<FIClaimDocumentResponse> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user?.id

    // Verify claim exists
    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Verify file was uploaded
    const exists = await fileExists(input.key)
    if (!exists) {
      throw new BadRequestError('File not found. Please upload the file first.')
    }

    // Get next sort order
    const maxSortOrder = await prisma.fIClaimDocument.aggregate({
      where: { claimId, deletedAt: null },
      _max: { sortOrder: true },
    })
    const sortOrder = (maxSortOrder._max.sortOrder ?? -1) + 1

    // Create document record
    const document = await prisma.fIClaimDocument.create({
      data: {
        tenantId,
        claimId,
        category: input.category,
        filename: input.filename,
        storageKey: input.key,
        mimeType: input.contentType,
        size: input.size,
        width: input.width ?? null,
        height: input.height ?? null,
        description: input.description ?? null,
        sortOrder,
        uploadedBy: userId,
      },
    })

    return toDocumentResponse(document)
  }

  async listByClaimId(request: FastifyRequest, claimId: string, category?: string): Promise<FIClaimDocumentResponse[]> {
    const tenantId = (request as any).tenant!.id

    // Verify claim exists
    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    const where: any = { claimId, deletedAt: null }
    if (category) {
      where.category = category
    }

    const items = await prisma.fIClaimDocument.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
    })

    return Promise.all(items.map(toDocumentResponse))
  }

  async delete(request: FastifyRequest, claimId: string, documentId: string): Promise<void> {
    const tenantId = (request as any).tenant!.id

    // Verify claim exists
    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Find document
    const document = await prisma.fIClaimDocument.findFirst({
      where: { id: documentId, claimId, deletedAt: null },
    })
    if (!document) {
      throw new NotFoundError('Document not found')
    }

    // Soft delete in database
    await prisma.fIClaimDocument.update({
      where: { id: documentId },
      data: { deletedAt: new Date() },
    })

    // Delete from storage (fire and forget)
    try {
      if (document.storageKey) {
        await deleteFile(document.storageKey)
      }
      if (document.thumbnailKey) {
        await deleteFile(document.thumbnailKey)
      }
    } catch (error) {
      console.error('Failed to delete file from storage:', error)
    }
  }

  async updateMetadata(
    request: FastifyRequest,
    claimId: string,
    documentId: string,
    input: UpdateDocumentInput
  ): Promise<FIClaimDocumentResponse> {
    const tenantId = (request as any).tenant!.id

    // Verify claim exists
    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Find document
    const document = await prisma.fIClaimDocument.findFirst({
      where: { id: documentId, claimId, deletedAt: null },
    })
    if (!document) {
      throw new NotFoundError('Document not found')
    }

    const updated = await prisma.fIClaimDocument.update({
      where: { id: documentId },
      data: {
        category: input.category,
        description: input.description,
      },
    })

    return toDocumentResponse(updated)
  }

  async reorder(request: FastifyRequest, claimId: string, input: ReorderDocumentsInput): Promise<void> {
    const tenantId = (request as any).tenant!.id

    // Verify claim exists
    const claim = await prisma.fIClaim.findFirst({
      where: { id: claimId, tenantId, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    if (!canAccessBranch(request, claim.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Update sort orders in a transaction
    await prisma.$transaction(
      input.documentIds.map((id, index) =>
        prisma.fIClaimDocument.updateMany({
          where: { id, claimId, deletedAt: null },
          data: { sortOrder: index },
        })
      )
    )
  }

  // =========================================================================
  // Public (unauthenticated) methods
  // =========================================================================

  async getPublicUploadUrl(
    claimToken: string,
    input: UploadDocumentUrlInput
  ): Promise<{
    uploadUrl: string
    key: string
    expiresIn: number
  }> {
    if (!isStorageConfigured()) {
      throw new BadRequestError('File storage is not configured')
    }

    // Find claim by token
    const claim = await prisma.fIClaim.findFirst({
      where: { claimToken, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    // Only allow uploads for draft claims
    if (claim.status !== FIClaimStatus.DRAFT) {
      throw new BadRequestError('Cannot upload documents to this claim')
    }

    // Validate content type (more restrictive for public uploads)
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    if (!allowedTypes.includes(input.contentType)) {
      throw new BadRequestError(
        `Invalid file type: ${input.contentType}. Allowed: JPEG, PNG, WebP images, and PDF documents`
      )
    }

    // Generate upload URL
    const folder = `fi-claims/${claim.tenantId}/${claim.id}`
    const result = await getUploadUrl(input.filename, input.contentType, folder, 'external')

    return {
      uploadUrl: result.uploadUrl,
      key: result.key,
      expiresIn: result.expiresIn,
    }
  }

  async confirmPublicUpload(claimToken: string, input: ConfirmDocumentUploadInput): Promise<FIClaimDocumentResponse> {
    // Find claim by token
    const claim = await prisma.fIClaim.findFirst({
      where: { claimToken, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    // Only allow uploads for draft claims
    if (claim.status !== FIClaimStatus.DRAFT) {
      throw new BadRequestError('Cannot upload documents to this claim')
    }

    // Verify file was uploaded
    const exists = await fileExists(input.key)
    if (!exists) {
      throw new BadRequestError('File not found. Please upload the file first.')
    }

    // Get next sort order
    const maxSortOrder = await prisma.fIClaimDocument.aggregate({
      where: { claimId: claim.id, deletedAt: null },
      _max: { sortOrder: true },
    })
    const sortOrder = (maxSortOrder._max.sortOrder ?? -1) + 1

    // Create document record (uploadedBy is null for public uploads)
    const document = await prisma.fIClaimDocument.create({
      data: {
        tenantId: claim.tenantId,
        claimId: claim.id,
        category: input.category,
        filename: input.filename,
        storageKey: input.key,
        mimeType: input.contentType,
        size: input.size,
        width: input.width ?? null,
        height: input.height ?? null,
        description: input.description ?? null,
        sortOrder,
        uploadedBy: null, // Public upload
      },
    })

    return toDocumentResponse(document)
  }

  async listByClaimToken(claimToken: string): Promise<FIClaimDocumentResponse[]> {
    // Find claim by token
    const claim = await prisma.fIClaim.findFirst({
      where: { claimToken, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    const items = await prisma.fIClaimDocument.findMany({
      where: { claimId: claim.id, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    })

    return Promise.all(items.map(toDocumentResponse))
  }

  async deletePublicDocument(claimToken: string, documentId: string): Promise<void> {
    // Find claim by token
    const claim = await prisma.fIClaim.findFirst({
      where: { claimToken, deletedAt: null },
    })
    if (!claim) {
      throw new NotFoundError('Claim not found')
    }

    // Only allow deletion for draft claims
    if (claim.status !== FIClaimStatus.DRAFT) {
      throw new BadRequestError('Cannot modify documents on this claim')
    }

    // Find document
    const document = await prisma.fIClaimDocument.findFirst({
      where: { id: documentId, claimId: claim.id, deletedAt: null },
    })
    if (!document) {
      throw new NotFoundError('Document not found')
    }

    // Soft delete in database
    await prisma.fIClaimDocument.update({
      where: { id: documentId },
      data: { deletedAt: new Date() },
    })

    // Delete from storage
    try {
      if (document.storageKey) {
        await deleteFile(document.storageKey)
      }
    } catch (error) {
      console.error('Failed to delete file from storage:', error)
    }
  }
}
