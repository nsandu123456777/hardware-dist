# Branch-Level Connection Architecture Analysis

## Executive Summary

There is a fundamental architecture gap in how email and Chatwoot connections are scoped. The current design supports only two access levels: **personal** (single user) or **workspace-wide** (everyone). This is insufficient for multi-branch automotive dealerships where:

1. Each branch needs its own email addresses (sales@jhb-north.dealer.com)
2. Different departments within a branch need different email access (sales vs service)
3. Chatwoot inboxes (WhatsApp, web chat) need branch-level isolation
4. Staff should only see conversations from their branch's channels

---

## Current Architecture

### EmailConnection Model
```prisma
model EmailConnection {
  id             String   @id
  tenantId       String   // Workspace-level
  userId         String?  // null = shared, non-null = personal
  // NO branchId - this is the gap
}
```

**Current Scoping Logic:**
- `userId = null` → Shared with ENTIRE workspace (all branches)
- `userId = "abc"` → Personal to user "abc" only

### ChatwootConnection Model
```prisma
model ChatwootConnection {
  id         String @id
  tenantId   String @unique  // ONE connection per tenant!
  // NO userId, NO branchId
}

model ChatwootInbox {
  id              String @id
  connectionId    String
  // NO branchId - this is the gap
}
```

**Current Scoping:**
- One Chatwoot connection per workspace
- All Chatwoot inboxes visible to entire workspace
- No branch isolation whatsoever

### Conversation Model
```prisma
model Conversation {
  id                   String @id
  tenantId             String
  emailConnectionId    String?
  chatwootConnectionId String?
  // NO branchId on Conversation!
}
```

**Note:** `ConversationAutomotiveContext` has `routedToBranchId`, but this is for AI-routing AFTER the conversation arrives, not for access control.

---

## The Problems

### Problem 1: No Branch-Level Email Access

**Scenario:** Group1 Auto has 5 branches, each with their own sales email.

| Branch | Email |
|--------|-------|
| JHB North | sales@jhb-north.group1.co.za |
| JHB South | sales@jhb-south.group1.co.za |
| Cape Town | sales@capetown.group1.co.za |
| Durban | sales@durban.group1.co.za |
| Pretoria | sales@pretoria.group1.co.za |

**Current Options (Both Broken):**
1. **Personal:** Each email belongs to ONE person - if they're sick, no one can respond
2. **Shared (Workspace):** ALL emails from ALL branches visible to EVERYONE - chaos

**What They Need:**
- JHB North staff sees ONLY JHB North emails
- Cape Town staff sees ONLY Cape Town emails
- Corporate managers see ALL branches

### Problem 2: No Department-Level Access

**Scenario:** A branch has multiple email addresses:

| Department | Email | Who Should See |
|------------|-------|----------------|
| Sales | sales@branch.co.za | Sales reps only |
| Service | service@branch.co.za | Service advisors only |
| Parts | parts@branch.co.za | Parts counter staff only |
| General | info@branch.co.za | Everyone at branch |

**Current:** Can only share with EVERYONE or NO ONE (except owner).

### Problem 3: No Chatwoot Branch Isolation

**Scenario:** Each branch has its own WhatsApp number connected via Chatwoot.

| Branch | WhatsApp Inbox |
|--------|---------------|
| JHB North | +27 11 123 4567 |
| JHB South | +27 11 987 6543 |
| Cape Town | +27 21 555 1234 |

**Current:** ALL WhatsApp messages from ALL branches visible to ALL staff.
**Needed:** Staff only sees conversations from their branch's WhatsApp.

### Problem 4: Inbox Has No Branch Filter

Even if we fix connection scoping, the inbox UI has no branch filter:
- Users can't filter by "Show me only my branch's conversations"
- No way to switch between branches (for managers)
- No visual indicator of which branch a conversation belongs to

---

## Proposed Solution

### Phase 1: Add Scope and Branch to Connections

#### New Enum
```prisma
enum ConnectionScope {
  personal   // Only userId can access
  branch     // All staff in branchId can access
  department // Staff with matching department/role at branch
  workspace  // Everyone in tenant (current "shared" behavior)
}
```

#### Updated EmailConnection
```prisma
model EmailConnection {
  id             String   @id
  tenantId       String
  userId         String?

  // NEW: Scoping
  scope          ConnectionScope @default(personal)
  branchId       String?         @map("branch_id")
  departmentId   String?         @map("department_id")  // Future
  allowedRoles   String[]        @default([])           // e.g., ["Sales Rep", "Sales Manager"]

  // Relations
  branch         Branch?         @relation(fields: [branchId], references: [id])
}
```

#### Updated ChatwootInbox
```prisma
model ChatwootInbox {
  id              String  @id
  connectionId    String

  // NEW: Branch scoping
  branchId        String? @map("branch_id")
  allowedRoles    String[] @default([])

  // Relations
  branch          Branch? @relation(fields: [branchId], references: [id])
}
```

