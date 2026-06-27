# Phase 4: Enhanced Deals - Sub-Phase Breakdown

**Goal:** Connect deals to vehicles, trade-ins, and branches for complete automotive sales workflow
**Requirements:** AUTO-09, AUTO-10, AUTO-11, AUTO-12
**Depends on:** Phase 3 (Trade-In Processing)

---

## Critical Constraints

### Zero Non-Automotive Impact

All changes must be **completely invisible** to non-automotive tenants:
1. New Deal fields (vehicleId, branchId) are **nullable** - no migration breaks
2. DealTradeIn junction **already exists** (Phase 3) - no schema change needed
3. Contact.primaryBranchId is **nullable** - backward compatible
4. Vehicle status automation only triggers when `deal.vehicleId !== null`
5. Automotive pipeline is **optional** - tenants keep existing pipelines
6. All UI additions use `useAutomotiveEnabled()` conditional rendering

### Industry-Standard Deal Calculations

Based on automotive dealership best practices:

**Front-End Gross Profit:**
```
Front Gross = Selling Price - Vehicle Cost - Reconditioning - Pack
```

**Trade-In Equity:**
```
Trade-In Equity = Accepted Value - Payoff Amount (if any)
Positive Equity = Credit toward purchase
Negative Equity = Rolled into loan or paid by customer
```

**Net Deal Value:**
```
Net Deal Value = Sale Price - Trade-In Credit
Total Deal Profit = Front Gross + Back Gross (F&I) + Trade Equity
```

---

## Sub-Phase Structure

### Phase 4.1: Deal Schema Extensions
**Focus:** Database schema changes only, no business logic
**Risk:** Low (all nullable fields)
**Tasks:**
1. Add `vehicleId` FK to Deal model (nullable, indexed)
2. Add `branchId` FK to Deal model (nullable, indexed)
3. Add `Contact.primaryBranchId` FK (nullable, indexed)
4. Create migration with proper indexes
5. Update Deal response types (frontend + backend)
6. Fix provisioning.service.ts bug (tenantId in PipelineStage)

### Phase 4.2: Deal-Vehicle Linking
**Focus:** Vehicle selection and automatic status updates
**Risk:** Medium (status automation affects data)
**Tasks:**
1. Add vehicle picker component (searchable, shows stock/make/model/price)
2. Vehicle selection API validation (same tenant, not already sold)
3. Vehicle status → RESERVED when added to active deal
4. Vehicle status → SOLD when deal won (isWon stage)
5. Vehicle status → IN_STOCK when deal lost (isLost stage)
6. Vehicle status → IN_STOCK when vehicle removed from deal
7. Prevent vehicle already SOLD from being added to new deal

### Phase 4.3: Deal-TradeIn Integration
**Focus:** Use existing DealTradeIn junction, add value calculations
**Risk:** Low (junction exists, adding display logic)
**Tasks:**
1. Trade-in picker component (search by contact, VIN, registration)
2. Link/unlink trade-in to deal via DealTradeIn junction
3. Calculate net deal value (sale price - trade-in accepted value)
4. Display trade-in summary on deal (value, vehicle info)
5. Handle multiple trade-ins (sum values, show list)
6. Trade-in equity display (positive/negative indicator)

### Phase 4.4: Contact Branch Assignment
**Focus:** Optional branch association for contacts
**Risk:** Low (nullable field, optional use)
**Tasks:**
1. Branch selector on contact form (conditional on automotive enabled)
2. API update for contact with primaryBranchId validation
3. Branch filter on contacts list (automotive tenants only)
4. Branch badge display on contact cards/detail
5. Auto-suggest branch from assigned salesperson's primary branch

### Phase 4.5: Automotive Pipeline Enhancement
**Focus:** Fix provisioning, make pipeline default, add custom fields
**Risk:** Medium (isDefault logic affects existing pipelines)
**Tasks:**
1. Fix provisioning bug: remove tenantId from PipelineStage creation
2. Set automotive pipeline as isDefault when created
3. Unset other pipelines' isDefault when automotive becomes default
4. Add pipeline custom fields for automotive (documented extension point)
5. Kanban card enhancement: show vehicle thumbnail when vehicleId set

