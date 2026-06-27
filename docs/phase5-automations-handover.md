# Phase 5: Group-Based Automations - COMPLETE

## Implementation Status: ✅ COMPLETE

**Phase 5: Group-Based Automations** has been fully implemented. This document now serves as technical documentation for the automation system.

Previous phases completed:
- Phase 1: Core UX improvements (groups in contact detail, row menu actions)
- Phase 2: Group detail page with pagination, export, email
- Phase 3: Groups column in contacts table, column visibility toggle
- Phase 4: Smart Groups with filter-based dynamic membership
- **Phase 5: Group-based automations (THIS PHASE - COMPLETE)**

---

## Architecture Overview

### Automation Triggers

| Trigger | Description | Group Type |
|---------|-------------|------------|
| `on_group_enter` | Contact added to group | Static & Smart |
| `on_group_leave` | Contact removed from group | Static & Smart |

**Static Groups:** Triggers fire when:
- `addContacts()` is called → `on_group_enter`
- `removeContacts()` is called → `on_group_leave`

**Smart Groups:** Triggers fire when:
- Contact properties change and they now match criteria → `on_group_enter`
- Contact properties change and they no longer match → `on_group_leave`

### Action Types

| Action | Description | Configuration |
|--------|-------------|---------------|
| `start_sequence` | Enroll contact in email sequence | `{ sequenceId, skipIfEnrolled }` |
| `send_notification` | Notify team members in-app | `{ userIds, message, channel }` |
| `update_field` | Update contact properties | `{ field, value }` |
| `webhook` | Call external URL | `{ url, method, headers, includeContactData }` |

---

## Data Model

### Prisma Schema

```prisma
model GroupAutomation {
  id           String              @id @default(uuid())
  tenantId     String              @map("tenant_id")
  groupId      String              @map("group_id")
  name         String
  description  String?
  isActive     Boolean             @default(true) @map("is_active")
  triggerType  AutomationTrigger   @map("trigger_type")
  actionType   AutomationAction    @map("action_type")
  actionConfig Json                @map("action_config")
  createdBy    String              @map("created_by")
  createdAt    DateTime            @default(now()) @map("created_at")
  updatedAt    DateTime            @updatedAt @map("updated_at")

  tenant       Tenant              @relation(fields: [tenantId], references: [id])
  group        ContactGroup        @relation(fields: [groupId], references: [id], onDelete: Cascade)
  creator      User                @relation(fields: [createdBy], references: [id])
  executions   AutomationExecution[]

  @@index([tenantId])
  @@index([groupId])
  @@index([tenantId, groupId])
  @@map("group_automations")
}

model AutomationExecution {
  id           String                     @id @default(uuid())
  automationId String                     @map("automation_id")
  contactId    String                     @map("contact_id")
  status       AutomationExecutionStatus  @default(pending)
  errorMessage String?                    @map("error_message")
  executedAt   DateTime                   @default(now()) @map("executed_at")
  completedAt  DateTime?                  @map("completed_at")
  metadata     Json?

  automation   GroupAutomation            @relation(fields: [automationId], references: [id], onDelete: Cascade)
  contact      Contact                    @relation(fields: [contactId], references: [id], onDelete: Cascade)

  @@index([automationId])
  @@index([contactId])
  @@index([automationId, status])
  @@map("automation_executions")
}

model SmartGroupMembershipCache {
  id        String   @id @default(uuid())
  groupId   String   @map("group_id")
  contactId String   @map("contact_id")
  cachedAt  DateTime @default(now()) @map("cached_at")

  group     ContactGroup @relation(fields: [groupId], references: [id], onDelete: Cascade)
  contact   Contact      @relation(fields: [contactId], references: [id], onDelete: Cascade)

  @@unique([groupId, contactId])
  @@index([groupId])
  @@index([contactId])
  @@map("smart_group_membership_cache")
}

enum AutomationTrigger {
  on_group_enter
  on_group_leave
}

enum AutomationAction {
  start_sequence
  send_notification
  update_field
  webhook
}

enum AutomationExecutionStatus {
  pending
  running
  success
  failed
  skipped
}
```

