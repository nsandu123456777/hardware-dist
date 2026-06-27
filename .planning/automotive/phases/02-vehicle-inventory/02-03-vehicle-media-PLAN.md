# Plan 02-03: VehicleMediaItem and Upload

## Objective

Create the VehicleMediaItem entity and media upload API for vehicle photos, videos, and documents. Uses existing GCS upload infrastructure.

## Requirements Addressed

- **AUTO-06.1**: VehicleMediaItem model (id, vehicleId, type, url, thumbnail, sortOrder, isPrimary)
- **AUTO-06.2**: Upload media API (POST `/automotive/vehicles/:id/media`)
- **AUTO-06.3**: Delete media API (DELETE `/automotive/vehicles/:id/media/:mediaId`)
- **AUTO-06.4**: Reorder media API (PATCH to update sortOrder)
- **AUTO-06.5**: Primary photo selection
- **AUTO-06.8**: Image optimization (resize/compress, generate thumbnails)

## Dependencies

- **02-01**: Vehicle entity must exist
- **02-02**: Vehicle API must exist (for route registration)

## Must Have (Observable Truths)

1. VehicleMediaItem model exists with all required fields
2. Upload endpoint accepts files and creates VehicleMediaItem records
3. Delete endpoint removes media from storage and database
4. Reorder endpoint updates sortOrder for multiple items
5. setPrimary endpoint sets one image as primary
6. Thumbnails are generated for images on upload

---

## Tasks

### Task 1: Create VehicleMediaItem Prisma Model

**File:** `backend/prisma/schema.prisma`
**Action:** Add VehicleMediaItem model after Vehicle model

```prisma
// Media type for vehicle gallery
enum VehicleMediaType {
  PHOTO
  VIDEO
  DOCUMENT
  TOUR_360
}

// VehicleMediaItem - Photos, videos, documents for vehicles
model VehicleMediaItem {
  id              String           @id @default(uuid())
  vehicleId       String           @map("vehicle_id")
  tenantId        String           @map("tenant_id")

  // Media details
  type            VehicleMediaType @default(PHOTO)
  filename        String           // Original filename
  url             String           // GCS URL
  thumbnailUrl    String?          @map("thumbnail_url") // Thumbnail for images
  mimeType        String           @map("mime_type")
  size            Int              // File size in bytes

  // Display
  sortOrder       Int              @default(0) @map("sort_order")
  isPrimary       Boolean          @default(false) @map("is_primary")
  caption         String?
  altText         String?          @map("alt_text")

  // Metadata
  width           Int?             // Image/video width
  height          Int?             // Image/video height
  duration        Int?             // Video duration in seconds

  // Audit
  uploadedBy      String           @map("uploaded_by")
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")
  deletedAt       DateTime?        @map("deleted_at")

  // Relations
  vehicle         Vehicle          @relation(fields: [vehicleId], references: [id], onDelete: Cascade)
  tenant          Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  uploadedByUser  User             @relation("VehicleMediaUploader", fields: [uploadedBy], references: [id])

  // Indexes
  @@index([vehicleId])
  @@index([vehicleId, isPrimary])
  @@index([vehicleId, sortOrder])
  @@index([tenantId])
  @@index([uploadedBy])

  @@map("vehicle_media_items")
}
```

Add relation to Vehicle model:
```prisma
  mediaItems      VehicleMediaItem[]
```

Add relations to Tenant and User models:
```prisma
  // In Tenant
  vehicleMediaItems VehicleMediaItem[]

  // In User
  uploadedVehicleMedia VehicleMediaItem[] @relation("VehicleMediaUploader")
```

**Verify:** `npx prisma format` succeeds
**Done:** VehicleMediaItem model with all fields, enum, and indexes

---

### Task 2: Run Database Migration

**File:** New migration file
**Action:** Generate and apply migration

```bash
cd backend
npx prisma migrate dev --name add_vehicle_media_item
```

**Verify:** Migration succeeds, `vehicle_media_items` table exists
**Done:** Migration applied, table created with all columns and indexes

---

### Task 3: Create Vehicle Media Schema and Types

**File:** `backend/src/modules/automotive/vehicle-media/vehicle-media.schema.ts`
**Action:** Create Zod schemas for media operations

