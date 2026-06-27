# User Access & Organizational Structure Refactor

## Problem Statement

The current system conflates three independent concepts:
1. **Access Scope** - What branches can a user see/manage?
2. **Branch Assignment** - Where does a user work?
3. **Position/Title** - What is their job function?

This creates problems for real-world scenarios:
- Branch owner who is also GM of their single dealership
- District Manager who oversees 3 branches but is "home based" at one
- Corporate CFO who needs access everywhere but has no "branch"
- Branch Manager with additional corporate reporting duties

## Current State

```
TenantUser
├── isCorporate: boolean  ← Binary: either single-branch OR all-branches
└── (no position/title)

BranchStaff
├── branchId (required)
├── positionId (required)  ← Position tied to branch assignment
└── isPrimary: boolean

effectiveCorporate = isOwner || isCorporate || (positionLevel >= DIRECTOR)
```

**Issues:**
- Non-corporate users forced to single branch (no flexibility)
- Corporate users have no position unless assigned to a "fake" corporate branch
- No distinction between "works at" vs "oversees" a branch
- No UI to change `isCorporate` after user creation
- Director auto-elevation is hidden/confusing

---

## Proposed Solution

### Phase 1: Access Scope Enhancement

**Replace boolean `isCorporate` with explicit access scope:**

```prisma
enum AccessScope {
  ASSIGNED_BRANCHES  // Can only access branches they're assigned to
  ALL_BRANCHES       // Corporate access - can see/manage all branches
}

model TenantUser {
  // ... existing fields

  // REPLACE: isCorporate Boolean @default(false)
  accessScope AccessScope @default(ASSIGNED_BRANCHES) @map("access_scope")

  // NEW: Optional corporate title (for users without branch assignment)
  corporateTitle String? @map("corporate_title") // "CFO", "VP Sales", etc.
}
```

**Migration path:**
- `isCorporate: false` → `accessScope: ASSIGNED_BRANCHES`
- `isCorporate: true` → `accessScope: ALL_BRANCHES`

### Phase 2: Branch Assignment Roles

**Add assignment type to distinguish "works at" from "oversees":**

```prisma
enum BranchAssignmentType {
  STAFF      // Works at this branch day-to-day
  OVERSIGHT  // Oversees/manages this branch but doesn't work there
}

model BranchStaff {
  // ... existing fields

  // NEW: Assignment type
  assignmentType BranchAssignmentType @default(STAFF) @map("assignment_type")
}
```

**Use cases:**
- Sales Rep at Branch A: `STAFF` at Branch A
- District Manager: `OVERSIGHT` at Branches A, B, C + `STAFF` at their home branch
- Regional VP: `OVERSIGHT` at all regional branches

### Phase 3: Remove Director Auto-Elevation

**Current hidden behavior:** Directors automatically get `effectiveCorporate: true`

**Proposed change:** Make this explicit:
- Remove automatic elevation based on position level
- When assigning someone to a Director+ position, prompt: "Grant organization-wide access?"
- If yes, set `accessScope: ALL_BRANCHES`

**Rationale:**
- More transparent - users understand what access they're granting
- More flexible - not all directors need org-wide access
- Single source of truth for access decisions

---

## Schema Changes

### TenantUser Model

```prisma
model TenantUser {
  id            String      @id @default(uuid())
  tenantId      String      @map("tenant_id")
  userId        String      @map("user_id")
  roleId        String      @map("role_id")
  isOwner       Boolean     @default(false) @map("is_owner")

  // NEW: Replaces isCorporate boolean
  accessScope   AccessScope @default(ASSIGNED_BRANCHES) @map("access_scope")

  // NEW: Corporate title for org-level positions
  corporateTitle String?    @map("corporate_title")

  settings      Json        @default("{}")
  createdAt     DateTime    @default(now()) @map("created_at")
  invitedBy     String?     @map("invited_by")

  // Relations
  role          Role        @relation(fields: [roleId], references: [id])
  tenant        Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user          User        @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([tenantId, userId])
  @@index([roleId])
  @@index([userId])
  @@map("tenant_users")
}

enum AccessScope {
  ASSIGNED_BRANCHES  // Default: access limited to assigned branches
  ALL_BRANCHES       // Corporate access: see/manage all branches
}
```

### BranchStaff Model

