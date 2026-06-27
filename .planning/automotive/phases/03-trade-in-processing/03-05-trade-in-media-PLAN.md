# PLAN: 03-05 Trade-In Media Capture

**Phase:** 3 - Trade-In Processing
**Plan:** 5 of 6
**Requirements:** AUTO-08.6

## Overview

Implement media upload for trade-ins to document condition and damage. Follows the same signed URL pattern as vehicle media.

## Reusable Patterns (from REUSABLE_PATTERNS_RESEARCH.md)

- **Signed URL upload**: EXACTLY follow vehicle-media pattern (CRITICAL - do NOT use multipart)
- **VehicleMediaService**: Copy entire pattern for TradeInMediaService
- **Media schema**: Copy vehicle-media.schema.ts patterns
- **useVehicleMedia hooks**: Copy for useTradeInMedia

## Success Criteria

1. POST /trade-ins/:id/media/upload-url - Get signed upload URL
2. POST /trade-ins/:id/media/confirm - Confirm upload after file uploaded
3. GET /trade-ins/:id/media - List media items
4. DELETE /trade-ins/:id/media/:mediaId - Delete media item
5. PATCH /trade-ins/:id/media/reorder - Reorder media
6. PATCH /trade-ins/:id/media/:mediaId/primary - Set primary photo
7. Category field supports: exterior, interior, damage, documents

## Tasks

### Task 1: Create Trade-In Media Schema

**File:** `backend/src/modules/automotive/trade-in-media/trade-in-media.schema.ts`

**Action:** Copy from vehicle-media.schema.ts with category field:

```typescript
import { z } from 'zod';

// Schema for requesting a signed upload URL
export const uploadUrlSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
  category: z.enum(['exterior', 'interior', 'damage', 'documents']).optional(),
});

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
  category: z.enum(['exterior', 'interior', 'damage', 'documents']).optional(),
});

export const reorderMediaSchema = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    sortOrder: z.number().int().min(0),
  })),
});

export const updateMediaSchema = z.object({
  caption: z.string().max(500).optional().nullable(),
  altText: z.string().max(200).optional().nullable(),
  category: z.enum(['exterior', 'interior', 'damage', 'documents']).optional(),
});

export type UploadUrlInput = z.infer<typeof uploadUrlSchema>;
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>;
export type ReorderMediaInput = z.infer<typeof reorderMediaSchema>;
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;
```

**Verification:** Schemas compile, include category field

### Task 2: Create Trade-In Media Service

**File:** `backend/src/modules/automotive/trade-in-media/trade-in-media.service.ts`

**Action:** Copy vehicle-media.service.ts pattern EXACTLY:

```typescript
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../../config/index.js';
import { NotFoundError, BadRequestError } from '../../../utils/errors.js';
import {
  getUploadUrl,
  getFileUrl,
  deleteFile,
  fileExists,
  isStorageConfigured,
} from '../../../services/storage.service.js';
import type {
  ReorderMediaInput,
  UpdateMediaInput,
  UploadUrlInput,
  ConfirmUploadInput,
} from './trade-in-media.schema.js';

interface MediaItemResponse {
  id: string;
  tradeInId: string;
  type: string;
  filename: string;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  size: number;
  sortOrder: number;
  isPrimary: boolean;
  caption: string | null;
  altText: string | null;
  category: string | null;
  width: number | null;
  height: number | null;
  createdAt: string;
}

async function toMediaItemResponse(item: any): Promise<MediaItemResponse> {
  // Generate signed URL for the stored key
  const signedUrl = await getFileUrl(item.url);
  const signedThumbnailUrl = item.thumbnailUrl ? await getFileUrl(item.thumbnailUrl) : null;

  return {
    id: item.id,
    tradeInId: item.tradeInId,
    type: item.type,
    filename: item.filename,
    url: signedUrl,
    thumbnailUrl: signedThumbnailUrl,
    mimeType: item.mimeType,
    size: item.size,
    sortOrder: item.sortOrder,
    isPrimary: item.isPrimary,
    caption: item.caption,
    altText: item.altText,
    category: item.category,
    width: item.width,
    height: item.height,
    createdAt: item.createdAt.toISOString(),
  };
}

export class TradeInMediaService {
  /**
   * Get signed upload URL for trade-in media
   * FOLLOWS EXACT PATTERN FROM vehicle-media.service.ts
   */
  async getUploadUrl(
    request: FastifyRequest,
    tradeInId: string,
    input: UploadUrlInput
  ): Promise<{
    uploadUrl: string;
    key: string;
    expiresIn: number;
  }> {
    const tenantId = (request as any).tenant!.id;

    if (!isStorageConfigured()) {
      throw new BadRequestError('File storage is not configured');
    }

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    // Validate content type
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'application/pdf',
    ];
    if (!allowedTypes.includes(input.contentType)) {
      throw new BadRequestError(
        `Invalid file type: ${input.contentType}. Allowed: ${allowedTypes.join(', ')}`
      );
    }

    // Generate upload URL with folder structure
    const folder = `automotive/${tenantId}/trade-ins/${tradeInId}/media`;
    const result = await getUploadUrl(input.filename, input.contentType, folder, 'internal');

    return {
      uploadUrl: result.uploadUrl,
      key: result.key,
      expiresIn: result.expiresIn,
    };
  }

  /**
   * Confirm media upload after frontend uploads to signed URL
   */
  async confirmUpload(
    request: FastifyRequest,
    tradeInId: string,
    input: ConfirmUploadInput
  ): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId;

    // Verify trade-in exists
    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    // Verify file was uploaded
    const exists = await fileExists(input.key);
    if (!exists) {
      throw new BadRequestError('File not found at the specified key. Please upload the file first.');
    }

    // Determine media type
    let type: 'PHOTO' | 'VIDEO' | 'DOCUMENT' = 'PHOTO';
    if (input.contentType.startsWith('video/')) {
      type = 'VIDEO';
    } else if (input.contentType === 'application/pdf') {
      type = 'DOCUMENT';
    }

    // Get next sort order
    const maxSortOrder = await prisma.tradeInMediaItem.aggregate({
      where: { tradeInId, deletedAt: null },
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSortOrder._max.sortOrder ?? -1) + 1;

    // Check if this is the first image (make it primary)
    const existingCount = await prisma.tradeInMediaItem.count({
      where: { tradeInId, deletedAt: null },
    });
    const isPrimary = existingCount === 0 && type === 'PHOTO';

    // Create media item record
    const mediaItem = await prisma.tradeInMediaItem.create({
      data: {
        tradeInId,
        tenantId,
        type,
        filename: input.filename,
        url: input.key,
        thumbnailUrl: null,
        mimeType: input.contentType,
        size: input.size,
        sortOrder,
        isPrimary,
        caption: input.caption ?? null,
        altText: input.altText ?? null,
        category: input.category ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
        uploadedBy: userId,
      },
    });

    return toMediaItemResponse(mediaItem);
  }

  async listByTradeIn(request: FastifyRequest, tradeInId: string): Promise<MediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    const items = await prisma.tradeInMediaItem.findMany({
      where: { tradeInId, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    });

    return Promise.all(items.map(toMediaItemResponse));
  }

  async delete(request: FastifyRequest, tradeInId: string, mediaId: string): Promise<void> {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    const mediaItem = await prisma.tradeInMediaItem.findFirst({
      where: { id: mediaId, tradeInId, deletedAt: null },
    });
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId);
    }

    // Soft delete
    await prisma.tradeInMediaItem.update({
      where: { id: mediaId },
      data: { deletedAt: new Date() },
    });

    // Delete from storage
    try {
      if (mediaItem.url) {
        await deleteFile(mediaItem.url);
      }
      if (mediaItem.thumbnailUrl) {
        await deleteFile(mediaItem.thumbnailUrl);
      }
    } catch (error) {
      console.error('Failed to delete file from storage:', error);
    }

    // If deleted item was primary, make first remaining image primary
    if (mediaItem.isPrimary) {
      const firstImage = await prisma.tradeInMediaItem.findFirst({
        where: { tradeInId, type: 'PHOTO', deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      });
      if (firstImage) {
        await prisma.tradeInMediaItem.update({
          where: { id: firstImage.id },
          data: { isPrimary: true },
        });
      }
    }
  }

  async reorder(
    request: FastifyRequest,
    tradeInId: string,
    input: ReorderMediaInput
  ): Promise<MediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    await prisma.$transaction(
      input.items.map((item) =>
        prisma.tradeInMediaItem.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        })
      )
    );

    return this.listByTradeIn(request, tradeInId);
  }

  async setPrimary(
    request: FastifyRequest,
    tradeInId: string,
    mediaId: string
  ): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    const mediaItem = await prisma.tradeInMediaItem.findFirst({
      where: { id: mediaId, tradeInId, deletedAt: null },
    });
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId);
    }

    if (mediaItem.type !== 'PHOTO') {
      throw new BadRequestError('Only photos can be set as primary');
    }

    await prisma.$transaction([
      prisma.tradeInMediaItem.updateMany({
        where: { tradeInId, deletedAt: null },
        data: { isPrimary: false },
      }),
      prisma.tradeInMediaItem.update({
        where: { id: mediaId },
        data: { isPrimary: true },
      }),
    ]);

    const updated = await prisma.tradeInMediaItem.findUnique({
      where: { id: mediaId },
    });

    return toMediaItemResponse(updated!);
  }

  async update(
    request: FastifyRequest,
    tradeInId: string,
    mediaId: string,
    input: UpdateMediaInput
  ): Promise<MediaItemResponse> {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });
    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    const mediaItem = await prisma.tradeInMediaItem.findFirst({
      where: { id: mediaId, tradeInId, deletedAt: null },
    });
    if (!mediaItem) {
      throw new NotFoundError('Media item', mediaId);
    }

    const updated = await prisma.tradeInMediaItem.update({
      where: { id: mediaId },
      data: {
        caption: input.caption !== undefined ? input.caption : mediaItem.caption,
        altText: input.altText !== undefined ? input.altText : mediaItem.altText,
        category: input.category !== undefined ? input.category : mediaItem.category,
      },
    });

    return toMediaItemResponse(updated);
  }
}
```

