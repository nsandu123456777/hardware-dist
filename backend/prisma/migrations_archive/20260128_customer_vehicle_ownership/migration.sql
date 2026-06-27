-- Add customer profile fields to contacts
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "customer_since" TIMESTAMP(3);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "current_vehicle_id" TEXT;

-- Add ownership tracking to vehicles
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "sold_to_contact_id" TEXT;

-- Add foreign key constraints
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_current_vehicle_id_fkey" 
  FOREIGN KEY ("current_vehicle_id") REFERENCES "vehicles"("id") 
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_sold_to_contact_id_fkey" 
  FOREIGN KEY ("sold_to_contact_id") REFERENCES "contacts"("id") 
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Add indexes
CREATE INDEX IF NOT EXISTS "contacts_current_vehicle_id_idx" ON "contacts"("current_vehicle_id");
CREATE INDEX IF NOT EXISTS "vehicles_sold_to_contact_id_idx" ON "vehicles"("sold_to_contact_id");