```prisma
model BranchStaff {
  id             String               @id @default(uuid())
  branchId       String               @map("branch_id")
  userId         String               @map("user_id")

  // Assignment details
  isPrimary      Boolean              @default(false) @map("is_primary")
  positionId     String               @map("position_id")

  // NEW: Assignment type
  assignmentType BranchAssignmentType @default(STAFF) @map("assignment_type")

  startDate      DateTime             @default(now()) @map("start_date")
  endDate        DateTime?            @map("end_date")

  // Audit
  assignedBy     String               @map("assigned_by")
  createdAt      DateTime             @default(now()) @map("created_at")
  updatedAt      DateTime             @updatedAt @map("updated_at")

  // Relations
  branch         Branch               @relation(fields: [branchId], references: [id], onDelete: Cascade)
  user           User                 @relation(fields: [userId], references: [id], onDelete: Cascade)
  position       AutomotivePosition   @relation(fields: [positionId], references: [id])
  assignedByUser User                 @relation("BranchStaffAssigner", fields: [assignedBy], references: [id])

  @@unique([branchId, userId])
  @@index([branchId])
  @@index([userId])
  @@map("branch_staff")
}

enum BranchAssignmentType {
  STAFF      // Works at this branch
  OVERSIGHT  // Oversees this branch
}
```

---

## UI Changes

### 1. Settings > Team > Invite Member (Enhanced)

Current: Only email, name, role
New: Add access scope and optional corporate title

```
┌─────────────────────────────────────────────────────────────────┐
│  Invite Team Member                                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  First Name: [__________]    Last Name: [__________]            │
│  Email:      [__________________________]                       │
│                                                                 │
│  ─────────── Permissions ───────────                            │
│                                                                 │
│  System Role: [Select role ▼]  (Admin, Manager, Sales Rep)      │
│                                                                 │
│  Access Scope:                                                  │
│    ○ Assigned branches only (default)                           │
│    ● Organization-wide access                                   │
│                                                                 │
│  [If org-wide selected:]                                        │
│  Corporate Title: [__________] (optional)                       │
│    e.g., "Chief Financial Officer", "VP of Sales"               │
│                                                                 │
│  ─────────── Branch Assignment ───────────                      │
│                                                                 │
│  □ Assign to a branch now                                       │
│    [If checked, show branch/position selector]                  │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                          [Cancel]  [Send Invitation]            │
└─────────────────────────────────────────────────────────────────┘
```

### 2. Branch > Add Staff (Enhanced)

Add assignment type to existing dialog:

```
┌─────────────────────────────────────────────────────────────────┐
│  Add Staff Member                                               │
├─────────────────────────────────────────────────────────────────┤
│  [Existing Member]  [Invite New]                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Team Member: [Search... ▼]                                     │
│                                                                 │
│  Position: [Sales Consultant ▼]                                 │
│                                                                 │
│  Assignment Type:                                               │
│    ● Works here (Staff)                                         │
│    ○ Oversees (Oversight only)                                  │
│                                                                 │
│  □ Set as primary branch                                        │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                              [Cancel]  [Add to Branch]          │
└─────────────────────────────────────────────────────────────────┘
```

### 3. Team Member Detail / Edit Modal

New ability to edit access scope after creation:

```
┌─────────────────────────────────────────────────────────────────┐
│  Edit Team Member                                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  John Smith                                                     │
│  john.smith@dealership.com                                      │
│                                                                 │
│  ─────────── Permissions ───────────                            │
│                                                                 │
│  System Role: [Manager ▼]                                       │
│                                                                 │
│  Access Scope: [Organization-wide ▼]                            │
│    ⚠️ Changing to "Assigned only" will limit access             │
│                                                                 │
│  Corporate Title: [District Manager]                            │
│                                                                 │
│  ─────────── Branch Assignments ───────────                     │
│                                                                 │
│  • Branch A - General Manager (Staff) [Primary]                 │
│  • Branch B - General Manager (Oversight)                       │
│  • Branch C - General Manager (Oversight)                       │
│                                                         [+ Add] │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                              [Cancel]  [Save Changes]           │
└─────────────────────────────────────────────────────────────────┘
```

### 4. Team List View (Enhanced)

Show access scope badge and branch assignments:

```
┌─────────────────────────────────────────────────────────────────┐
│  Team Members                                    [+ Invite]     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  👤 John Smith          Admin      [Org-wide]    CFO            │
│     john@example.com              No branch assignment          │
│                                                                 │
│  👤 Jane Doe            Manager    [Org-wide]    District Mgr   │
│     jane@example.com              Branch A (primary), B, C      │
│                                                                 │
│  👤 Bob Wilson          Sales Rep  [Assigned]                   │
│     bob@example.com               Branch A - Sales Consultant   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Backend Changes

### 1. Update branchAccess.ts

```typescript
// BEFORE
if (request.tenantUser.isCorporate || request.tenantUser.isOwner) {
  return {}; // No filter
}

// AFTER
if (request.tenantUser.accessScope === 'ALL_BRANCHES' || request.tenantUser.isOwner) {
  return {}; // No filter
}
```

### 2. Update effectiveCorporate Calculation

```typescript
// BEFORE (auth.service.ts)
const effectiveCorporate = tu.isOwner
  || tu.isCorporate
  || (branchInfo.maxPositionLevel !== null && branchInfo.maxPositionLevel >= DIRECTOR_POSITION_LEVEL);

// AFTER
const effectiveCorporate = tu.isOwner
  || tu.accessScope === 'ALL_BRANCHES';
// Note: Remove position-level auto-elevation
```

### 3. Update TenantUser Schemas

```typescript
// tenant.schema.ts
export const inviteUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  roleId: z.string().uuid(),
  // NEW
  accessScope: z.enum(['ASSIGNED_BRANCHES', 'ALL_BRANCHES']).default('ASSIGNED_BRANCHES'),
  corporateTitle: z.string().max(100).optional().nullable(),
  // Optional immediate branch assignment
  branchAssignment: z.object({
    branchId: z.string().uuid(),
    positionId: z.string().uuid(),
    assignmentType: z.enum(['STAFF', 'OVERSIGHT']).default('STAFF'),
    isPrimary: z.boolean().default(true),
  }).optional(),
});

export const updateMemberSchema = z.object({
  roleId: z.string().uuid().optional(),
  accessScope: z.enum(['ASSIGNED_BRANCHES', 'ALL_BRANCHES']).optional(),
  corporateTitle: z.string().max(100).optional().nullable(),
});
```

### 4. Update BranchStaff Schemas

```typescript
// branch-staff.schema.ts
export const assignBranchStaffSchema = z.object({
  userId: z.string().uuid(),
  positionId: z.string().uuid(),
  isPrimary: z.boolean().default(false),
  assignmentType: z.enum(['STAFF', 'OVERSIGHT']).default('STAFF'),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional().nullable(),
});
```

### 5. Remove Single-Branch Enforcement

```typescript
// BEFORE (branch-staff.service.ts)
if (!tenantUser.isCorporate) {
  // Check if already assigned to another branch
  // THROW ERROR if so
}

// AFTER
// No restriction - users can be assigned to multiple branches
// Access scope controls what they can SEE, not where they're assigned
```

---

## Migration Plan

### Database Migration

```sql
-- Step 1: Add new enum types
CREATE TYPE "AccessScope" AS ENUM ('ASSIGNED_BRANCHES', 'ALL_BRANCHES');
CREATE TYPE "BranchAssignmentType" AS ENUM ('STAFF', 'OVERSIGHT');

-- Step 2: Add new columns with defaults
ALTER TABLE "tenant_users" ADD COLUMN "access_scope" "AccessScope" NOT NULL DEFAULT 'ASSIGNED_BRANCHES';
ALTER TABLE "tenant_users" ADD COLUMN "corporate_title" VARCHAR(100);

ALTER TABLE "branch_staff" ADD COLUMN "assignment_type" "BranchAssignmentType" NOT NULL DEFAULT 'STAFF';

-- Step 3: Migrate existing data
UPDATE "tenant_users"
SET "access_scope" = 'ALL_BRANCHES'
WHERE "is_corporate" = true;