```typescript
import { z } from 'zod';
import { VehicleMediaType } from '@prisma/client';

const mediaTypeEnum = z.nativeEnum(VehicleMediaType);

export const uploadMediaSchema = z.object({
  caption: z.string().max(500).optional(),
  altText: z.string().max(200).optional(),
});

export const reorderMediaSchema = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    sortOrder: z.number().int().min(0),
  })),
});

export const setPrimarySchema = z.object({
  mediaId: z.string().uuid(),
});

export const updateMediaSchema = z.object({
  caption: z.string().max(500).optional().nullable(),
  altText: z.string().max(200).optional().nullable(),
});

export type UploadMediaInput = z.infer<typeof uploadMediaSchema>;
export type ReorderMediaInput = z.infer<typeof reorderMediaSchema>;
export type SetPrimaryInput = z.infer<typeof setPrimarySchema>;
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;
```

**File:** `backend/src/modules/automotive/vehicle-media/vehicle-media.types.ts`
**Action:** Create TypeScript types

```typescript
import type { VehicleMediaType } from '@prisma/client';

export interface VehicleMediaItemResponse {
  id: string;
  vehicleId: string;
  type: VehicleMediaType;
  filename: string;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  size: number;
  sortOrder: number;
  isPrimary: boolean;
  caption: string | null;
  altText: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  createdAt: string;
}
```

**Verify:** TypeScript compiles
**Done:** Schema and types for vehicle media

---

### Task 4: Create Vehicle Media Service

**File:** `backend/src/modules/automotive/vehicle-media/vehicle-media.service.ts`
**Action:** Create service for media operations

