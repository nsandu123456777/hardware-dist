-- CreateEnum (skip if already exists)
DO $$ BEGIN
 CREATE TYPE "VehicleMediaType" AS ENUM ('PHOTO', 'VIDEO', 'DOCUMENT', 'TOUR_360');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE "vehicle_media_items" (
    "id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" "VehicleMediaType" NOT NULL DEFAULT 'PHOTO',
    "filename" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "caption" TEXT,
    "alt_text" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "duration" INTEGER,
    "uploaded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "vehicle_media_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vehicle_media_items_vehicle_id_idx" ON "vehicle_media_items"("vehicle_id");

-- CreateIndex
CREATE INDEX "vehicle_media_items_vehicle_id_is_primary_idx" ON "vehicle_media_items"("vehicle_id", "is_primary");

-- CreateIndex
CREATE INDEX "vehicle_media_items_vehicle_id_sort_order_idx" ON "vehicle_media_items"("vehicle_id", "sort_order");

-- CreateIndex
CREATE INDEX "vehicle_media_items_tenant_id_idx" ON "vehicle_media_items"("tenant_id");

-- CreateIndex
CREATE INDEX "vehicle_media_items_uploaded_by_idx" ON "vehicle_media_items"("uploaded_by");

-- AddForeignKey
ALTER TABLE "vehicle_media_items" ADD CONSTRAINT "vehicle_media_items_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_media_items" ADD CONSTRAINT "vehicle_media_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_media_items" ADD CONSTRAINT "vehicle_media_items_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
