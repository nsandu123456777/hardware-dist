# Task System (Activities Module)

## Overview

Tasks in Zorah CRM are a type of Activity. The Activity model supports multiple types:
- `task` - Action items with due dates and completion tracking
- `note` - Text notes attached to contacts/deals
- `call` - Call logs
- `meeting` - Meeting records
- `email` - Email activity tracking

## Database Schema

### Activity Model

```prisma
model Activity {
  id              String        @id @default(uuid())
  tenantId        String        @map("tenant_id")
  type            ActivityType  // task, note, call, meeting, email
  subject         String
  description     String?

  // Task-specific fields
  dueDate         DateTime?     @map("due_date")
  priority        Priority?     // low, medium, high, urgent
  completedAt     DateTime?     @map("completed_at")

  // Relationships
  contactId       String?       @map("contact_id")
  companyId       String?       @map("company_id")
  dealId          String?       @map("deal_id")
  assignedToId    String?       @map("assigned_to_id")
  ownerId         String        @map("owner_id")
  createdBy       String        @map("created_by")

  // Soft delete
  deletedAt       DateTime?     @map("deleted_at")

  // Timestamps
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
}
```

### Key Fields

| Field | Type | Purpose |
|-------|------|---------|
| `type` | Enum | Distinguishes tasks from other activities |
| `dueDate` | DateTime? | When task is due (null = no due date) |
| `completedAt` | DateTime? | When task was completed (null = incomplete) |
| `deletedAt` | DateTime? | Soft delete timestamp (null = not deleted) |
| `priority` | Enum? | low, medium, high, urgent |

## API Endpoints

### Task CRUD

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/activities | List activities with filters |
| GET | /api/activities/:id | Get single activity |
| POST | /api/activities | Create activity |
| PATCH | /api/activities/:id | Update activity |
| DELETE | /api/activities/:id | Soft delete activity |

### Task Actions

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/activities/:id/complete | Mark task as complete |
| POST | /api/activities/:id/uncomplete | Mark task as incomplete |

### Query Parameters (GET /api/activities)

| Param | Type | Description |
|-------|------|-------------|
| `type` | string | Filter by activity type (e.g., 'task') |
| `completed` | 'true'/'false' | Filter by completion status |
| `overdue` | 'true'/'false' | Filter for overdue tasks |
| `dueBefore` | ISO date | Tasks due before this date |
| `dueAfter` | ISO date | Tasks due after this date |
| `dueToday` | 'true'/'false' | Filter for tasks due today |
| `priority` | string | Filter by priority |
| `assignedToId` | UUID | Filter by assignee |
| `contactId` | UUID | Filter by contact |
| `companyId` | UUID | Filter by company |
| `dealId` | UUID | Filter by deal |
| `limit` | number | Pagination limit (default: 20, max: 100) |
| `page` | number | Page number (default: 1) |
| `sortBy` | string | Sort field (createdAt, dueDate, subject, type) |
| `sortOrder` | 'asc'/'desc' | Sort direction |

## Completion Logic

### Completing a Task
- Sets `completedAt` to current timestamp
- Task remains in database (not deleted)
- Filtered out of "incomplete" queries

### Uncompleting a Task
- Sets `completedAt` to null
- Task reappears in "incomplete" queries

### Why `completedAt` Instead of Boolean?
- Tracks WHEN task was completed
- Enables completion metrics/analytics
- Allows "completed this week" type queries
- Audit trail of completion

## Deletion Logic

### Soft Delete
- Sets `deletedAt` to current timestamp
- Record remains in database
- Filtered out of all normal queries
- Can be restored if needed

### Why Soft Delete?
- Data recovery possible
- Audit trail preserved
- Referential integrity maintained
- Analytics on deleted items

## Frontend Components

### Dashboard Task Section
- Shows upcoming incomplete tasks sorted by due date
- Quick complete action (checkbox)
- Quick delete action (dropdown menu)
- Links to full Activities page

### Activities Page
- Full CRUD for all activity types
- Filtering by type, status, assignee
- Search functionality
- Delete with confirmation

## Cache Management

### Query Keys
```typescript
activityKeys = {
  all: ['activities'],
  lists: () => ['activities', 'list'],
  list: (params) => ['activities', 'list', params],
  details: () => ['activities', 'detail'],
  detail: (id) => ['activities', 'detail', id],
}
```

### Invalidation Strategy
- On create: Invalidate all list queries
- On update: Invalidate list queries + specific detail
- On delete: Invalidate list queries + specific detail
- On complete/uncomplete: Invalidate list queries + specific detail

### Optimistic Updates
- Complete/uncomplete: Immediately update UI, rollback on error
- Delete: Immediately remove from list, rollback on error
- Provides instant feedback while maintaining data integrity

## Implementation Notes

### Dashboard Task Section

The dashboard shows **Upcoming Tasks** - all incomplete tasks sorted by due date. This was intentionally chosen over "Due Today" because:
1. Users want visibility into upcoming work, not just today
2. Prevents tasks from being "hidden" until due date
3. Better for planning and prioritization

To show only today's tasks, the query can use `dueToday: 'true'` filter.

### Delete Functionality

Delete is available in two places:
1. **Dashboard** - Dropdown menu on each task
2. **Activities Page** - Dropdown menu on each row

Both use soft delete (sets `deletedAt`) and require confirmation.

### Optimistic Updates

Complete and Delete actions use optimistic updates for instant UI feedback:
1. UI updates immediately when action is triggered
2. If API call fails, UI rolls back to previous state
3. After API call settles, data is refetched to ensure consistency

## Changelog

| Date | Change |
|------|--------|
| 2024-12-29 | Initial documentation |
| 2024-12-29 | Added date range filtering (dueBefore, dueAfter, dueToday) |
| 2024-12-29 | Added dashboard delete functionality |
| 2024-12-29 | Fixed dashboard section title to "Upcoming Tasks" |
| 2024-12-29 | Added optimistic updates for complete/delete |