```typescript
import type { FastifyRequest } from 'fastify';
import type { MultipartFile } from '@fastify/multipart';
import { prisma } from '../../../config/index.js';
import { NotFoundError, BadRequestError } from '../../../utils/errors.js';
import { uploadToGCS, deleteFromGCS, generateThumbnail } from '../../../services/storage.js';
import type {
  ReorderMediaInput,
  UpdateMediaInput,
} from './vehicle-media.schema.js';
import type { VehicleMediaItemResponse } from './vehicle-media.types.js';
import { VehicleMediaType } from '@prisma/client';
import sharp from 'sharp';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALLOWED_DOC_TYPES = ['application/pdf'];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

function getMediaType(mimeType: string): VehicleMediaType {
  if (ALLOWED_IMAGE_TYPES.includes(mimeType)) return 'PHOTO';
  if (ALLOWED_VIDEO_TYPES.includes(mimeType)) return 'VIDEO';
  if (ALLOWED_DOC_TYPES.includes(mimeType)) return 'DOCUMENT';
  return 'PHOTO';
}

function toMediaItemResponse(item: any): VehicleMediaItemResponse {
  return {
    id: item.id,
    vehicleId: item.vehicleId,
    type: item.type,
    filename: item.filename,
    url: item.url,
    thumbnailUrl: item.thumbnailUrl,
    mimeType: item.mimeType,
    size: item.size,
    sortOrder: item.sortOrder,
    isPrimary: item.isPrimary,
    caption: item.caption,
    altText: item.altText,
    width: item.width,
    height: item.height,
    duration: item.duration,
    createdAt: item.createdAt.toISOString(),
  };
}

export class VehicleMediaService {
  async listByVehicle(request: FastifyRequest, vehicleId: string): Promise<VehicleMediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id;

    // Verify vehicle exists and belongs to tenant
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId);
    }

    const items = await prisma.vehicleMediaItem.findMany({
      where: { vehicleId, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    });

    return items.map(toMediaItemResponse);
  }

  async upload(
    request: FastifyRequest,
    vehicleId: string,
    file: MultipartFile,
    caption?: string,
    altText?: string
  ): Promise<VehicleMediaItemResponse> {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId!;

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId);
    }

    // Validate file type
    const mimeType = file.mimetype;
    const allAllowed = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES, ...ALLOWED_DOC_TYPES];
    if (!allAllowed.includes(mimeType)) {
      throw new BadRequestError(`File type ${mimeType} is not allowed`);
    }

    // Get file buffer
    const buffer = await file.toBuffer();

    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestError(`File size exceeds maximum of 50MB`);
    }

    // Determine media type
    const mediaType = getMediaType(mimeType);

    // Process image: get dimensions, generate thumbnail
    let width: number | undefined;
    let height: number | undefined;
    let thumbnailUrl: string | undefined;

    if (ALLOWED_IMAGE_TYPES.includes(mimeType)) {
      const metadata = await sharp(buffer).metadata();
      width = metadata.width;
      height = metadata.height;

      // Generate thumbnail (300px width)
      const thumbnailBuffer = await sharp(buffer)
        .resize(300, 300, { fit: 'cover' })
        .jpeg({ quality: 80 })
        .toBuffer();

      // Upload thumbnail
      const thumbnailPath = `tenants/${tenantId}/vehicles/${vehicleId}/thumbnails/${Date.now()}-thumb.jpg`;
      thumbnailUrl = await uploadToGCS(thumbnailBuffer, thumbnailPath, 'image/jpeg');
    }

    // Upload main file
    const filePath = `tenants/${tenantId}/vehicles/${vehicleId}/${Date.now()}-${file.filename}`;
    const url = await uploadToGCS(buffer, filePath, mimeType);

    // Get next sort order
    const maxOrder = await prisma.vehicleMediaItem.aggregate({
      where: { vehicleId, deletedAt: null },
      _max: { sortOrder: true },
    });
    const nextOrder = (maxOrder._max.sortOrder ?? -1) + 1;

    // Check if this is the first image (make it primary)
    const existingCount = await prisma.vehicleMediaItem.count({
      where: { vehicleId, deletedAt: null },
    });
    const isPrimary = existingCount === 0 && mediaType === 'PHOTO';

    // Create record
    const mediaItem = await prisma.vehicleMediaItem.create({
      data: {
        vehicleId,
        tenantId,
        type: mediaType,
        filename: file.filename,
        url,
        thumbnailUrl,
        mimeType,
        size: buffer.length,
        sortOrder: nextOrder,
        isPrimary,
        caption,
        altText,
        width,
        height,
        uploadedBy: userId,
      },
    });

    return toMediaItemResponse(mediaItem);
  }

  async delete(request: FastifyRequest, vehicleId: string, mediaId: string): Promise<void> {
    const tenantId = (request as any).tenant!.id;

    const mediaItem = await prisma.vehicleMediaItem.findFirst({
      where: { id: mediaId, vehicleId, tenantId, deletedAt: null },
    });

    if (!mediaItem) {
      throw new NotFoundError('VehicleMediaItem', mediaId);
    }

    // Delete from GCS
    await deleteFromGCS(mediaItem.url);
    if (mediaItem.thumbnailUrl) {
      await deleteFromGCS(mediaItem.thumbnailUrl);
    }

    // Soft delete from database
    await prisma.vehicleMediaItem.update({
      where: { id: mediaId },
      data: { deletedAt: new Date() },
    });

    // If this was primary, set first remaining image as primary
    if (mediaItem.isPrimary) {
      const firstRemaining = await prisma.vehicleMediaItem.findFirst({
        where: { vehicleId, type: 'PHOTO', deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      });

      if (firstRemaining) {
        await prisma.vehicleMediaItem.update({
          where: { id: firstRemaining.id },
          data: { isPrimary: true },
        });
      }
    }
  }

  async reorder(
    request: FastifyRequest,
    vehicleId: string,
    data: ReorderMediaInput
  ): Promise<VehicleMediaItemResponse[]> {
    const tenantId = (request as any).tenant!.id;

    // Verify vehicle exists
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId);
    }

    // Update all sort orders in transaction
    await prisma.$transaction(
      data.items.map((item) =>
        prisma.vehicleMediaItem.updateMany({
          where: { id: item.id, vehicleId, tenantId, deletedAt: null },
          data: { sortOrder: item.sortOrder },
        })
      )
    );

    return this.listByVehicle(request, vehicleId);
  }

  async setPrimary(
    request: FastifyRequest,
    vehicleId: string,
    mediaId: string
  ): Promise<VehicleMediaItemResponse> {
    const tenantId = (request as any).tenant!.id;

    const mediaItem = await prisma.vehicleMediaItem.findFirst({
      where: { id: mediaId, vehicleId, tenantId, type: 'PHOTO', deletedAt: null },
    });

    if (!mediaItem) {
      throw new NotFoundError('VehicleMediaItem', mediaId);
    }

    // Unset other primaries and set this one
    await prisma.$transaction([
      prisma.vehicleMediaItem.updateMany({
        where: { vehicleId, isPrimary: true, id: { not: mediaId } },
        data: { isPrimary: false },
      }),
      prisma.vehicleMediaItem.update({
        where: { id: mediaId },
        data: { isPrimary: true },
      }),
    ]);

    const updated = await prisma.vehicleMediaItem.findUnique({
      where: { id: mediaId },
    });

    return toMediaItemResponse(updated);
  }

  async update(
    request: FastifyRequest,
    vehicleId: string,
    mediaId: string,
    data: UpdateMediaInput
  ): Promise<VehicleMediaItemResponse> {
    const tenantId = (request as any).tenant!.id;

    const mediaItem = await prisma.vehicleMediaItem.findFirst({
      where: { id: mediaId, vehicleId, tenantId, deletedAt: null },
    });

    if (!mediaItem) {
      throw new NotFoundError('VehicleMediaItem', mediaId);
    }

    const updated = await prisma.vehicleMediaItem.update({
      where: { id: mediaId },
      data: {
        caption: data.caption,
        altText: data.altText,
      },
    });

    return toMediaItemResponse(updated);
  }
}
```