### Phase 4.6: Deal UI Enhancements
**Focus:** Display vehicle and trade-in info on deal pages
**Risk:** Low (UI additions, no data changes)
**Tasks:**
1. Vehicle card section on deal detail (photo, specs, price)
2. Trade-in section on deal detail (value, equity, vehicle info)
3. Deal form vehicle picker integration
4. Deal form trade-in picker integration
5. Kanban card vehicle thumbnail (small image, make/model)
6. Net deal value display (dynamic calculation)
7. Conditional rendering for all new UI (automotive-only)

---

## Execution Order

```
4.1 → 4.2 → 4.3 → 4.4 → 4.5 → 4.6
```

- 4.1 must complete first (schema foundation)
- 4.2 and 4.3 can theoretically parallel, but serial is safer
- 4.4 is independent after 4.1
- 4.5 fixes provisioning bug (should be early)
- 4.6 requires all others complete

---

## Key Files to Modify

### Backend
- `prisma/schema.prisma` - Deal vehicleId/branchId, Contact primaryBranchId
- `modules/deals/deal.service.ts` - Vehicle linking logic, status automation
- `modules/deals/deal.schema.ts` - Input/response schemas
- `modules/deals/deal.controller.ts` - New endpoints (link vehicle, link trade-in)
- `modules/contacts/contact.service.ts` - Branch validation
- `modules/contacts/contact.schema.ts` - primaryBranchId field
- `modules/automotive/provisioning/provisioning.service.ts` - Bug fix + default pipeline

### Frontend
- `types/api.ts` - Deal, Contact type extensions
- `hooks/api/useDeals.ts` - New mutation hooks
- `components/deals/VehiclePicker.tsx` - New component
- `components/deals/TradeInPicker.tsx` - New component
- `components/deals/DealVehicleCard.tsx` - New component
- `components/deals/DealTradeInSection.tsx` - New component
- `pages/DealDetail.tsx` - Add vehicle/trade-in sections
- `components/deals/EditDealDialog.tsx` - Vehicle/trade-in fields
- `components/contacts/ContactForm.tsx` - Branch selector
- `pages/Contacts.tsx` - Branch filter

---

## Success Criteria (from ROADMAP)

1. ✓ Deal can link to a Vehicle (vehicleId FK)
2. ✓ Vehicle status auto-updates on deal stage changes
3. ✓ Deal can link to TradeIn(s) for trade-in credit
4. ✓ Net deal value calculated (sale price - trade-in value)
5. ✓ Automotive pipeline with proper stages exists
6. ✓ Contacts can have primaryBranchId assigned
7. ✓ Deal detail shows linked vehicle and trade-in info
8. ✓ Pipeline Kanban shows vehicle thumbnail on cards

---

## Known Issues to Address

### Provisioning Bug (CRITICAL)
File: `backend/src/modules/automotive/provisioning/provisioning.service.ts`
Line 100-103:
```typescript
stages: {
  create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map(stage => ({
    tenantId,  // BUG: PipelineStage doesn't have tenantId field
    ...stage,
  })),
},
```
**Fix:** Remove `tenantId` from stage creation data.

### Pipeline isDefault Logic
Current behavior: Creates pipeline with `isDefault: false`
Required behavior: Should be `isDefault: true` AND unset any existing default

---

## Plan File Naming

- `04-01-deal-schema-extensions-PLAN.md`
- `04-02-deal-vehicle-linking-PLAN.md`
- `04-03-deal-tradein-integration-PLAN.md`
- `04-04-contact-branch-assignment-PLAN.md`
- `04-05-automotive-pipeline-enhancement-PLAN.md`
- `04-06-deal-ui-enhancements-PLAN.md`

---

*Created: 2026-01-22*
*Phase 4 consists of 6 plans with approximately 40 tasks total*
