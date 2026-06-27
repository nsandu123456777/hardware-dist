---
phase: 01
plan: 01-03
subsystem: automotive/branch-management
tags: [branch-staff, assignments, many-to-many, primary-branch, typescript]

# Dependency graph
requires:
  - 01-02  # Branch entity must exist
provides:
  - branch-staff-junction-table
  - staff-assignment-api
  - primary-branch-enforcement
affects:
  - 01-04  # Future branch-based features (inventory, service)

# Tech tracking
tech-stack:
  added: []  # Uses existing Prisma, Fastify, TypeScript
  patterns:
    - Many-to-many junction table pattern
    - Primary flag enforcement (only one per user)
    - Bulk assignment operations
    - Nested route registration

# File tracking
key-files:
  created:
    - backend/prisma/migrations/20260121_add_branch_staff/migration.sql
    - backend/src/modules/automotive/branch-staff/branch-staff.schema.ts
    - backend/src/modules/automotive/branch-staff/branch-staff.service.ts
    - backend/src/modules/automotive/branch-staff/branch-staff.controller.ts
    - backend/src/modules/automotive/branch-staff/branch-staff.routes.ts
    - backend/src/modules/automotive/branch-staff/index.ts
    - backend/src/modules/automotive/branch-staff/__tests__/branch-staff.service.test.ts
  modified:
    - backend/prisma/schema.prisma
    - backend/src/modules/automotive/branch/branch.routes.ts
    - backend/src/modules/automotive/automotive.routes.ts
    - backend/src/constants/permissions.ts

# Decisions
decisions:
  - decision: Use junction table (not array field on Branch)
    rationale: Supports additional assignment metadata (role, dates, assigner)
    alternatives: Array of userIds on Branch model (loses metadata)
  - decision: Enforce one primary branch per user
    rationale: Clear default context for branch-specific operations
    alternatives: No primary flag (ambiguous default branch)
  - decision: Cascade delete on branch/user deletion
    rationale: Assignments are meaningless without branch or user
    alternatives: Soft delete or orphan prevention
  - decision: Nested routes at /branches/:branchId/staff
    rationale: RESTful hierarchy, staff scoped to branch
    alternatives: Flat routes at /branch-staff
  - decision: Separate route for user's branches at /users/:userId/branches
    rationale: Different perspective - list all branches for a user
    alternatives: Query param on staff endpoint

# Metrics
duration: 9.1 min
completed: 2026-01-21
---

# Phase 01 Plan 01-03: BranchStaff and Staff Assignment Summary

**One-liner:** Many-to-many junction table connecting users to branches with role assignments, primary branch enforcement, and bulk operations

## What Was Built

Created a comprehensive staff assignment system that:
- Defines BranchStaff junction table (Branch ↔ User many-to-many)
- Supports optional branch-specific roles and assignment dates
- Enforces one primary branch per user (auto-updates on change)
- Provides single and bulk assignment operations
- Exposes nested REST API at `/branches/:branchId/staff` and `/users/:userId/branches`
- Includes 19 unit tests covering all service methods

## Files Created

| File | Purpose | Lines |
|------|---------|-------|
| `backend/prisma/migrations/20260121_add_branch_staff/migration.sql` | Database migration | 45 |
| `backend/src/modules/automotive/branch-staff/branch-staff.schema.ts` | Zod schemas and types | 97 |
| `backend/src/modules/automotive/branch-staff/branch-staff.service.ts` | Business logic | 398 |
| `backend/src/modules/automotive/branch-staff/branch-staff.controller.ts` | HTTP handlers | 75 |
| `backend/src/modules/automotive/branch-staff/branch-staff.routes.ts` | Route definitions | 56 |
| `backend/src/modules/automotive/branch-staff/index.ts` | Module exports | 4 |
| `backend/src/modules/automotive/branch-staff/__tests__/branch-staff.service.test.ts` | Unit tests | 524 |

**Total:** 1,199 lines

## Files Modified

- `backend/prisma/schema.prisma`: Added BranchStaff model + User relations
- `backend/src/modules/automotive/branch/branch.routes.ts`: Registered nested staff routes
- `backend/src/modules/automotive/automotive.routes.ts`: Registered user branch routes
- `backend/src/constants/permissions.ts`: Added branchStaff permissions to system roles

## Key Implementation Details

### Database Schema

```prisma
model BranchStaff {
  id              String       @id @default(uuid())
  branchId        String       @map("branch_id")
  userId          String       @map("user_id")

  // Assignment details
  isPrimary       Boolean      @default(false) @map("is_primary")
  branchRole      String?      @map("branch_role")
  startDate       DateTime     @default(now()) @map("start_date")
  endDate         DateTime?    @map("end_date")

  // Audit
  assignedBy      String       @map("assigned_by")
  createdAt       DateTime     @default(now()) @map("created_at")
  updatedAt       DateTime     @updatedAt @map("updated_at")

  // Relations + constraints
  @@unique([branchId, userId])
  @@index([userId, isPrimary])  // Fast primary branch lookup
}
```

### Service Methods

