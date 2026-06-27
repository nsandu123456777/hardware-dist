-- Migration: Add CRM Custom Field Definitions
-- Created: 2026-01-04
-- Description: Adds support for custom field definitions for Contact, Deal, and Company entities

-- Create CrmCustomFieldType enum
DO $$ BEGIN
    CREATE TYPE "CrmCustomFieldType" AS ENUM (
        'text',
        'long_text',
        'number',
        'currency',
        'date',
        'datetime',
        'single_select',
        'multi_select',
        'checkbox',
        'url',
        'email',
        'phone'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Create CrmEntityType enum
DO $$ BEGIN
    CREATE TYPE "CrmEntityType" AS ENUM (
        'contact',
        'deal',
        'company'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Create crm_custom_field_definitions table
CREATE TABLE IF NOT EXISTS "crm_custom_field_definitions" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "entity_type" "CrmEntityType" NOT NULL,
    "field_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "field_type" "CrmCustomFieldType" NOT NULL,
    "options" JSONB,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "min_value" DOUBLE PRECISION,
    "max_value" DOUBLE PRECISION,
    "max_length" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_custom_field_definitions_tenant_id_fkey"
        FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "crm_custom_field_definitions_created_by_fkey"
        FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Create unique constraint
CREATE UNIQUE INDEX IF NOT EXISTS "crm_custom_field_definitions_tenant_id_entity_type_field_key_key"
    ON "crm_custom_field_definitions"("tenant_id", "entity_type", "field_key");

-- Create index for querying by tenant and entity type
CREATE INDEX IF NOT EXISTS "crm_custom_field_definitions_tenant_id_entity_type_idx"
    ON "crm_custom_field_definitions"("tenant_id", "entity_type");