### Action Configuration Interfaces

```typescript
interface StartSequenceConfig {
  sequenceId: string
  skipIfEnrolled: boolean  // Don't re-enroll if already in sequence
}

interface SendNotificationConfig {
  userIds: string[]        // Who to notify (empty = contact owner)
  message: string          // Supports {{contact.firstName}}, {{contact.lastName}}, {{contact.email}}
  channel: 'in_app'
}

interface UpdateFieldConfig {
  field: string            // Contact field to update
  value: string | number | boolean
}

interface WebhookConfig {
  url: string
  method: 'POST' | 'PUT'
  headers: Record<string, string>
  includeContactData: boolean
}
```

---

## SQL Migration

The SQL migration script is available at: `docs/migrations/phase5-group-automations.sql`

Run in Supabase SQL Editor:
1. Creates enums: `AutomationTrigger`, `AutomationAction`, `AutomationExecutionStatus`
2. Creates tables: `group_automations`, `automation_executions`, `smart_group_membership_cache`
3. Creates indexes for optimal query performance
4. Sets up RLS policies for tenant isolation

---

## API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/group-automations` | List automations (with filters) |
| GET | `/group-automations/:id` | Get automation details |
| POST | `/group-automations` | Create automation |
| PATCH | `/group-automations/:id` | Update automation |
| DELETE | `/group-automations/:id` | Delete automation |
| GET | `/group-automations/:id/executions` | List execution logs |
| GET | `/group-automations/stats` | Get automation statistics |

### Query Parameters

**List automations:**
- `groupId` - Filter by group
- `isActive` - Filter by active status
- `triggerType` - Filter by trigger type
- `actionType` - Filter by action type
- `page`, `limit` - Pagination

**List executions:**
- `status` - Filter by execution status
- `contactId` - Filter by contact
- `page`, `limit` - Pagination

---

## Backend Implementation

### Files Created

| File | Purpose |
|------|---------|
| `backend/src/modules/group-automations/group-automation.schema.ts` | Zod validation schemas |
| `backend/src/modules/group-automations/group-automation.service.ts` | Business logic & action execution |
| `backend/src/modules/group-automations/group-automation.controller.ts` | Request handlers |
| `backend/src/modules/group-automations/group-automation.routes.ts` | Route definitions |
| `backend/src/modules/group-automations/index.ts` | Module exports |

### Files Modified

| File | Changes |
|------|---------|
| `backend/src/modules/contact-groups/contact-group.service.ts` | Trigger automations on add/remove |
| `backend/src/modules/contacts/contact.service.ts` | Trigger smart group cache updates |
| `backend/src/jobs/taskService.ts` | Added `queueGroupAutomation` function |
| `backend/src/modules/tasks/tasks.routes.ts` | Added `/tasks/group-automation` handler |
| `backend/src/app.ts` | Registered group-automations routes |
| `backend/prisma/schema.prisma` | Added automation models |

### Service Methods

```typescript
class GroupAutomationService {
  // CRUD Operations
  list(request, params): Promise<{ automations, pagination }>
  getById(request, id): Promise<GroupAutomation>
  create(request, data): Promise<GroupAutomation>
  update(request, id, data): Promise<GroupAutomation>
  delete(request, id): Promise<void>
  listExecutions(request, automationId, params): Promise<{ executions, pagination }>
  getStats(request, groupId?): Promise<AutomationStats>

  // Trigger Handling (called by contact-group.service)
  handleTrigger(tenantId, groupId, trigger, contactIds): Promise<void>

  // Action Execution (called via Cloud Tasks)
  executeAction(executionId): Promise<void>

  // Smart Group Membership Detection (called by contact.service)
  updateSmartGroupMembershipCache(tenantId, contactId): Promise<void>
}
```

### Integration Flow

**Static Group Add:**
```
addContacts() → success → handleTrigger('on_group_enter') → queueGroupAutomation()
```

**Static Group Remove:**
```
removeContacts() → success → handleTrigger('on_group_leave') → queueGroupAutomation()
```

