-- Rollback: Add CRM Custom Field Definitions
-- Created: 2026-01-16
-- Description: Reverses all changes from the CRM custom field definitions migration

-- Drop indexes
DROP INDEX IF EXISTS "crm_custom_field_definitions_tenant_id_entity_type_idx";
DROP INDEX IF EXISTS "crm_custom_field_definitions_tenant_id_entity_type_field_key_key";

-- Drop table
DROP TABLE IF EXISTS "crm_custom_field_definitions";

-- Drop enums
DROP TYPE IF EXISTS "CrmEntityType";
DROP TYPE IF EXISTS "CrmCustomFieldType";