### Phase 2: Add Branch to Conversations

```prisma
model Conversation {
  id                   String @id
  tenantId             String

  // NEW: Branch association
  branchId             String? @map("branch_id")

  // Relations
  branch               Branch? @relation(fields: [branchId], references: [id])
}
```

**Auto-assignment Logic:**
- When conversation arrives via EmailConnection with branchId → set conversation.branchId
- When conversation arrives via ChatwootInbox with branchId → set conversation.branchId
- Can be overridden by AI routing or manual assignment

### Phase 3: Connection Access Control Service

```typescript
// backend/src/modules/inbox/connection-access.service.ts

interface ConnectionAccessParams {
  userId: string
  userBranchIds: string[]  // From BranchStaff
  userRole: string
  corporateAccess: boolean // From corporate access system
}

function canAccessEmailConnection(
  connection: EmailConnection,
  params: ConnectionAccessParams
): boolean {
  switch (connection.scope) {
    case 'personal':
      return connection.userId === params.userId

    case 'branch':
      // User must be staff at this branch
      if (!connection.branchId) return false
      if (!params.userBranchIds.includes(connection.branchId)) return false
      // Check role restrictions if any
      if (connection.allowedRoles.length > 0) {
        return connection.allowedRoles.includes(params.userRole)
      }
      return true

    case 'department':
      // Future: Check department membership
      return false

    case 'workspace':
      // Everyone in tenant can access
      return true
  }
}

function canAccessChatwootInbox(
  inbox: ChatwootInbox,
  params: ConnectionAccessParams
): boolean {
  // No branch = workspace-wide
  if (!inbox.branchId) return true

  // Corporate can see all
  if (params.corporateAccess) return true

  // Check branch membership
  if (!params.userBranchIds.includes(inbox.branchId)) return false

  // Check role restrictions
  if (inbox.allowedRoles.length > 0) {
    return inbox.allowedRoles.includes(params.userRole)
  }

  return true
}
```

### Phase 4: Inbox Query Filters

```typescript
// Update inbox.service.ts listConversations

interface ConversationFilters {
  // Existing
  status?: ConversationStatus
  assignedTo?: string
  channel?: ConversationChannel

  // NEW
  branchId?: string      // Filter by branch
  branchIds?: string[]   // Or multiple branches (for managers)
}

// Query modification
const where: Prisma.ConversationWhereInput = {
  tenantId,

  // NEW: Branch filter based on user's access
  ...(branchIds && branchIds.length > 0 ? {
    OR: [
      { branchId: { in: branchIds } },
      { branchId: null }  // Include unassigned conversations
    ]
  } : {}),
}
```

### Phase 5: Frontend Changes

#### Integrations Page
Current UI:
```
[x] This is a personal email (only I can see)
[ ] This is a shared email (everyone can see)
```

New UI:
```
Who can access this connection?

[ ] Only me (Personal)
[ ] My branch (Branch Name dropdown appears)
    [v] All staff at branch
    [ ] Only specific roles: [ Sales Rep ] [ Sales Manager ]
[ ] Everyone (Workspace-wide)
```

#### Inbox Page
Add branch filter dropdown:
```
[All Branches v] [Pipeline v] [Status v] [Assigned v]
```

Or automatic filtering:
- Non-managers: Auto-filter to their branch
- Managers: Show branch selector

---

## Migration Path

### Step 1: Schema Migration
```sql
-- Add new columns (nullable for backwards compatibility)
ALTER TABLE email_connections ADD COLUMN scope VARCHAR(20) DEFAULT 'personal';
ALTER TABLE email_connections ADD COLUMN branch_id UUID REFERENCES branches(id);
ALTER TABLE email_connections ADD COLUMN allowed_roles TEXT[] DEFAULT '{}';

ALTER TABLE chatwoot_inboxes ADD COLUMN branch_id UUID REFERENCES branches(id);
ALTER TABLE chatwoot_inboxes ADD COLUMN allowed_roles TEXT[] DEFAULT '{}';

ALTER TABLE conversations ADD COLUMN branch_id UUID REFERENCES branches(id);

-- Migrate existing data
UPDATE email_connections
SET scope = CASE
  WHEN user_id IS NULL THEN 'workspace'
  ELSE 'personal'
END;
```

### Step 2: Backend API Updates
1. Update email connection CRUD to handle new fields
2. Update Chatwoot inbox sync to allow branch assignment
3. Update conversation query with branch filtering
4. Add connection access control checks

### Step 3: Frontend Updates
1. Update Integrations page with new scope UI
2. Add branch filter to Inbox page
3. Update conversation list to show branch indicator
4. Update MessageComposer to only show accessible send-from options

---

## Impact on Existing Features

