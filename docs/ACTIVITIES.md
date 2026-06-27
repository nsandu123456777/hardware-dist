# Activities Documentation

## Overview

The Activities feature provides a unified system for tracking all interactions with contacts, companies, and deals. Activities serve dual purposes:

1. **Task Queue**: Actionable items (tasks) with due dates and completion tracking
2. **Activity Log**: Historical record of interactions (notes, calls, emails, meetings)

## Activity Types

| Type | Purpose | Has Due Date | Trackable |
|------|---------|--------------|-----------|
| `note` | Internal notes about contacts/deals | No | No |
| `email` | Manual email log (escape hatch for teams without email sync) | No | No |
| `call` | Phone call records | Optional | No |
| `task` | Actionable to-do items | Yes | Yes |
| `meeting` | Scheduled meetings | Optional | No |

## Database Schema

```prisma
model Activity {
  id          String    @id @default(uuid())
  tenantId    String    @map("tenant_id")

  // Activity details
  type        String    // note, email, call, task, meeting
  subject     String
  description String?
  priority    String    @default("medium") // low, medium, high, urgent

  // Task-specific fields
  dueDate     DateTime? @map("due_date")
  completedAt DateTime? @map("completed_at")

  // Polymorphic relations (all optional)
  contactId   String?   @map("contact_id")
  companyId   String?   @map("company_id")
  dealId      String?   @map("deal_id")

  // Ownership
  ownerId     String    @map("owner_id")      // Who created it
  assignedToId String?  @map("assigned_to_id") // Who should do it

  // Timestamps
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  // Relations
  tenant      Tenant    @relation(...)
  contact     Contact?  @relation(...)
  company     Company?  @relation(...)
  deal        Deal?     @relation(...)
  owner       User      @relation(...)
  assignedTo  User?     @relation(...)

  @@index([tenantId])
  @@index([tenantId, contactId])
  @@index([tenantId, companyId])
  @@index([tenantId, dealId])
  @@index([tenantId, ownerId])
  @@index([tenantId, dueDate])
  @@map("activities")
}
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/activities` | List activities with filtering |
| `GET` | `/activities/:id` | Get single activity |
| `POST` | `/activities` | Create activity |
| `PATCH` | `/activities/:id` | Update activity |
| `DELETE` | `/activities/:id` | Delete activity |
| `POST` | `/activities/:id/complete` | Mark task as complete |
| `POST` | `/activities/:id/uncomplete` | Mark task as incomplete |

### Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `type` | string | Filter by type: note, email, call, task, meeting |
| `contactId` | string | Filter by linked contact |
| `companyId` | string | Filter by linked company |
| `dealId` | string | Filter by linked deal |
| `ownerId` | string | Filter by creator |
| `assignedToId` | string | Filter by assignee |
| `completed` | 'true' \| 'false' | Filter by completion status |
| `overdue` | 'true' | Show only overdue tasks |
| `sortBy` | string | createdAt, dueDate, subject, type |
| `sortOrder` | 'asc' \| 'desc' | Sort direction |

---

## Frontend Implementation

### Files Structure

```
frontend/src/
├── pages/
│   └── Activities.tsx              # Standalone activities page
├── components/
│   └── activities/
│       ├── ActivityList.tsx        # Activity list component
│       ├── ActivityForm.tsx        # Create/edit form
│       ├── ActivityFilters.tsx     # Filter controls
│       └── index.ts                # Barrel exports
└── hooks/api/
    └── useActivities.ts            # React Query hooks
```

### React Query Hooks

```typescript
// useActivities.ts
export const activityKeys = {
  all: ['activities'] as const,
  lists: () => [...activityKeys.all, 'list'] as const,
  list: (params: ActivityListParams) => [...activityKeys.lists(), params] as const,
  details: () => [...activityKeys.all, 'detail'] as const,
  detail: (id: string) => [...activityKeys.details(), id] as const,
}

export function useActivities(params?: ActivityListParams)
export function useActivity(id: string)
export function useCreateActivity()
export function useUpdateActivity()
export function useDeleteActivity()    // With optimistic updates
export function useCompleteTask()      // With optimistic updates
export function useUncompleteTask()
```

### Activity Timeline on Detail Pages

Activities are displayed on entity detail pages:

| Page | Filter | Features |
|------|--------|----------|
| ContactDetail | `{ contactId: id }` | View + Create activities |
| CompanyDetail | `{ companyId: id }` | View + Create activities |
| DealDetail | `{ dealId: id }` | View + Create activities |

Each timeline includes:
- Activity type icon
- Subject and description
- Timestamp
- Owner name
- "Add" dropdown for creating new activities

---

## Usage Patterns

### Standalone Activities Page

The `/activities` page serves as a **task command center**:

- Filter by type, owner, completion status
- View overdue tasks
- Complete/uncomplete tasks inline
- Create activities without entity context

### Entity Timeline (ContactDetail, CompanyDetail, DealDetail)

Timelines show **entity-scoped history**:

- What happened with this specific contact/company/deal?
- Quick activity creation in context
- Links back to related entities

### Key Distinction

| Standalone Page | Entity Timeline |
|-----------------|-----------------|
| "What do I need to do today?" | "What happened with this contact?" |
| Cross-entity task queue | Entity-specific history |
| Primary place for task management | Secondary view for context |

---

## Calls Page Relationship

The Calls page (`/calls`) is a **specialized Activities view**:

- Filters activities by `type = 'call'`
- Uses same `useActivities` hook with type filter
- Can evolve independently with call-specific features (dialer, recordings)

This is intentional workflow separation, not redundancy.

---

## Future Enhancements

| Enhancement | Priority | Description |
|-------------|----------|-------------|
| Advanced filtering | Medium | Overdue this week, by priority, etc. |
| Calendar sync | Low | Sync activities with dueDate to calendar |
| Bulk operations | Medium | Complete multiple tasks, reassign batch |
| Activity reminders | Medium | Push/email notifications for due tasks |

---

## Related Documentation

- [API Reference](./API.md#activities-api) - Full endpoint documentation
- [Architecture](./ARCHITECTURE.md) - System architecture overview
