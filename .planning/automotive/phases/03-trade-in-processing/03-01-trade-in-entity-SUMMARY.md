---
phase: 03-trade-in-processing
plan: 01
subsystem: database
tags: [prisma, postgresql, trade-in, automotive, schema-migration]

# Dependency graph
requires:
  - phase: 02-vehicle-inventory
    provides: Vehicle model with source tracking fields and FuelType/TransmissionType enums
  - phase: 01-foundation-branch-management
    provides: Branch entity for branch-based trade-in processing
provides:
  - TradeIn model with vehicle details, condition assessment, and valuation workflow
  - TradeInStatus enum (7 states: PENDING → COMPLETED workflow)
  - ConditionRating enum for vehicle condition assessment
  - TradeInContact junction table for multi-contact ownership
  - TradeInMediaItem model for condition photos with category field
  - DealTradeIn junction for multiple trade-ins per deal
  - Vehicle.sourceTradeIn relation for conversion tracking
affects: [03-02-trade-in-api, 03-03-valuation-workflow, 03-04-approval-workflow, 03-05-conversion-to-inventory]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - TradeIn follows Vehicle model structure for consistent vehicle field naming
    - TradeInContact follows DealContact pattern for multi-contact relationships
    - TradeInMediaItem follows VehicleMediaItem pattern with added category field
    - Status workflow enum pattern (PENDING → APPRAISED → APPROVED → COMPLETED)

key-files:
  created:
    - backend/prisma/migrations/20260122090646_add_trade_in_entity/migration.sql
  modified:
    - backend/prisma/schema.prisma

key-decisions:
  - "TradeIn follows Vehicle model field structure (vin, make, model, variant, year, specs) for consistency"
  - "ConditionRating enum (EXCELLENT/GOOD/FAIR/POOR) for standardized condition assessment"
  - "TradeInStatus workflow: PENDING → APPRAISED → PENDING_APPROVAL → APPROVED → COMPLETED"
  - "TradeInMediaItem includes category field (exterior/interior/damage/documents) for photo organization"
  - "DealTradeIn junction supports multiple trade-ins per deal with isPrimary flag"
  - "Vehicle.sourceTradeIn relation uses convertedVehicleId as unique foreign key for 1:1 conversion tracking"
  - "Manual migration using db execute due to shadow database limitations (following pattern from 20.13)"

patterns-established:
  - "Junction table pattern: TradeInContact follows DealContact with role and isPrimary fields"
  - "Media item pattern: TradeInMediaItem follows VehicleMediaItem with added category field for damage tracking"
  - "Condition assessment fields: exteriorCondition, interiorCondition, mechanicalCondition, overallCondition"
  - "Valuation workflow: marketValue → offeredValue → acceptedValue progression"
  - "Conversion tracking: convertedVehicleId, convertedAt, convertedBy for audit trail"

# Metrics
duration: 5min
completed: 2026-01-22
---

# Phase 3 Plan 1: Trade-In Entity and Migrations Summary

**Complete TradeIn database schema with 7-state workflow, condition assessment, valuation tracking, and Vehicle conversion support**

## Performance

- **Duration:** 5 minutes
- **Started:** 2026-01-22T09:03:45Z
- **Completed:** 2026-01-22T09:08:55Z
- **Tasks:** 6
- **Files modified:** 2 (schema.prisma + migration file)

## Accomplishments
- Complete TradeIn Prisma model with vehicle details, condition assessment, and valuation fields
- 7-state workflow (PENDING → APPRAISED → PENDING_APPROVAL → APPROVED → REJECTED → COMPLETED → CANCELLED)
- Multi-contact ownership via TradeInContact junction (owner, co-owner, representative roles)
- Condition photo tracking via TradeInMediaItem with category field (exterior/interior/damage/documents)
- Multiple trade-ins per deal support via DealTradeIn junction
- Vehicle conversion tracking with sourceTradeIn relation

## Task Commits

Each task was committed atomically:

1. **Tasks 1-5: Create TradeIn schema models** - `d048944c` (feat)
   - TradeIn model with vehicle details and condition assessment
   - TradeInContact junction table (follows DealContact pattern)
   - TradeInMediaItem model with category field
   - DealTradeIn junction for multiple trade-ins per deal
   - Vehicle.sourceTradeIn relation for conversion tracking

2. **Task 6: Run migration** - `8d3b572f` (feat)
   - Created migration manually using db execute
   - Regenerated Prisma client with new types
   - Verified all models and enums available

## Files Created/Modified
- `backend/prisma/schema.prisma` - Added TradeIn, TradeInContact, TradeInMediaItem, DealTradeIn models with enums and relations
- `backend/prisma/migrations/20260122090646_add_trade_in_entity/migration.sql` - Database migration creating all tables and indexes

## Decisions Made

**1. Vehicle field consistency**
- Copied vehicle detail field structure from Vehicle model (vin, make, model, variant, year, bodyType, engineSize, fuelType, transmission, drivetrain, mileage, colors, registrationNo)
- Ensures consistent naming and types across vehicle entities
- Rationale: Makes data transformation during conversion (TradeIn → Vehicle) straightforward

**2. Condition assessment structure**
- Four separate condition ratings: exteriorCondition, interiorCondition, mechanicalCondition, overallCondition
- ConditionRating enum: EXCELLENT, GOOD, FAIR, POOR
- Additional flags: hasServiceHistory, hasDamage, damageDescription
- Rationale: Enables detailed condition tracking for accurate valuation

**3. Valuation workflow**
- Three valuation stages: marketValue (research), offeredValue (initial offer), acceptedValue (final agreed)
- Allows tracking of negotiation progression
- Rationale: Business requirement for transparency and audit trail

**4. Status workflow design**
- 7 states: PENDING → APPRAISED → PENDING_APPROVAL → APPROVED → REJECTED → COMPLETED → CANCELLED
- PENDING_APPROVAL state for high-value trade-ins requiring manager approval
- Rationale: Supports business workflow with approval gates

**5. Media category field**
- TradeInMediaItem includes category field: "exterior", "interior", "damage", "documents"
- Extends VehicleMediaItem pattern with trade-in-specific categorization
- Rationale: Enables organized photo galleries for condition assessment

**6. Conversion tracking**
- convertedVehicleId with @unique constraint for 1:1 relation
- convertedAt and convertedBy for audit trail
- Vehicle.sourceTradeIn relation for bidirectional tracking
- Rationale: Maintains full audit trail when trade-in becomes inventory

**7. Manual migration approach**
- Used db execute + migrate resolve pattern (from decision 20.13)
- Avoids shadow database limitations in Supabase environment
- Rationale: Shadow database migrations fail on older migrations, manual approach is reliable

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

**Shadow database migration failure**
- Issue: `prisma migrate dev` failed with "table conversations does not exist" in shadow database
- Resolution: Used manual migration approach with `db execute` + `migrate resolve` (following pattern from 20.13)
- Impact: No functionality change, just different migration execution method

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

**Ready for Phase 3 Plan 2 (Trade-In API):**
- TradeIn model available with all required fields
- TradeInStatus and ConditionRating enums ready for validation
- TradeInContact junction ready for multi-contact support
- TradeInMediaItem ready for photo upload integration
- DealTradeIn junction ready for deal association

**Schema patterns established:**
- Vehicle field structure consistent and ready for reuse
- Condition assessment fields ready for form validation
- Status workflow ready for state machine implementation
- Conversion tracking fields ready for inventory integration

**No blockers or concerns.**

---
*Phase: 03-trade-in-processing*
*Completed: 2026-01-22*