**Verification:** Service follows exact signed URL pattern

### Task 3: Create Trade-In Media Controller

**File:** `backend/src/modules/automotive/trade-in-media/trade-in-media.controller.ts`

**Action:** Copy vehicle-media.controller.ts pattern:

```typescript
import type { FastifyReply, FastifyRequest } from 'fastify';
import { TradeInMediaService } from './trade-in-media.service.js';
import {
  uploadUrlSchema,
  confirmUploadSchema,
  reorderMediaSchema,
  updateMediaSchema,
} from './trade-in-media.schema.js';
import { success } from '../../../utils/response.js';
import { BadRequestError } from '../../../utils/errors.js';

const service = new TradeInMediaService();

export class TradeInMediaController {
  async getUploadUrl(request: FastifyRequest, reply: FastifyReply) {
    const { tradeInId } = request.params as { tradeInId: string };
    const result = uploadUrlSchema.safeParse(request.body);
    if (!result.success) {
      throw new BadRequestError(result.error.errors[0].message);
    }

    const data = await service.getUploadUrl(request, tradeInId, result.data);
    return reply.send(success(data));
  }

  async confirmUpload(request: FastifyRequest, reply: FastifyReply) {
    const { tradeInId } = request.params as { tradeInId: string };
    const result = confirmUploadSchema.safeParse(request.body);
    if (!result.success) {
      throw new BadRequestError(result.error.errors[0].message);
    }

    const item = await service.confirmUpload(request, tradeInId, result.data);
    return reply.code(201).send(success({ item }));
  }

  async list(request: FastifyRequest, reply: FastifyReply) {
    const { tradeInId } = request.params as { tradeInId: string };
    const items = await service.listByTradeIn(request, tradeInId);
    return reply.send(success({ items }));
  }

  async delete(request: FastifyRequest, reply: FastifyReply) {
    const { tradeInId, mediaId } = request.params as { tradeInId: string; mediaId: string };
    await service.delete(request, tradeInId, mediaId);
    return reply.code(204).send();
  }

  async reorder(request: FastifyRequest, reply: FastifyReply) {
    const { tradeInId } = request.params as { tradeInId: string };
    const result = reorderMediaSchema.safeParse(request.body);
    if (!result.success) {
      throw new BadRequestError(result.error.errors[0].message);
    }

    const items = await service.reorder(request, tradeInId, result.data);
    return reply.send(success({ items }));
  }

  async setPrimary(request: FastifyRequest, reply: FastifyReply) {
    const { tradeInId, mediaId } = request.params as { tradeInId: string; mediaId: string };
    const item = await service.setPrimary(request, tradeInId, mediaId);
    return reply.send(success({ item }));
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { tradeInId, mediaId } = request.params as { tradeInId: string; mediaId: string };
    const result = updateMediaSchema.safeParse(request.body);
    if (!result.success) {
      throw new BadRequestError(result.error.errors[0].message);
    }

    const item = await service.update(request, tradeInId, mediaId, result.data);
    return reply.send(success({ item }));
  }
}
```

