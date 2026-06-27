# Plan: 04-05 Automotive Pipeline Enhancement

**Phase:** 4 - Enhanced Deals
**Sequence:** 5 of 6
**Estimated Tasks:** 5
**Risk Level:** Medium (isDefault logic affects existing pipelines)

---

## Goal

Fix the provisioning bug, ensure automotive pipeline becomes the default for automotive tenants, and document pipeline custom fields for automotive use cases.

---

## Prerequisites

- Pipeline entity exists with isDefault field
- Provisioning service exists
- All previous Phase 4 plans complete

---

## Context

### Critical Bug: tenantId in PipelineStage Creation

**File:** `backend/src/modules/automotive/provisioning/provisioning.service.ts`
**Lines:** 99-103

```typescript
// CURRENT (BUGGY):
pipeline = await tx.pipeline.create({
  data: {
    // ...
    stages: {
      create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map(stage => ({
        tenantId,  // BUG: PipelineStage doesn't have tenantId field!
        ...stage,
      })),
    },
  },
});
```

**PipelineStage Model (schema.prisma):**
```prisma
model PipelineStage {
  id          String   @id @default(uuid())
  name        String
  order       Int
  probability Int      @default(0)
  color       String   @default("#6366f1")
  isWon       Boolean  @default(false) @map("is_won")
  isLost      Boolean  @default(false) @map("is_lost")
  createdAt   DateTime @default(now()) @map("created_at")
  pipelineId  String   @map("pipeline_id")
  // NOTE: No tenantId field!
}
```

### Pipeline isDefault Behavior

Current behavior: Creates pipeline with `isDefault: false`
Required: Should be `isDefault: true` AND unset any existing default

**Existing Pipeline Model:**
```prisma
model Pipeline {
  isDefault    Boolean  @default(false) @map("is_default")
}
```

---

## Tasks

### Task 1: Fix provisioning bug (remove tenantId from stages)

**File:** `backend/src/modules/automotive/provisioning/provisioning.service.ts`

**Before (buggy):**
```typescript
pipeline = await tx.pipeline.create({
  data: {
    tenantId,
    name: 'Vehicle Sales',
    description: 'Automotive sales pipeline',
    isDefault: false,
    isActive: true,
    stages: {
      create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map(stage => ({
        tenantId,  // BUG: Remove this
        ...stage,
      })),
    },
  },
  include: {
    stages: true,
  },
});
```

**After (fixed):**
```typescript
pipeline = await tx.pipeline.create({
  data: {
    tenantId,
    name: 'Vehicle Sales',
    description: 'Automotive sales pipeline',
    isDefault: false, // Will be updated in Task 2
    isActive: true,
    stages: {
      create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map(stage => ({
        // DO NOT include tenantId - PipelineStage inherits from Pipeline
        name: stage.name,
        probability: stage.probability,
        order: stage.order,
      })),
    },
  },
  include: {
    stages: true,
  },
});
```

**Verification:**
- [ ] Remove `tenantId` from stage creation
- [ ] Pipeline and stages create successfully
- [ ] Run provisioning test to verify

---

### Task 2: Make automotive pipeline the default

**File:** `backend/src/modules/automotive/provisioning/provisioning.service.ts`

**Update enableAutomotive method:**
```typescript
// 4. Create automotive pipeline (if requested)
let pipeline = null;
if (createPipeline) {
  // First, unset any existing default pipeline
  await tx.pipeline.updateMany({
    where: { tenantId, isDefault: true },
    data: { isDefault: false },
  });

  // Create new pipeline as default
  pipeline = await tx.pipeline.create({
    data: {
      tenantId,
      name: 'Vehicle Sales',
      description: 'Automotive sales pipeline for vehicle deals',
      isDefault: true,  // Now the default
      isActive: true,
      stages: {
        create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map(stage => ({
          name: stage.name,
          probability: stage.probability,
          order: stage.order,
        })),
      },
    },
    include: {
      stages: true,
    },
  });

  logger.info(
    { tenantId, pipelineId: pipeline.id },
    'Automotive pipeline created and set as default'
  );
}
```

**Verification:**
- [ ] New pipeline has isDefault: true
- [ ] Existing default pipeline now has isDefault: false
- [ ] Tenant has exactly one default pipeline after enable

---

### Task 3: Update automotive pipeline stages with proper flags

**File:** `backend/src/modules/automotive/provisioning/provisioning.service.ts`

**Update DEFAULT_AUTOMOTIVE_PIPELINE_STAGES:**
```typescript
const DEFAULT_AUTOMOTIVE_PIPELINE_STAGES = [
  { name: 'Lead', probability: 10, order: 1, color: '#6366f1' },
  { name: 'Test Drive', probability: 25, order: 2, color: '#8b5cf6' },
  { name: 'Negotiation', probability: 40, order: 3, color: '#a855f7' },
  { name: 'Trade-In Appraisal', probability: 50, order: 4, color: '#d946ef' },
  { name: 'Financing', probability: 70, order: 5, color: '#ec4899' },
  { name: 'Finalization', probability: 85, order: 6, color: '#f43f5e' },
  { name: 'Won - Delivery', probability: 100, order: 7, color: '#22c55e', isWon: true },
  { name: 'Lost', probability: 0, order: 8, color: '#ef4444', isLost: true },
];
```

**Update stage creation:**
```typescript
stages: {
  create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map(stage => ({
    name: stage.name,
    probability: stage.probability,
    order: stage.order,
    color: stage.color,
    isWon: stage.isWon || false,
    isLost: stage.isLost || false,
  })),
},
```

**Verification:**
- [ ] Won stage has isWon: true
- [ ] Lost stage has isLost: true
- [ ] Colors are industry-appropriate
- [ ] Probabilities follow sales funnel logic

