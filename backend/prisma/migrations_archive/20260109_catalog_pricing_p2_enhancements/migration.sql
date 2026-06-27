-- P2 Catalog Pricing Enhancements Migration
-- Covers: Variable conditions (P2.2), percentage targeting (P2.3), quote recalculation tracking (P2.4)
-- Note: P2.1 is UX-only, no database changes required

-- P2.2: Variable dependencies (conditions)
-- Allows conditional visibility and validation rules based on other variables
ALTER TABLE catalog_item_variables
ADD COLUMN IF NOT EXISTS conditions JSONB;

COMMENT ON COLUMN catalog_item_variables.conditions IS
'Conditional logic for variable visibility and validation. Structure: { showIf?, requiredIf?, minValueIf?, maxValueIf? }';

-- P2.3: Percentage targeting
-- Allows percentage-type variables to apply to different base amounts
ALTER TABLE catalog_item_variables
ADD COLUMN IF NOT EXISTS applies_to VARCHAR(20) DEFAULT 'subtotal';

COMMENT ON COLUMN catalog_item_variables.applies_to IS
'For percentage impact types: what the percentage applies to. Values: subtotal, base_only, addons_only, before_discounts';

-- P2.4: Quote recalculation tracking
-- Track when prices were last changed to warn users about sent quotes
ALTER TABLE quotes
ADD COLUMN IF NOT EXISTS last_price_change TIMESTAMP;

COMMENT ON COLUMN quotes.last_price_change IS 'When any price-affecting field was last modified';

-- Create index for sent quotes that need price change tracking
CREATE INDEX IF NOT EXISTS idx_quotes_sent_not_locked
ON quotes (tenant_id, sent_at)
WHERE sent_at IS NOT NULL AND price_locked = false;