- **listByBranch**: Paginated staff list with filters (search, isPrimary)
- **listByUser**: All branches for a user (ordered by isPrimary)
- **assign**: Assign user to branch (handles primary flag enforcement)
- **bulkAssign**: Assign multiple users at once (skips duplicates)
- **update**: Modify assignment (role, isPrimary, endDate)
- **setPrimaryBranch**: Set user's primary branch (removes from others)
- **remove**: Remove user from branch

### Primary Branch Enforcement

When `isPrimary: true` is set:
1. Remove primary flag from user's other branches
2. Set new assignment as primary
3. Ensures exactly one primary branch per user

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/v1/automotive/branches/:branchId/staff` | List branch staff |
| POST | `/v1/automotive/branches/:branchId/staff` | Assign user to branch |
| POST | `/v1/automotive/branches/:branchId/staff/bulk` | Bulk assign users |
| PATCH | `/v1/automotive/branches/:branchId/staff/:userId` | Update assignment |
| DELETE | `/v1/automotive/branches/:branchId/staff/:userId` | Remove from branch |
| GET | `/v1/automotive/users/:userId/branches` | List user's branches |
| POST | `/v1/automotive/users/:userId/branches/:branchId/primary` | Set primary branch |

### Permissions

Added `branchStaff` resource to system roles:
- **Owner**: * (all actions via wildcard)
- **Admin**: read, create, update, delete
- **Manager**: read, create, update, delete
- **User**: read (view assignments only)

## Test Coverage

**Unit Tests (19):**
- listByBranch: returns staff for branch only
- listByBranch: respects pagination and filters
- listByBranch: throws NotFoundError for non-existent branch
- listByUser: returns user's branch assignments
- listByUser: throws NotFoundError for user not in tenant
- assign: creates new assignment
- assign: throws NotFoundError for non-existent branch/user
- assign: throws ConflictError for duplicate assignment
- assign: handles primary flag correctly
- bulkAssign: creates multiple assignments
- bulkAssign: skips already assigned users
- bulkAssign: throws BadRequestError for invalid users
- update: modifies assignment
- update: throws NotFoundError for non-existent assignment
- setPrimaryBranch: updates primary flag
- setPrimaryBranch: throws NotFoundError for non-existent assignment
- remove: deletes assignment
- remove: throws NotFoundError for non-existent assignment

All 19 tests passing.

## Commits

| Hash | Message |
|------|---------|
| cb31b494 | feat(01-03): add BranchStaff model and migration |
| 39401eac | feat(01-03): add BranchStaff Zod schemas |
| e1eb830f | feat(01-03): add BranchStaff service |
| 91234524 | feat(01-03): add BranchStaff controller |
| 3d3c7db7 | feat(01-03): add BranchStaff routes |
| d62f203e | feat(01-03): register BranchStaff routes |
| 3a92716a | feat(01-03): add BranchStaff module index |
| 7d18407d | feat(01-03): add branchStaff permissions to system roles |
| c39fdbf8 | test(01-03): add BranchStaff service unit tests |
| 11d148ec | fix(01-03): fix TypeScript compilation errors |

## Deviations from Plan

None - plan executed exactly as written.

## Next Phase Readiness

**Ready for 01-04 (Future branch-based features):**
- Staff assignment infrastructure complete
- Primary branch enforcement working
- Bulk operations available
- Comprehensive test coverage
- API endpoints following RESTful conventions

**No blockers identified.**

## Usage Examples

### Assign user to branch
```typescript
POST /v1/automotive/branches/branch-123/staff
{
  "userId": "user-456",
  "isPrimary": true,
  "branchRole": "Salesperson",
  "startDate": "2024-01-01T00:00:00Z"
}
```

### List user's branches
```typescript
GET /v1/automotive/users/user-456/branches
// Returns:
{
  "branches": [
    {
      "id": "staff-1",
      "branchId": "branch-123",
      "isPrimary": true,
      "branchRole": "Salesperson",
      "branch": {
        "id": "branch-123",
        "name": "Johannesburg North",
        "code": "JHB-N",
        "city": "Johannesburg",
        "isActive": true
      }
    }
  ]
}
```

### Bulk assign users
```typescript
POST /v1/automotive/branches/branch-123/staff/bulk
{
  "userIds": ["user-1", "user-2", "user-3"],
  "branchRole": "Sales Team"
}
// Returns count of new assignments (skips duplicates)
```

## Performance Notes

- Unique constraint prevents duplicate assignments
- Composite index on `[userId, isPrimary]` for fast primary branch lookup
- Bulk assignment uses `createMany` for efficiency
- Pagination supports large staff lists
- Tenant isolation enforced on all operations

## Validation Rules

- userId must be valid UUID
- User must belong to tenant (via TenantUser)
- Branch must exist and belong to tenant
- No duplicate assignments (unique constraint)
- branchRole max 100 characters
- startDate/endDate must be valid ISO timestamps

## Error Handling

- **NotFoundError (404)**: Branch, user, or assignment not found
- **ConflictError (409)**: User already assigned to branch
- **BadRequestError (400)**: Invalid users in bulk assignment
- All errors include descriptive messages