**Verify:** TypeScript compiles, all methods implemented
**Done:** Vehicle media service with upload, delete, reorder, setPrimary

---

### Task 5: Create Vehicle Media Controller and Routes

**File:** `backend/src/modules/automotive/vehicle-media/vehicle-media.controller.ts`
**Action:** Create controller

```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { VehicleMediaService } from './vehicle-media.service.js';
import { success, created, noContent, badRequest } from '../../../utils/response.js';
import {
  uploadMediaSchema,
  reorderMediaSchema,
  setPrimarySchema,
  updateMediaSchema,
} from './vehicle-media.schema.js';

export class VehicleMediaController {
  constructor(private mediaService: VehicleMediaService) {}

  async list(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const items = await this.mediaService.listByVehicle(request, request.params.vehicleId);
    return success(reply, { items });
  }

  async upload(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const file = await request.file();
    if (!file) {
      return badRequest(reply, 'No file uploaded');
    }

    // Parse caption/altText from fields if present
    const fields = file.fields as any;
    const caption = fields?.caption?.value;
    const altText = fields?.altText?.value;

    const item = await this.mediaService.upload(
      request,
      request.params.vehicleId,
      file,
      caption,
      altText
    );
    return created(reply, { item });
  }

  async delete(
    request: FastifyRequest<{ Params: { vehicleId: string; mediaId: string } }>,
    reply: FastifyReply
  ) {
    await this.mediaService.delete(request, request.params.vehicleId, request.params.mediaId);
    return noContent(reply);
  }

  async reorder(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const parseResult = reorderMediaSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const items = await this.mediaService.reorder(
      request,
      request.params.vehicleId,
      parseResult.data
    );
    return success(reply, { items });
  }

  async setPrimary(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const parseResult = setPrimarySchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const item = await this.mediaService.setPrimary(
      request,
      request.params.vehicleId,
      parseResult.data.mediaId
    );
    return success(reply, { item });
  }

  async update(
    request: FastifyRequest<{ Params: { vehicleId: string; mediaId: string } }>,
    reply: FastifyReply
  ) {
    const parseResult = updateMediaSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const item = await this.mediaService.update(
      request,
      request.params.vehicleId,
      request.params.mediaId,
      parseResult.data
    );
    return success(reply, { item });
  }
}
```

**File:** `backend/src/modules/automotive/vehicle-media/vehicle-media.routes.ts`
**Action:** Create routes

```typescript
import type { FastifyInstance } from 'fastify';
import { VehicleMediaService } from './vehicle-media.service.js';
import { VehicleMediaController } from './vehicle-media.controller.js';

export default async function vehicleMediaRoutes(app: FastifyInstance) {
  const mediaService = new VehicleMediaService();
  const mediaController = new VehicleMediaController(mediaService);

  // List media for vehicle
  app.get('/:vehicleId/media', {
    handler: mediaController.list.bind(mediaController),
  });

  // Upload media
  app.post('/:vehicleId/media', {
    handler: mediaController.upload.bind(mediaController),
  });

  // Reorder media
  app.patch('/:vehicleId/media/reorder', {
    handler: mediaController.reorder.bind(mediaController),
  });

  // Set primary image
  app.patch('/:vehicleId/media/primary', {
    handler: mediaController.setPrimary.bind(mediaController),
  });

  // Update media item (caption, alt text)
  app.patch('/:vehicleId/media/:mediaId', {
    handler: mediaController.update.bind(mediaController),
  });

  // Delete media item
  app.delete('/:vehicleId/media/:mediaId', {
    handler: mediaController.delete.bind(mediaController),
  });
}
```

