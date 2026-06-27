# Trade-In Workflow Redesign

> **Status**: ✅ Implemented (Phases 1-3.1 Complete)
> **Created**: 2026-02-11
> **Last Updated**: 2026-02-12

## Implementation Status

| Phase | Status | Notes |
|-------|--------|-------|
| **Phase 1: Tenant Settings** | ✅ Complete | Settings page at `/settings/automotive` |
| **Phase 2: Overview Tab Redesign** | ✅ Complete | 147 unit tests |
| **Phase 2.5: Inline Photo Management** | ✅ Complete | Photo slot system with 20 types, 6 required |
| **Phase 2.6: Tab Restructure** | ✅ Complete | Document slot system, view-only gallery |
| **Phase 3: Contact Source Handling** | ✅ Complete | 3 sources: Deal, Contact DB, Cold (inline creation) |
| **Phase 3.1: Deal-Trade-In Linking** | ✅ Complete | Link any status, "Create New" option in picker |
| Phase 4: Auto-Progression Logic | Pending | |
| Phase 5: SA Compliance Tracking | Pending | |

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Industry Research](#industry-research)
3. [Current Implementation](#current-implementation)
4. [Proposed Architecture](#proposed-architecture)
5. [Stage-Aware Workflow Form](#stage-aware-workflow-form)
6. [Tenant Configuration System](#tenant-configuration-system)
7. [Implementation Plan](#implementation-plan)

---

## Executive Summary

### Problem Statement

The current trade-in detail page is a generic "vehicle detail page with editable fields". It doesn't guide users through the appraisal workflow or communicate:
- What's required NOW to progress
- What's optional/informational
- What's locked until a later stage

### Solution

Transform the trade-in detail page into a **stage-aware guided workflow form** where:
- The UI itself communicates requirements per stage
- Fields auto-save on blur with debounce
- Stage progression is event-driven (completing fields triggers transitions)
- Requirements are configurable per tenant

### Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Layout | Keep tabs, Overview = workflow form | User familiarity + dedicated tabs for deep-dive |
| Auto-save | On blur with 300ms debounce | Balance between responsiveness and API load |
| Photo requirements | Configurable per tenant | Different dealerships have different standards |
| Stage 1 editability | Lock core fields after appraisal | Industry standard - vehicle identity confirmed |
| Contact source | 3 sources: Deal, Contact DB, Cold | Flexibility for different intake scenarios |

---

## Industry Research

### Sources Consulted

- [CDK Global - 4 Requirements for Modern Dealer Appraisal Software 2025](https://www.cdkglobal.com/insights/4-requirements-modern-dealer-appraisal-software-2025)
- [AutoRaptor - 5 Must-Have Features for Dealer Appraisal Software](https://www.autoraptor.com/blog/dealer-appraisal-software-5-must-have-features-for-accurate-appraisals/)
- [Ravin AI - Trade-In Appraisal Process Explained](https://www.ravin.ai/blog/the-trade-in-appraisal-process-at-a-dealership-explained)
- [vAuto Provision](https://www.vauto.com/products/provision/)
- [NaTIS Ownership Transfer Process](https://imotonews.co.za/2025/09/06/how-to-transfer-car-ownership-in-south-africa-step-by-step-via-natis/)
- [SA Roadworthy Certificate Requirements](https://www.autotrader.co.za/cars/news-and-advice/buying-a-car/roadworthy-certificate-in-south-africa-complete-guide/16447)

### Key Findings

#### 1. Field Editability (Industry Standard)

| Stage | Editability | Rationale |
|-------|-------------|-----------|
| **Intake** | Fully editable | VIN decode may have errors, customer corrections |
| **Appraisal Complete** | Core vehicle locked, condition editable | Vehicle identity confirmed, but reconditioning may refine |
| **Approved** | All locked except final value | Approval based on specific vehicle + condition |
| **Post-Purchase** | Read-only + addendum | Audit trail; reconditioning adds notes, not changes |

**Recommendation**: Lock core vehicle fields (VIN, Make, Model, Year, Registration) after appraisal completion. Allow condition/notes editing until approved.

#### 2. Modern DMS Requirements (CDK Global 2025)

1. **AI-Powered Digital Inspection** - VIN barcode scans, photo uploads, mobile-first
2. **Real-Time Market Data Integration** - Local comparables, auction results, regional variations
3. **Integrated Workflow System** - Connected to CRM, real-time collaboration, smarter handoffs
4. **Cost-to-Market Analysis** - Flag unprofitable acquisitions before offer

#### 3. South Africa Compliance Requirements

| Requirement | Details | Timing |
|-------------|---------|--------|
| **Roadworthy Certificate** | Required for ownership transfer | Valid 60 days from issue |
| **NaTIS Transfer** | Register within 21 days of ownership change | Legal deadline |
| **Finance Clearance** | Lien holder must release vehicle | Before sale completion |
| **Vehicle Status Codes** | New (1), Used (2), Rebuilt (3) | NaTIS system |

---

## Current Implementation

### What Exists

| Component | Status | Notes |
|-----------|--------|-------|
| **TradeInDetail.tsx** | ✅ Complete | Two-column layout, tabs, header with actions |
| **OverviewTab.tsx** | ✅ Complete | Specs grid, condition summary, notes display |
| **AppraisalTab.tsx** | ✅ Complete | Full form with condition + valuation fields |
| **FinanceTab.tsx** | ✅ Complete | Finance info, settlement, clearance workflow |
| **GalleryTab.tsx** | ✅ Complete | Media upload/display |
| **ActivityTab.tsx** | ✅ Complete | Activity history |
| **TradeInProfilePanel.tsx** | ✅ Complete | Left sidebar with summary |
| **TradeInStatusBadge.tsx** | ✅ Complete | Editable dropdown with valid transitions |
| **All API Hooks** | ✅ Complete | CRUD, status, approval, finance, clearance |

### What's Missing

1. **Auto-progression logic** - Status changes require manual button clicks
2. ~~**Field validation per stage**~~ - ✅ Implemented in useTradeInWorkflow
3. ~~**Visual progress indicators**~~ - ✅ WorkflowProgress component with "X of Y complete"
4. ~~**Tenant configuration**~~ - ✅ Settings page at /settings/automotive
5. **Contact source flexibility** - Always requires existing contact
6. ~~**Inline photo management**~~ - ✅ PhotoSlotsGrid in AppraisalStage
7. **Tab restructure** - Remove duplicate Appraisal/Finance tabs, add Documents tab

---

## Proposed Architecture

### Stage-Aware Form vs Current Tabs

```
CURRENT                           PROPOSED
─────────────────────────────     ─────────────────────────────
┌─────────────────────────┐       ┌─────────────────────────┐
│ [Overview] [Appraisal]  │       │ [Overview] [Appraisal]  │
│ [Finance] [Gallery]     │       │ [Finance] [Gallery]     │
├─────────────────────────┤       ├─────────────────────────┤
│                         │       │ Progress: ████░░ 3/5    │
│  Static display of      │       ├─────────────────────────┤
│  vehicle information    │       │ STAGE 1: INTAKE    ✓    │
│                         │       │ (collapsed, complete)   │
│  No guidance on what    │       ├─────────────────────────┤
│  to do next             │       │ STAGE 2: APPRAISAL ◐    │
│                         │       │ • Exterior *    [Good]  │
│  Manual status changes  │       │ • Interior *    [Fair]  │
│                         │       │ • Mechanical *  [___]   │
│                         │       │ • Offered *     [___]   │
│                         │       │ • Photos *      2/4     │
│                         │       │                         │
│                         │       │ [Complete Appraisal →]  │
│                         │       ├─────────────────────────┤
│                         │       │ STAGE 3: APPROVAL  🔒   │
│                         │       │ (locked until stage 2)  │
└─────────────────────────┘       └─────────────────────────┘
```

### Contact Source Handling

```typescript
type ContactSource =
  | { type: 'deal'; dealId: string }       // From existing deal
  | { type: 'contact'; contactId: string } // From contact database
  | { type: 'cold'; contactData: {...} }   // New contact created inline

// Component renders appropriate UI based on source
<ContactSourceSelector
  value={contactSource}
  onChange={setContactSource}
  dealId={linkedDealId}  // Pre-fill if coming from deal
/>
```

**Behavior:**
- If trade-in created from Deal page → auto-linked, show deal reference
- If created standalone → show search + "Create New" option
- Contact is **required** at intake (can't proceed without)

---

## Stage-Aware Workflow Form

### Stage Definitions

```typescript
enum TradeInStage {
  INTAKE = 'INTAKE',           // Stage 1: Basic info capture
  APPRAISAL = 'APPRAISAL',     // Stage 2: Condition + valuation
  APPROVAL = 'APPROVAL',        // Stage 3: Manager review
  FINANCE = 'FINANCE',          // Stage 4: Finance & compliance
  COMPLETION = 'COMPLETION'     // Stage 5: Disposition
}

// Maps to existing TradeInStatus enum
const STAGE_TO_STATUS_MAP = {
  INTAKE: ['PENDING'],
  APPRAISAL: ['PENDING', 'APPRAISED'],
  APPROVAL: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED'],
  FINANCE: ['APPROVED'],
  COMPLETION: ['COMPLETED', 'CANCELLED']
}
```

### Stage 1: Intake

**Required Fields:**
- Contact (from Deal, Contact DB, or Cold)
- Branch
- Make, Model, Year
- Mileage

**Optional Fields:**
- VIN (recommended for NaTIS lookup)
- Registration Number
- Variant, Body Type, Colors
- Customer Notes

**Editability:** Fully editable until appraisal complete

### Stage 2: Appraisal

**Required Fields (Configurable):**
- All 4 condition ratings (exterior, interior, mechanical, overall)
- Offered value
- Minimum 4 photos (configurable)
- If hasDamage=true → damage description required

**Optional Fields:**
- Market value (reference)
- Service history checkbox
- Appraisal notes

**Progression Trigger:** When all required fields filled → enable "Complete Appraisal" button

### Stage 3: Approval

**For Manager:**
- Accepted value (can differ from offered)
- Approval/rejection notes

**Auto-Approval:** If offeredValue < tenant.approvalThreshold → auto-approve

**Progression:** Manager clicks Approve/Reject buttons (already implemented)

### Stage 4: Finance & Compliance

**If hasOutstandingFinance:**
- Lien holder details
- Settlement amount/method
- Clearance status workflow

**SA Compliance (Configurable):**
- [ ] Roadworthy Certificate (valid 60 days)
- [ ] NaTIS Status Clear
- [ ] Finance Clearance Letter

### Stage 5: Completion

**Disposition Options:**
- Link to Deal (if selling with vehicle)
- Convert to Inventory (for resale)
- Mark as Wholesale (auction/trade)

---

## Tenant Configuration System

### Data Model

The Tenant model already has a `settings Json` field. We'll store trade-in configuration there:

```typescript
interface TenantSettings {
  // Existing settings...

  tradeIn?: TradeInSettings;
}

interface TradeInSettings {
  // Photo Requirements
  minPhotosRequired: number;           // default: 4
  requireDamagePhotos: boolean;        // default: true when hasDamage

  // Appraisal Requirements
  requireAllConditionRatings: boolean; // default: true
  requireVinBeforeAppraisal: boolean;  // default: true (SA: yes)
  requiredConditionRatings: ('exterior' | 'interior' | 'mechanical' | 'overall')[];

  // Approval Workflow
  approvalThreshold: number | null;    // auto-approve below this value (ZAR)
  requireManagerApproval: boolean;     // default: true above threshold

  // SA Compliance
  requireRoadworthy: boolean;          // default: true for SA
  roadworthyValidityDays: number;      // default: 60
  enforceNatisDeadline: boolean;       // 21-day warning
  requireFinanceClearance: boolean;    // default: true if hasOutstandingFinance

  // Field Locking
  lockVehicleAfterAppraisal: boolean;  // default: true
  lockConditionAfterApproval: boolean; // default: true
}
```

### Default Values

```typescript
const DEFAULT_TRADE_IN_SETTINGS: TradeInSettings = {
  // Photo Requirements
  minPhotosRequired: 4,
  requireDamagePhotos: true,

  // Appraisal Requirements
  requireAllConditionRatings: true,
  requireVinBeforeAppraisal: true,
  requiredConditionRatings: ['exterior', 'interior', 'mechanical', 'overall'],

  // Approval Workflow
  approvalThreshold: 150000, // R150,000 - auto-approve below
  requireManagerApproval: true,

  // SA Compliance
  requireRoadworthy: true,
  roadworthyValidityDays: 60,
  enforceNatisDeadline: true,
  requireFinanceClearance: true,

  // Field Locking
  lockVehicleAfterAppraisal: true,
  lockConditionAfterApproval: true,
}
```

---

## Implementation Plan

### Phase 1: Tenant Settings Infrastructure

**Files to Create/Modify:**

| File | Action | Description |
|------|--------|-------------|
| `frontend/src/pages/settings/AutomotivePage.tsx` | Create | New settings page for automotive config |
| `frontend/src/components/settings/TradeInSettings.tsx` | Create | Trade-in specific settings form |
| `frontend/src/hooks/api/useTenant.ts` | Modify | Add trade-in settings types |
| `frontend/src/types/tenant.ts` | Create/Modify | TradeInSettings interface |
| `frontend/src/pages/SettingsLanding.tsx` | Modify | Add automotive settings card |
| `frontend/src/App.tsx` | Modify | Add route for automotive settings |

**Backend (if needed):**
- No schema changes needed - uses existing `Tenant.settings` JSON field
- May need to add validation in tenant update endpoint

### Phase 2: Overview Tab Redesign

**Files to Create/Modify:**

| File | Action | Description |
|------|--------|-------------|
| `frontend/src/components/trade-in-detail/tabs/OverviewTab.tsx` | Rewrite | Stage-aware workflow form |
| `frontend/src/components/trade-in-detail/WorkflowProgress.tsx` | Create | Progress indicator component |
| `frontend/src/components/trade-in-detail/StageSection.tsx` | Create | Collapsible stage section |
| `frontend/src/components/trade-in-detail/FieldStatus.tsx` | Create | Required/complete indicator |
| `frontend/src/hooks/useTradeInWorkflow.ts` | Create | Workflow state management |
| `frontend/src/hooks/useAutoSave.ts` | Create | Debounced auto-save hook |

### Phase 3: Contact Source Handling

**Files to Create/Modify:**

| File | Action | Description |
|------|--------|-------------|
| `frontend/src/components/trade-in/ContactSourceSelector.tsx` | Create | Contact source picker |
| `frontend/src/pages/trade-ins/TradeInCreate.tsx` | Modify | Support 3 contact sources |
| `backend/src/modules/automotive/trade-in/trade-in.schema.ts` | Modify | Add cold contact support |
| `backend/src/modules/automotive/trade-in/trade-in.service.ts` | Modify | Handle contact creation |

### Phase 4: Auto-Progression Logic

**Files to Modify:**

| File | Action | Description |
|------|--------|-------------|
| `frontend/src/components/trade-ins/TradeInAppraisalForm.tsx` | Modify | Auto-detect completion |
| `backend/src/modules/automotive/trade-in/trade-in.service.ts` | Modify | Add progression triggers |
| `frontend/src/hooks/api/useTradeIns.ts` | Modify | Handle auto-progression responses |

### Phase 5: SA Compliance Tracking

**Files to Create/Modify:**

| File | Action | Description |
|------|--------|-------------|
| `frontend/src/components/trade-in-detail/ComplianceChecklist.tsx` | Create | SA compliance UI |
| `backend/prisma/schema.prisma` | Modify | Add compliance fields if needed |

---

## Phase 2.5: Inline Photo Management System

### Overview

Implemented a typed photo slot system for trade-in appraisal. Photos are uploaded inline from the workflow form (AppraisalStage) but viewable in the Gallery tab.

### Photo Types (20 total, 6 required)

| Group | Types | Required |
|-------|-------|----------|
| **Corners** | front_left, front_right, rear_left, rear_right | ✅ All 4 |
| **Identity** | vin_plate, odometer | ✅ Both |
| **Interior** | dashboard, interior_front, interior_rear, cargo | No |
| **Exterior** | front_direct, rear_direct, driver_side, passenger_side, engine_bay | No |
| **Tires** | tire_front_left, tire_front_right, tire_rear_left, tire_rear_right | No |
| **Damage** | damage (unlimited) | When hasDamage=true |

### Document Types (8 total)

| Type | Description | Has Expiry |
|------|-------------|------------|
| roadworthy_certificate | RWC for ownership transfer | ✅ 60 days |
| finance_clearance_letter | Lien holder release | No |
| natis_document | NaTIS ownership docs | No |
| registration_document | Vehicle registration | No |
| service_history | Maintenance records | No |
| purchase_agreement | Signed agreement | No |
| settlement_letter | Finance settlement | No |
| other | Miscellaneous docs | No |

### Files Created

| File | Purpose |
|------|---------|
| `types/trade-in-media.ts` | Type definitions, slot configs, utility functions |
| `workflow/PhotoSlot.tsx` | Single photo upload slot with drag-drop |
| `workflow/PhotoSlotsGrid.tsx` | Collapsible grid organized by group |
| `hooks/usePhotoSlots.ts` | State management for photo uploads |
| `tests/types/trade-in-media.test.ts` | 15 unit tests for type utilities |

### Integration Points

```
AppraisalStage.tsx
    └── PhotoSlotsGrid
            └── PhotoSlot (×20)
                    └── useTradeInMedia (existing hook)

Gallery/Documents tabs
    └── TradeInMediaGallery
            └── getBaseCategory() maps extended types → base categories for filtering
```

### Backend Changes

Extended `mediaCategoryEnum` in `trade-in-media.schema.ts` to accept all 28 photo/document types.

---

## Phase 2.6: Tab Restructure (COMPLETE)

### Overview

Restructured tabs to eliminate redundancy between Overview workflow form and dedicated Appraisal/Finance tabs. Documents are now uploaded inline from the FinanceStage and viewed in a dedicated Documents tab.

### Final Tab Structure

| Tab | Purpose | Upload? |
|-----|---------|---------|
| **Overview** | Workflow form (all stages) | Yes (photos in Appraisal, docs in Finance) |
| **Gallery** | View photos only | No (view-only) |
| **Documents** | View compliance docs | No (view-only) |
| **Activity** | Activity history | No |

### Files Created

| File | Purpose |
|------|---------|
| `tabs/DocumentsTab.tsx` | View-only document display with download links |
| `workflow/DocumentSlot.tsx` | Single document upload slot with drag-drop |
| `workflow/DocumentSlotsGrid.tsx` | Grid of document slots with progress |
| `hooks/useDocumentSlots.ts` | State management for document uploads |

### Files Modified

| File | Changes |
|------|---------|
| `tabs/index.ts` | Removed AppraisalTab/FinanceTab exports, added DocumentsTab |
| `pages/trade-ins/TradeInDetail.tsx` | Updated tab config to 4 tabs |
| `tabs/GalleryTab.tsx` | Added viewOnly and photosOnly props |
| `components/trade-ins/TradeInMediaGallery.tsx` | Added viewOnly/photosOnly props |
| `workflow/FinanceStage.tsx` | Added document upload section |
| `tabs/OverviewTab.tsx` | Pass document props to FinanceStage |

### Files Deleted

- `tabs/AppraisalTab.tsx` (duplicate of AppraisalStage in workflow)
- `tabs/FinanceTab.tsx` (duplicate of FinanceStage in workflow)

### Test Coverage

| Test File | Tests |
|-----------|-------|
| `tests/components/trade-in-detail/tabs/DocumentsTab.test.tsx` | 8 tests |
| `tests/hooks/useDocumentSlots.test.ts` | 15 tests |
| Updated `FinanceStage.test.tsx` | Added mediaItems/document handler props |
| Updated `AppraisalStage.test.tsx` | Updated props for new API |

**Total**: 209 tests passing across 18 test files

---

## Phase 3: Contact Source Handling (COMPLETE)

### Overview

Implemented flexible contact selection for trade-in creation. Supports three scenarios:
1. **From Deal** - Contact auto-filled when creating from a deal's Trade-Ins tab
2. **From Contact DB** - Search and select existing contacts
3. **Cold** - Create new contact inline without leaving the form

### Key Design Decision

Cold contacts are created in the database first (via `useCreateContact`), then the `contactId` is used for trade-in creation. This avoids backend schema changes - by submission time, all contacts exist in the DB.

### Files Created

| File | Purpose |
|------|---------|
| `components/trade-in/ContactSourceSelector.tsx` | Main component with search, selection, and inline creation dialog |
| `tests/components/trade-in/ContactSourceSelector.test.tsx` | 27 unit tests |

### Files Modified

| File | Changes |
|------|---------|
| `components/trade-ins/TradeInForm.tsx` | Replaced contact dropdown with `ContactSourceSelector` |
| `pages/trade-ins/TradeInCreate.tsx` | Added `?dealId=` URL param support for deal context |
| `tests/setup.ts` | Fixed ResizeObserver mock for cmdk component |

### Component API

```typescript
interface ContactSourceSelectorProps {
  value: string | null              // Selected contact ID
  onChange: (contactId: string | null) => void
  dealContext?: DealContext | null  // Pre-fill from deal
  placeholder?: string
  disabled?: boolean
  error?: string
}

interface DealContext {
  dealId: string
  dealName: string
  contact: {
    id: string
    firstName: string
    lastName: string
    email?: string | null
    phone?: string | null
  }
}
```

### Usage Examples

```typescript
// Standard selection (from Contact DB or Cold)
<ContactSourceSelector
  value={contactId}
  onChange={setContactId}
  placeholder="Select customer..."
/>

// From Deal context (read-only display)
<ContactSourceSelector
  value={contactId}
  onChange={setContactId}
  dealContext={{
    dealId: 'deal-123',
    dealName: 'Toyota Corolla Sale',
    contact: { id: 'c-1', firstName: 'John', lastName: 'Doe', email: 'john@example.com' }
  }}
/>
```

### URL Parameters

Trade-in creation page now supports:
- `/trade-ins/new` - Standard creation with contact search
- `/trade-ins/new?dealId=xxx` - Creation with deal context (contact pre-filled)

### Test Coverage

| Test File | Tests |
|-----------|-------|
| `tests/components/trade-in/ContactSourceSelector.test.tsx` | 27 tests |

**Total**: 236 tests passing across 19 test files

---

## Phase 3.1: Deal-Trade-In Linking (COMPLETE)

### Overview

Enhanced the trade-in to deal linking workflow to support:
1. Linking trade-ins in any status (not just APPROVED/COMPLETED)
2. Creating new trade-ins directly from the deal page
3. Clear visual indicators for pending valuations

### Business Logic

**Key insight:** Unappraised trade-ins contribute R0 to deal value calculations. This allows sales staff to link trade-ins early while appraisal is in progress, without affecting deal financials until valuation is complete.

```typescript
// Backend: deal.service.ts
const tradeInTotal = tradeIns.reduce((sum, ti) => {
  const value = ti.tradeIn.acceptedValue ?? ti.tradeIn.offeredValue ?? 0;
  return sum + value;
}, 0);
// PENDING trade-ins have null values → contribute 0
```

### Changes Made

**Backend:**
| File | Change |
|------|--------|
| `backend/src/modules/automotive/trade-in/trade-in.service.ts` | Changed `listAvailableForDeal` filter from `status: { in: ['APPROVED', 'COMPLETED'] }` to `status: { notIn: ['CANCELLED'] }` |

**Frontend:**
| File | Change |
|------|--------|
| `frontend/src/components/deals/TradeInPicker.tsx` | Added "Create New Trade-In" button linking to `/trade-ins/new?dealId=xxx` |
| `frontend/src/components/deals/TradeInPicker.tsx` | Show "Pending valuation" for unappraised trade-ins |
| `frontend/src/components/deals/TradeInPicker.tsx` | Improved empty state messaging |
| `frontend/tests/components/deals/TradeInPicker.test.tsx` | New test file with 15 tests |

### User Flow

**From Deal Page:**
1. Click "Add" on Trade-Ins tab
2. TradeInPicker opens showing ALL non-cancelled trade-ins
3. PENDING trade-ins show "Pending valuation" instead of R0
4. User can link any trade-in OR click "Create New Trade-In"
5. "Create New" navigates to `/trade-ins/new?dealId=xxx` (contact pre-filled)

**After Creation:**
1. New trade-in starts in PENDING status
2. Can immediately be linked to the deal
3. Shows "Pending valuation" in deal summary
4. Once appraised, value updates automatically

### Test Coverage

| Test File | Tests |
|-----------|-------|
| `tests/components/deals/TradeInPicker.test.tsx` | 15 tests |

---

## Next Steps

1. ~~**Review this document**~~ - ✅ Approach confirmed
2. ~~**Create Settings Page**~~ - ✅ Phase 1 implemented
3. ~~**Iterate on Overview Tab**~~ - ✅ Phase 2 implemented with 147 tests
4. ~~**Inline Photo Management**~~ - ✅ Phase 2.5 implemented
5. ~~**Tab Restructure**~~ - ✅ Phase 2.6 implemented with 209 total tests
6. ~~**Phase 3: Contact Source Handling**~~ - ✅ Phase 3 implemented with 236 total tests
7. ~~**Phase 3.1: Deal-Trade-In Linking**~~ - ✅ Phase 3.1 implemented
8. **Test with real workflow** - Validate with dealership staff
9. **Phase 4: Auto-Progression Logic** - Automatic status transitions
10. **Phase 5: SA Compliance Tracking** - Roadworthy, NaTIS, Finance clearance

---

## Appendix: Existing Codebase Patterns

### Settings Page Pattern

```typescript
// Page wrapper with breadcrumbs
<SettingsPageWrapper
  title="Automotive"
  description="Configure automotive-specific settings"
  breadcrumbs={[{ label: 'Automotive' }]}
  maxWidth="2xl"
>
  <TradeInSettings />
</SettingsPageWrapper>
```

### Settings Section Pattern

```typescript
<SettingsSection
  title="Photo Requirements"
  description="Configure minimum photo requirements for trade-in appraisals"
>
  {/* Form fields */}
</SettingsSection>
```

### Form Change Detection Pattern

```typescript
const [hasChanges, setHasChanges] = useState(false)

// Initialize form when data loads
useEffect(() => {
  if (tenant?.settings?.tradeIn) {
    setFormData(tenant.settings.tradeIn)
    setHasChanges(false)
  }
}, [tenant])

// Only send changed fields on submit
const handleSubmit = async () => {
  const updates = { settings: { ...tenant.settings, tradeIn: formData } }
  await updateTenant.mutateAsync(updates)
}
```

### Tenant Settings Update Pattern

```typescript
// Uses existing PATCH /tenants/current endpoint
const updateTenant = useUpdateTenant()

await updateTenant.mutateAsync({
  settings: {
    ...existingSettings,
    tradeIn: newTradeInSettings
  }
})
```