**Smart Group (Contact Update):**
```
contact.update() → fire-and-forget → updateSmartGroupMembershipCache()
  → compare old vs new membership
  → handleTrigger('on_group_enter' | 'on_group_leave')
  → queueGroupAutomation()
```

### Async Execution via Cloud Tasks

Automations are executed asynchronously via Google Cloud Tasks:
1. `handleTrigger()` creates `AutomationExecution` records with `pending` status
2. Each execution is queued via `queueGroupAutomation()`
3. Cloud Tasks calls `/tasks/group-automation` endpoint
4. `executeAction()` runs the action and updates status to `success` or `failed`

---

## Frontend Implementation

### Files Created

| File | Purpose |
|------|---------|
| `frontend/src/hooks/api/useGroupAutomations.ts` | React Query hooks for automation CRUD |
| `frontend/src/components/contacts/GroupAutomationsList.tsx` | List automations for a group |
| `frontend/src/components/contacts/GroupAutomationDialog.tsx` | Create/edit automation dialog |
| `frontend/src/components/contacts/AutomationExecutionsDialog.tsx` | View execution history |

### Files Modified

| File | Changes |
|------|---------|
| `frontend/src/pages/ContactGroupDetail.tsx` | Added GroupAutomationsList component |

### React Query Hooks

```typescript
// Queries
useGroupAutomations(params?)     // List automations
useGroupAutomation(id)           // Get single automation
useAutomationExecutions(id, params?)  // List executions
useAutomationStats(groupId?)     // Get statistics

// Mutations
useCreateGroupAutomation()
useUpdateGroupAutomation()
useDeleteGroupAutomation()
useToggleGroupAutomation()       // Quick active toggle
```

### UI Components

**GroupAutomationsList:**
- Shows automations table with name, trigger, action, execution count, active toggle
- Dropdown menu for edit, view executions, delete
- Empty state with "Create First Automation" CTA
- Delete confirmation dialog

**GroupAutomationDialog:**
- Name and description fields
- Trigger type selector (On Enter / On Leave)
- Action type selector with descriptions
- Action-specific configuration:
  - Start Sequence: Sequence selector, skip-if-enrolled toggle
  - Send Notification: User selector, message with variables
  - Update Field: Field selector, value input
  - Webhook: URL input, method selector, include-data toggle
- Active toggle

**AutomationExecutionsDialog:**
- Paginated execution history table
- Status badges (pending, running, success, failed, skipped)
- Contact info, timestamp, error/metadata details
- Status filter dropdown

---

## Testing

### Manual Testing Checklist

**Static Groups:**
- [ ] Add contact to group → automation fires
- [ ] Remove contact from group → automation fires
- [ ] Bulk add contacts → automations fire for each

**Smart Groups:**
- [ ] Update contact to match criteria → on_group_enter fires
- [ ] Update contact to not match criteria → on_group_leave fires

**Action Types:**
- [ ] Start Sequence - enrolls contact, skips if already enrolled
- [ ] Send Notification - creates in-app notification for users
- [ ] Update Field - modifies contact property
- [ ] Webhook - sends HTTP request with contact data

**Edge Cases:**
- [ ] Disabled automation doesn't execute
- [ ] Failed action records error message
- [ ] Multiple automations on same trigger all execute

---

## Key Design Decisions Made

1. **Real-time vs Batch:** Event-driven (real-time) approach for immediate automation execution
2. **Rate limiting:** Cloud Tasks provides natural rate limiting via queue configuration
3. **Error handling:** Single attempt, failures logged with error message for debugging
4. **Audit trail:** Full execution history with metadata stored in `automation_executions`
5. **Permissions:** Uses existing `contacts:write` permission for automation management
6. **Smart Group Detection:** Membership cache table for comparing old vs new membership

---

## Future Enhancements

Potential improvements for future iterations:
- Retry failed automations with exponential backoff
- More action types (add tag, move to pipeline stage, etc.)
- Conditions/filters on automations (only execute if contact matches criteria)
- Rate limiting per automation
- Scheduled automations (delay execution by X hours)
- Email channel for notifications