**Verification:** Controller follows established pattern

### Task 4: Create Trade-In Media Routes

**File:** `backend/src/modules/automotive/trade-in-media/trade-in-media.routes.ts`

**Action:** Create routes:

```typescript
import type { FastifyInstance } from 'fastify';
import { TradeInMediaController } from './trade-in-media.controller.js';

export async function tradeInMediaRoutes(app: FastifyInstance) {
  const controller = new TradeInMediaController();

  // Get signed upload URL (step 1 of upload flow)
  app.post('/:tradeInId/media/upload-url', { handler: controller.getUploadUrl.bind(controller) });

  // Confirm upload after file uploaded to signed URL (step 2 of upload flow)
  app.post('/:tradeInId/media/confirm', { handler: controller.confirmUpload.bind(controller) });

  // List media
  app.get('/:tradeInId/media', { handler: controller.list.bind(controller) });

  // Delete media
  app.delete('/:tradeInId/media/:mediaId', { handler: controller.delete.bind(controller) });

  // Reorder media
  app.patch('/:tradeInId/media/reorder', { handler: controller.reorder.bind(controller) });

  // Set primary
  app.patch('/:tradeInId/media/:mediaId/primary', { handler: controller.setPrimary.bind(controller) });

  // Update media metadata
  app.patch('/:tradeInId/media/:mediaId', { handler: controller.update.bind(controller) });
}
```

**Verification:** Routes match vehicle-media pattern

### Task 5: Register Media Routes

**File:** `backend/src/modules/automotive/trade-in/trade-in.routes.ts`

**Action:** Import and use media routes:

```typescript
import { tradeInMediaRoutes } from '../trade-in-media/trade-in-media.routes.js';

export async function tradeInRoutes(app: FastifyInstance) {
  // ... existing routes ...

  // Register media routes under trade-ins prefix
  app.register(tradeInMediaRoutes);
}
```

