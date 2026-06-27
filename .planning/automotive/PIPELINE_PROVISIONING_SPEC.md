# Automotive Pipeline Provisioning - Corrected Specification

**Created:** 2026-01-22
**Status:** Implementation Ready

## Problem Statement

The current implementation has several gaps:

1. **Bug Impact**: Sigma tenant enabled automotive before the `tenantId` bug was fixed, so no pipeline was created
2. **Missing Pipeline Fields**: No `PipelineFieldDefinition` records for automotive-specific deal data
3. **Simplified Stages**: Implementation has 8 generic stages vs spec's more detailed workflows
4. **No Repair Mechanism**: Existing tenants can't recover from failed provisioning

## Design Decisions

### Pipeline Strategy: Single Unified Pipeline

After reviewing the spec (4 pipelines) vs requirements (1 pipeline), we'll implement:

**One unified "Vehicle Sales" pipeline** that works for both new and used vehicles.

**Rationale:**
- Simpler to manage for sales teams
- Used vs New is a vehicle attribute, not a workflow difference
- Trade-in is a deal component, not a separate pipeline
- Service pipeline is out of scope for MVP (handled by ServiceJob entity)

### Pipeline Stages (9 stages, aligned with spec)

| Order | Stage | Probability | Color | Flags | Description |
|-------|-------|-------------|-------|-------|-------------|
| 1 | Lead | 10% | #6b7280 | - | Initial customer interest |
| 2 | Qualified | 20% | #3b82f6 | - | Customer verified, needs identified |
| 3 | Test Drive | 40% | #8b5cf6 | - | Test drive scheduled/completed |
| 4 | Negotiation | 55% | #f59e0b | - | Price and terms discussion |
| 5 | F&I Submission | 70% | #ec4899 | - | Finance application submitted |
| 6 | Finance Approved | 80% | #10b981 | - | Finance confirmed |
| 7 | Documentation | 90% | #14b8a6 | - | Paperwork in progress |
| 8 | Delivery Prep | 95% | #06b6d4 | - | Vehicle being prepared |
| 9 | Delivered | 100% | #22c55e | isWon | Sale complete |
| 10 | Lost | 0% | #ef4444 | isLost | Deal did not close |

### Pipeline Field Definitions (Deal-level data)

These are custom fields that appear on deals in the automotive pipeline:

| Field Key | Name | Type | Options | Required | Description |
|-----------|------|------|---------|----------|-------------|
| `finance_house` | Finance House | single_select | WesBank, Absa, Standard Bank, MFC, Nedbank, FNB, Cash, Other | No | Which financier |
| `finance_status` | Finance Status | single_select | not_submitted, submitted, pending_docs, approved, conditional, declined | No | Application status |
| `finance_amount` | Finance Amount | currency | - | No | Approved finance amount |
| `finance_rate` | Interest Rate | number | - | No | Interest rate % |
| `deposit_amount` | Deposit Amount | currency | - | No | Customer deposit |
| `delivery_date` | Expected Delivery | date | - | No | Planned delivery date |
| `trade_in_value` | Trade-In Value | currency | - | No | Agreed trade-in amount |
| `accessories_total` | Accessories Total | currency | - | No | Add-ons and extras |
| `deal_notes` | Deal Notes | long_text | - | No | Internal notes |

## Implementation

### 1. Updated Constants