**File:** `backend/src/modules/automotive/vehicle-media/index.ts`
**Action:** Create module index

```typescript
export { VehicleMediaService } from './vehicle-media.service.js';
export { VehicleMediaController } from './vehicle-media.controller.js';
export { default as vehicleMediaRoutes } from './vehicle-media.routes.js';
export * from './vehicle-media.schema.js';
export * from './vehicle-media.types.js';
```

**Verify:** TypeScript compiles
**Done:** Controller, routes, and module index created

---

### Task 6: Register Media Routes and Write Tests

**File:** `backend/src/modules/automotive/automotive.routes.ts`
**Action:** Register vehicle media routes

Add import:
```typescript
import vehicleMediaRoutes from './vehicle-media/vehicle-media.routes.js';
```

Add registration (inside automotive feature-gated section):
```typescript
// Media routes are nested under vehicles
await app.register(vehicleMediaRoutes, { prefix: '/vehicles' });
```

**File:** `backend/src/modules/automotive/vehicle-media/__tests__/vehicle-media.service.test.ts`
**Action:** Create unit tests

Test cases:
- listByVehicle returns media items in sortOrder
- listByVehicle throws NotFoundError for missing vehicle
- upload creates media item with auto-generated sortOrder
- upload generates thumbnail for images
- upload sets first image as primary
- upload validates file type
- upload validates file size
- delete removes from GCS and soft-deletes
- delete promotes next image to primary
- reorder updates sortOrder for all items
- setPrimary unsets other primaries
- update changes caption and altText

**Verify:** All tests pass
**Done:** Media routes registered, unit tests created

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `backend/prisma/schema.prisma` | Modify | Add VehicleMediaItem model and enum |
| `backend/prisma/migrations/*/` | Create | Database migration |
| `backend/src/modules/automotive/vehicle-media/vehicle-media.schema.ts` | Create | Zod schemas |
| `backend/src/modules/automotive/vehicle-media/vehicle-media.types.ts` | Create | TypeScript types |
| `backend/src/modules/automotive/vehicle-media/vehicle-media.service.ts` | Create | Business logic |
| `backend/src/modules/automotive/vehicle-media/vehicle-media.controller.ts` | Create | HTTP handlers |
| `backend/src/modules/automotive/vehicle-media/vehicle-media.routes.ts` | Create | Route definitions |
| `backend/src/modules/automotive/vehicle-media/index.ts` | Create | Module exports |
| `backend/src/modules/automotive/automotive.routes.ts` | Modify | Register media routes |
| `backend/src/modules/automotive/vehicle-media/__tests__/vehicle-media.service.test.ts` | Create | Unit tests |

## API Endpoints Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/v1/automotive/vehicles/:vehicleId/media` | List vehicle media |
| POST | `/v1/automotive/vehicles/:vehicleId/media` | Upload media (multipart) |
| PATCH | `/v1/automotive/vehicles/:vehicleId/media/reorder` | Reorder media items |
| PATCH | `/v1/automotive/vehicles/:vehicleId/media/primary` | Set primary image |
| PATCH | `/v1/automotive/vehicles/:vehicleId/media/:mediaId` | Update caption/alt |
| DELETE | `/v1/automotive/vehicles/:vehicleId/media/:mediaId` | Delete media item |

## Verification

```bash
# Run migration
cd backend && npx prisma migrate dev --name add_vehicle_media_item

# Run tests
npm test -- --grep "vehicle-media"

# Manual test (multipart upload)
curl -X POST http://localhost:3000/v1/automotive/vehicles/{id}/media \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/image.jpg" \
  -F "caption=Front view"
```

## Definition of Done

- [ ] VehicleMediaItem model exists
- [ ] Migration applied
- [ ] Upload creates record and uploads to GCS
- [ ] Thumbnails generated for images
- [ ] Delete removes from GCS
- [ ] Reorder updates sort order
- [ ] Primary image selection works
- [ ] Unit tests pass

---

*Plan: 02-03*
*Phase: 2 - Vehicle Inventory*
*Depends on: 02-01, 02-02*
*Estimated tasks: 6*