-- Step 4: Drop old column (after code deployment)
-- ALTER TABLE "tenant_users" DROP COLUMN "is_corporate";
```

### Code Migration Steps

1. **Add new schema fields** (backward compatible)
2. **Update services** to read from `accessScope` (with fallback to `isCorporate`)
3. **Update frontend** to use new fields
4. **Run data migration** to populate `accessScope` from `isCorporate`
5. **Remove fallback code** and drop `isCorporate` column
6. **Remove director auto-elevation** logic

---

## API Changes

### New/Modified Endpoints

| Endpoint | Change |
|----------|--------|
| `POST /tenants/current/invite` | Add `accessScope`, `corporateTitle`, optional `branchAssignment` |
| `PATCH /tenants/current/members/:userId` | Add `accessScope`, `corporateTitle` |
| `GET /tenants/current/members` | Return `accessScope`, `corporateTitle` in response |
| `POST /branches/:id/staff` | Add `assignmentType` field |
| `PATCH /branches/:id/staff/:userId` | Add `assignmentType` field |

### Response Schema Changes

```typescript
interface TenantMemberResponse {
  id: string;
  user: { ... };
  role: { ... };
  isOwner: boolean;
  accessScope: 'ASSIGNED_BRANCHES' | 'ALL_BRANCHES';  // NEW (replaces isCorporate)
  corporateTitle: string | null;  // NEW
  branchAssignments: Array<{  // NEW: Include assignments in member response
    branchId: string;
    branchName: string;
    position: string;
    assignmentType: 'STAFF' | 'OVERSIGHT';
    isPrimary: boolean;
  }>;
}
```

---

## Testing Considerations

### Scenarios to Test

1. **Invite with ASSIGNED_BRANCHES scope + no branch** → User can't see any data until assigned
2. **Invite with ALL_BRANCHES scope + no branch** → User sees everything
3. **Invite with ALL_BRANCHES scope + corporate title** → Title displays in team list
4. **Change scope from ALL_BRANCHES to ASSIGNED_BRANCHES** → Access correctly restricted
5. **Add OVERSIGHT assignment** → User can see branch data but distinguished from STAFF
6. **District manager scenario** → STAFF at home branch, OVERSIGHT at 3 others
7. **Single-branch owner** → Owner flag + STAFF assignment + ALL_BRANCHES scope

### Backward Compatibility

- Existing users with `isCorporate: true` should retain full access
- Existing branch assignments should default to `STAFF` type
- API responses should include both old and new fields during transition

---

## Rollout Plan

### Phase 1: Schema & Backend (Week 1)
- Add new database columns
- Update Prisma schema
- Add migration scripts
- Update services with backward compatibility

### Phase 2: Frontend Updates (Week 2)
- Update invite dialog
- Update team member edit
- Update branch staff dialog
- Update team list display

### Phase 3: Data Migration & Cleanup (Week 3)
- Run production data migration
- Remove `isCorporate` fallback code
- Remove director auto-elevation
- Drop `isCorporate` column

### Phase 4: Documentation & Training
- Update user documentation
- Create admin guide for access management
- Communicate changes to existing users

---

## Open Questions

1. **Should we keep position-based elevation as an option?**
   - Could add a tenant setting: "Auto-grant org access to Director+ positions"
   - Or remove entirely and make it always explicit

2. **What about the existing "Group1 Corporate" branch?**
   - Option A: Delete it after migrating users to proper access scope
   - Option B: Keep it as a real "Head Office" branch
   - Recommendation: Rename to "Head Office" if it represents a real location, otherwise delete

3. **Should OVERSIGHT assignments count toward "assigned branches"?**
   - For ASSIGNED_BRANCHES scope users, should OVERSIGHT give read access?
   - Recommendation: Yes, OVERSIGHT = read access, STAFF = full access

4. **Do we need a "Read Only" access scope?**
   - ASSIGNED_BRANCHES: Read/write own branches
   - ALL_BRANCHES: Read/write all branches
   - ALL_BRANCHES_READONLY: Read all, write none?
   - Recommendation: Defer this; use Role permissions for read/write control

---

## Summary

This refactor separates three concerns:
1. **Access Scope** (`accessScope` on TenantUser) - What can you see?
2. **Branch Assignment** (`BranchStaff`) - Where do you work?
3. **Assignment Type** (`assignmentType`) - Are you staff or oversight?

Benefits:
- Flexible enough for single-dealership owners AND multi-branch district managers
- Explicit access control (no hidden auto-elevation)
- Corporate users can have titles without fake branches
- UI to manage all aspects of user access