**Verification:** Media routes accessible at /automotive/trade-ins/:id/media/*

### Task 6: Create Frontend useTradeInMedia Hook

**File:** `frontend/src/hooks/api/useTradeInMedia.ts`

**Action:** Copy useVehicleMedia.ts pattern EXACTLY:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { TradeInMediaItem } from '@/types/trade-in';

export const tradeInMediaKeys = {
  all: ['trade-in-media'] as const,
  list: (tradeInId: string) => [...tradeInMediaKeys.all, tradeInId] as const,
};

export function useTradeInMedia(tradeInId: string) {
  return useQuery({
    queryKey: tradeInMediaKeys.list(tradeInId),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { items: TradeInMediaItem[] } }>(
        `/automotive/trade-ins/${tradeInId}/media`
      );
      return response.data.data.items;
    },
    enabled: !!tradeInId,
  });
}

interface UploadParams {
  tradeInId: string;
  file: File;
  caption?: string;
  altText?: string;
  category?: 'exterior' | 'interior' | 'damage' | 'documents';
}

export function useUploadTradeInMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ tradeInId, file, caption, altText, category }: UploadParams) => {
      // Step 1: Get signed upload URL
      const uploadUrlResponse = await api.post<{
        success: boolean;
        data: { uploadUrl: string; key: string; expiresIn: number };
      }>(`/automotive/trade-ins/${tradeInId}/media/upload-url`, {
        filename: file.name,
        contentType: file.type,
        category,
      });

      const { uploadUrl, key } = uploadUrlResponse.data.data;

      // Step 2: Upload file directly to storage
      await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });

      // Step 3: Get image dimensions if applicable
      let width: number | undefined;
      let height: number | undefined;
      if (file.type.startsWith('image/')) {
        const img = new Image();
        const url = URL.createObjectURL(file);
        await new Promise<void>((resolve) => {
          img.onload = () => {
            width = img.naturalWidth;
            height = img.naturalHeight;
            URL.revokeObjectURL(url);
            resolve();
          };
          img.src = url;
        });
      }

      // Step 4: Confirm upload with backend
      const confirmResponse = await api.post<{
        success: boolean;
        data: { item: TradeInMediaItem };
      }>(`/automotive/trade-ins/${tradeInId}/media/confirm`, {
        key,
        filename: file.name,
        contentType: file.type,
        size: file.size,
        width,
        height,
        caption,
        altText,
        category,
      });

      return confirmResponse.data.data.item;
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: tradeInMediaKeys.list(tradeInId) });
    },
  });
}

export function useDeleteTradeInMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ tradeInId, mediaId }: { tradeInId: string; mediaId: string }) => {
      await api.delete(`/automotive/trade-ins/${tradeInId}/media/${mediaId}`);
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: tradeInMediaKeys.list(tradeInId) });
    },
  });
}

export function useReorderTradeInMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      tradeInId,
      items,
    }: {
      tradeInId: string;
      items: { id: string; sortOrder: number }[];
    }) => {
      const response = await api.patch<{ success: boolean; data: { items: TradeInMediaItem[] } }>(
        `/automotive/trade-ins/${tradeInId}/media/reorder`,
        { items }
      );
      return response.data.data.items;
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: tradeInMediaKeys.list(tradeInId) });
    },
  });
}

export function useSetPrimaryTradeInMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ tradeInId, mediaId }: { tradeInId: string; mediaId: string }) => {
      const response = await api.patch<{ success: boolean; data: { item: TradeInMediaItem } }>(
        `/automotive/trade-ins/${tradeInId}/media/${mediaId}/primary`
      );
      return response.data.data.item;
    },
    onSuccess: (_, { tradeInId }) => {
      queryClient.invalidateQueries({ queryKey: tradeInMediaKeys.list(tradeInId) });
    },
  });
}
```

**Verification:** Hook follows exact vehicle-media pattern with 4-step upload flow

## Dependencies

- Plan 03-01 (TradeInMediaItem model)
- Plan 03-02 (TradeIn API)
- Storage service (existing)
- vehicle-media patterns (CRITICAL reference)

## Estimated Tasks: 6