### Conversation Routing
- `ConversationAutomotiveContext.routedToBranchId` becomes SECONDARY routing
- Primary branchId comes from the connection itself
- AI routing can override/reassign between branches

### Corporate Access System
- Users with `corporateAccess: true` bypass branch restrictions
- They see all branches' connections and conversations
- Filter dropdown lets them switch context

### Reports
- Add branch dimension to inbox reports
- Response time by branch
- Conversation volume by branch

---

## Recommended Implementation Order

1. **Database schema changes** (backward compatible)
2. **Backend access control service**
3. **Update connection CRUD APIs**
4. **Update conversation queries with branch filter**
5. **Frontend: Integrations page scope UI**
6. **Frontend: Inbox branch filter**
7. **Data migration for existing connections** (optional)

---

## Questions for User

1. Should unassigned conversations (no branchId) be visible to everyone or just corporate?
2. Do we need department-level scoping now, or is branch + role sufficient?
3. Should the inbox default to user's primary branch or show all accessible branches?
4. When a conversation is manually moved between branches, who should be notified?

---

## Implemented: Departments and Positions (2026-01-24)

### Overview

The foundation for department-level access control has been implemented through standardized automotive departments and positions. This replaces the previous free-text `branchRole` field with structured lookup tables.

### New Database Models

```prisma
model AutomotiveDepartment {
  id          String  @id @default(uuid())
  code        String  @unique  // "SALES_NEW", "SERVICE", "PARTS", etc.
  name        String           // "New Vehicle Sales", "Service", etc.
  description String?
  order       Int     @default(0)
  isSystem    Boolean @default(true)  // System-defined, not user-editable
  positions   AutomotivePosition[]
  @@map("automotive_departments")
}

model AutomotivePosition {
  id           String @id @default(uuid())
  departmentId String
  code         String @unique  // "SALES_CONSULTANT_NEW", "SERVICE_ADVISOR", etc.
  name         String          // "Sales Consultant (New)", "Service Advisor", etc.
  description  String?
  level        Int    @default(0)  // 0=staff, 1=senior, 2=manager, 3=director
  isSystem     Boolean @default(true)
  order        Int      @default(0)
  department   AutomotiveDepartment @relation(...)
  branchStaff  BranchStaff[]
  @@map("automotive_positions")
}

model BranchStaff {
  // ... existing fields
  positionId String  // Required FK to AutomotivePosition (replaces branchRole)
  position   AutomotivePosition @relation(...)
}
```

### Standard Departments (7)

| Code | Name | Description |
|------|------|-------------|
| SALES_NEW | New Vehicle Sales | New vehicle sales department |
| SALES_USED | Pre-Owned Sales | Used/pre-owned vehicle sales department |
| FI | Finance & Insurance | F&I department |
| SERVICE | Service | Vehicle service and repair department |
| PARTS | Parts | Parts sales and inventory department |
| BDC | Business Development | Lead handling and appointment setting |
| ADMIN | Administration | Administrative and back-office functions |

### Standard Positions (26)

Each department has 3-6 positions with levels:
- **Level 0**: Entry-level staff (Sales Consultant, Service Advisor, Technician)
- **Level 1**: Senior staff (Senior Sales Consultant, Senior Service Advisor, Master Technician)
- **Level 2**: Managers (Sales Manager, Service Manager, Parts Manager)
- **Level 3**: Directors (F&I Director, General Manager, Dealer Principal)

### API Endpoints

- `GET /api/automotive/departments` - List all departments with their positions (for dropdowns)

### Access Control Using Position Level

The position `level` field enables role-based access control:

```typescript
// Trade-in approval requires manager-level position (level >= 2)
const branchManagers = await prisma.branchStaff.findMany({
  where: {
    branchId,
    position: { level: { gte: 2 } },  // Manager level or above
    endDate: null,
  },
});
```

### How This Enables Connection Scoping

With departments and positions now structured:

1. **Department-level email scoping** is now possible:
   - Sales department email only visible to staff with `position.department.code = 'SALES_NEW' OR 'SALES_USED'`
   - Service department email only visible to `position.department.code = 'SERVICE'`

2. **Role-based access** uses position level:
   - Sensitive connections can require `position.level >= 2` (managers+)
   - F&I connections can require `position.department.code = 'FI'`

3. **The `allowedRoles` array** in the proposed schema can now reference `position.code`:
   ```typescript
   EmailConnection {
     allowedRoles: ['SALES_MANAGER_NEW', 'SALES_MANAGER_USED', 'GENERAL_MANAGER']
   }
   ```

### Next Steps for Connection Scoping

1. Add `branchId` to `EmailConnection` and `ChatwootInbox` (Phase 1)
2. Add `departmentId` or `allowedPositionCodes` for department-level filtering
3. Update access control to check user's position against connection requirements
4. Add UI for selecting scope when creating connections