---

### Task 4: Add provisioning tests

**File:** `backend/src/modules/automotive/provisioning/__tests__/provisioning.service.test.ts`

**Add/update tests:**
```typescript
describe('AutomotiveProvisioningService', () => {
  describe('enableAutomotive', () => {
    it('should create pipeline with stages without tenantId error', async () => {
      // Arrange
      const request = createMockRequest(testTenant);

      // Act
      const result = await service.enableAutomotive(request);

      // Assert
      expect(result.pipeline).toBeDefined();
      expect(result.pipeline.stages).toHaveLength(8);
      // Verify no Prisma error about tenantId
    });

    it('should set automotive pipeline as default', async () => {
      // Arrange
      const request = createMockRequest(testTenant);

      // Act
      const result = await service.enableAutomotive(request);

      // Assert
      expect(result.pipeline.isDefault).toBe(true);
    });

    it('should unset existing default pipeline', async () => {
      // Arrange
      const request = createMockRequest(testTenant);
      // Create an existing default pipeline
      await prisma.pipeline.create({
        data: {
          tenantId: testTenant.id,
          name: 'Existing Pipeline',
          isDefault: true,
          isActive: true,
        },
      });

      // Act
      await service.enableAutomotive(request);

      // Assert
      const existingPipeline = await prisma.pipeline.findFirst({
        where: { tenantId: testTenant.id, name: 'Existing Pipeline' },
      });
      expect(existingPipeline!.isDefault).toBe(false);
    });

    it('should create Won and Lost stages with proper flags', async () => {
      // Arrange
      const request = createMockRequest(testTenant);

      // Act
      const result = await service.enableAutomotive(request);

      // Assert
      const wonStage = result.pipeline.stages.find(s => s.isWon);
      const lostStage = result.pipeline.stages.find(s => s.isLost);

      expect(wonStage).toBeDefined();
      expect(wonStage!.name).toBe('Won - Delivery');
      expect(lostStage).toBeDefined();
      expect(lostStage!.name).toBe('Lost');
    });
  });
});
```

**Verification:**
- [ ] All tests pass
- [ ] Bug fix is regression-tested
- [ ] Default pipeline logic is tested

---

### Task 5: Document pipeline custom fields extension point

**File:** `backend/src/modules/automotive/provisioning/README.md` (NEW)

```markdown
# Automotive Provisioning

## Pipeline Custom Fields

The automotive pipeline supports custom fields for deal tracking. These are stored
in `Deal.pipelineFields` (JSON) and defined per-pipeline in `Pipeline.fields` (JSON).

### Suggested Automotive Custom Fields

When configuring the automotive pipeline, consider adding these custom fields:

| Field | Type | Description |
|-------|------|-------------|
| `tradeInOffered` | currency | Initial trade-in offer |
| `financeApproved` | boolean | Whether financing is approved |
| `financeAmount` | currency | Approved finance amount |
| `financeRate` | number | Interest rate |
| `deliveryDate` | date | Expected delivery date |
| `accessoriesTotal` | currency | Total accessories/add-ons |

### Extension Point

To add custom fields to the automotive pipeline during provisioning:

\`\`\`typescript
// In enableAutomotive options:
{
  pipelineFields: [
    { name: 'tradeInOffered', type: 'currency', label: 'Trade-In Offer' },
    { name: 'financeApproved', type: 'boolean', label: 'Finance Approved' },
    // ...
  ]
}
\`\`\`

This is currently not implemented but documented for future Phase 6 (F&I Products).

## Stage Customization

The default stages can be customized after creation via the Pipeline Management UI.
Automotive-specific stage suggestions:

1. **Lead** - Initial interest captured
2. **Test Drive** - Scheduled or completed test drive
3. **Negotiation** - Price and terms discussion
4. **Trade-In Appraisal** - Evaluating trade-in vehicle
5. **Financing** - Awaiting finance approval
6. **Finalization** - Paperwork and payment
7. **Won - Delivery** - Sale complete, vehicle delivered
8. **Lost** - Deal fell through
```

**Verification:**
- [ ] Documentation created
- [ ] Extension point documented
- [ ] Future work noted

---

## Files Modified

| File | Change |
|------|--------|
| `backend/src/modules/automotive/provisioning/provisioning.service.ts` | Fix bug, set default, add Won/Lost stages |
| `backend/src/modules/automotive/provisioning/__tests__/provisioning.service.test.ts` | Add tests |
| `backend/src/modules/automotive/provisioning/README.md` | NEW - Documentation |

---

## Testing Checklist

**Bug Fix:**
- [ ] Provisioning completes without Prisma error
- [ ] Stages are created successfully
- [ ] No tenantId field error

**Default Pipeline:**
- [ ] New automotive pipeline is isDefault: true
- [ ] Previous default (if any) is now isDefault: false
- [ ] Tenant has exactly one default pipeline

**Stage Flags:**
- [ ] Won stage has isWon: true
- [ ] Lost stage has isLost: true
- [ ] Moving deal to Won stage triggers vehicle SOLD
- [ ] Moving deal to Lost stage releases vehicle

**Regression:**
- [ ] Existing non-automotive tenants unaffected
- [ ] Existing automotive tenants unaffected
- [ ] disableAutomotive still works

---

## Rollback Plan

If issues occur:
1. Revert provisioning.service.ts changes
2. Run cleanup to fix any broken pipelines:
```sql
-- Fix pipelines created with tenantId in stages
-- (none should exist if bug was always present)
```

---

## Non-Automotive Impact: NONE

- Provisioning only runs for tenants enabling automotive
- Default pipeline change only affects the enabling tenant
- No changes to non-automotive pipeline behavior

---

*Plan created: 2026-01-22*