```typescript
// backend/src/modules/automotive/provisioning/constants.ts

export const DEFAULT_AUTOMOTIVE_PIPELINE_STAGES = [
  { name: 'Lead', probability: 10, order: 1, color: '#6b7280' },
  { name: 'Qualified', probability: 20, order: 2, color: '#3b82f6' },
  { name: 'Test Drive', probability: 40, order: 3, color: '#8b5cf6' },
  { name: 'Negotiation', probability: 55, order: 4, color: '#f59e0b' },
  { name: 'F&I Submission', probability: 70, order: 5, color: '#ec4899' },
  { name: 'Finance Approved', probability: 80, order: 6, color: '#10b981' },
  { name: 'Documentation', probability: 90, order: 7, color: '#14b8a6' },
  { name: 'Delivery Prep', probability: 95, order: 8, color: '#06b6d4' },
  { name: 'Delivered', probability: 100, order: 9, color: '#22c55e', isWon: true },
  { name: 'Lost', probability: 0, order: 10, color: '#ef4444', isLost: true },
];

export const DEFAULT_AUTOMOTIVE_PIPELINE_FIELDS = [
  {
    fieldKey: 'finance_house',
    name: 'Finance House',
    fieldType: 'single_select',
    options: ['WesBank', 'Absa', 'Standard Bank', 'MFC', 'Nedbank', 'FNB', 'Cash', 'Other'],
    isRequired: false,
    order: 1,
  },
  {
    fieldKey: 'finance_status',
    name: 'Finance Status',
    fieldType: 'single_select',
    options: ['not_submitted', 'submitted', 'pending_docs', 'approved', 'conditional', 'declined'],
    isRequired: false,
    order: 2,
  },
  {
    fieldKey: 'finance_amount',
    name: 'Finance Amount',
    fieldType: 'currency',
    isRequired: false,
    order: 3,
  },
  {
    fieldKey: 'finance_rate',
    name: 'Interest Rate',
    description: 'Interest rate percentage',
    fieldType: 'number',
    minValue: 0,
    maxValue: 100,
    isRequired: false,
    order: 4,
  },
  {
    fieldKey: 'deposit_amount',
    name: 'Deposit Amount',
    fieldType: 'currency',
    isRequired: false,
    order: 5,
  },
  {
    fieldKey: 'delivery_date',
    name: 'Expected Delivery',
    fieldType: 'date',
    isRequired: false,
    order: 6,
  },
  {
    fieldKey: 'trade_in_value',
    name: 'Trade-In Value',
    description: 'Agreed trade-in amount (linked trade-ins shown separately)',
    fieldType: 'currency',
    isRequired: false,
    order: 7,
  },
  {
    fieldKey: 'accessories_total',
    name: 'Accessories Total',
    description: 'Total value of add-ons and extras',
    fieldType: 'currency',
    isRequired: false,
    order: 8,
  },
  {
    fieldKey: 'deal_notes',
    name: 'Deal Notes',
    description: 'Internal notes about this deal',
    fieldType: 'long_text',
    maxLength: 2000,
    isRequired: false,
    order: 9,
  },
];

export const AUTOMOTIVE_PIPELINE_NAME = 'Vehicle Sales';
export const AUTOMOTIVE_PIPELINE_DESCRIPTION = 'Automotive sales pipeline for new and used vehicle deals';
```

### 2. Updated Provisioning Service

Key changes:
- Create pipeline with correct stages (no tenantId in stages)
- Create `PipelineFieldDefinition` records for the pipeline
- Set pipeline as default
- Add `repairProvisioning()` method for existing tenants

### 3. Repair Function

```typescript
/**
 * Repair provisioning for a tenant that has automotive enabled
 * but is missing the pipeline or field definitions
 */
async repairProvisioning(request: FastifyRequest): Promise<{
  pipelineCreated: boolean;
  pipelineFieldsCreated: number;
  existingPipelineId?: string;
}> {
  // 1. Check if "Vehicle Sales" pipeline exists
  // 2. If not, create it with all stages
  // 3. Check if pipeline field definitions exist
  // 4. Create any missing field definitions
  // 5. Return summary of repairs made
}
```

### 4. API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/automotive/provisioning/enable` | Enable automotive (existing) |
| POST | `/automotive/provisioning/disable` | Disable automotive (existing) |
| GET | `/automotive/provisioning/status` | Get status (existing) |
| PATCH | `/automotive/provisioning/modules` | Update modules (existing) |
| POST | `/automotive/provisioning/repair` | **NEW** Repair missing pipeline/fields |

## Files to Modify

| File | Changes |
|------|---------|
| `provisioning/constants.ts` | **NEW** - Pipeline stages and field definitions |
| `provisioning/provisioning.service.ts` | Add `repairProvisioning()`, update `enableAutomotive()` |
| `provisioning/provisioning.controller.ts` | Add `repair` handler |
| `provisioning/provisioning.routes.ts` | Add repair route |

## Testing Plan

1. **Unit Tests**: Add tests for repair function
2. **Manual Test**: Run repair on Sigma tenant
3. **Verify**: Check pipeline and field definitions created
4. **E2E**: Create a deal in the automotive pipeline, verify fields appear

## Rollout Steps

1. Deploy updated provisioning service
2. Run repair endpoint for Sigma tenant
3. Verify in database:
   - Pipeline "Vehicle Sales" exists with 10 stages
   - 9 PipelineFieldDefinition records exist
4. Test in UI:
   - Deal kanban shows automotive pipeline
   - Deal detail shows pipeline fields
