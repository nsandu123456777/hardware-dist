# Sequences Module

The Sequences module provides automated email outreach capabilities, allowing users to create multi-step email sequences that can be scheduled and sent to contacts automatically.

## Overview

Sequences are automated email workflows that help sales and marketing teams nurture leads through a series of timed email touchpoints. Each sequence consists of steps that can be either:
- **Email steps**: Send an email to the contact
- **Wait steps**: Pause for a specified number of days before the next step

## Database Schema

### Sequence

```prisma
model Sequence {
  id          String          @id @default(uuid())
  tenantId    String          @map("tenant_id")
  name        String
  status      SequenceStatus  @default(draft)
  settings    Json            @default("{}")
  createdBy   String          @map("created_by")
  createdAt   DateTime        @default(now()) @map("created_at")
  updatedAt   DateTime        @updatedAt @map("updated_at")

  tenant      Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  steps       SequenceStep[]
  enrollments SequenceEnrollment[]

  @@index([tenantId])
  @@index([tenantId, status])
  @@map("sequences")
}

enum SequenceStatus {
  draft
  active
  paused
}
```

### SequenceStep

```prisma
model SequenceStep {
  id          String    @id @default(uuid())
  sequenceId  String    @map("sequence_id")
  type        String    // 'email' or 'wait'
  order       Int
  subject     String?
  content     String?
  waitDays    Int?      @map("wait_days")
  createdAt   DateTime  @default(now()) @map("created_at")

  sequence    Sequence  @relation(fields: [sequenceId], references: [id], onDelete: Cascade)

  @@index([sequenceId])
  @@map("sequence_steps")
}
```

### SequenceEnrollment

```prisma
model SequenceEnrollment {
  id          String    @id @default(uuid())
  sequenceId  String    @map("sequence_id")
  contactId   String    @map("contact_id")
  status      String    @default("active") // active, completed, replied, cancelled
  currentStep Int       @default(0) @map("current_step")
  enrolledAt  DateTime  @default(now()) @map("enrolled_at")
  nextStepAt  DateTime? @map("next_step_at")

  sequence    Sequence  @relation(fields: [sequenceId], references: [id], onDelete: Cascade)
  contact     Contact   @relation(fields: [contactId], references: [id], onDelete: Cascade)

  @@unique([sequenceId, contactId])
  @@index([sequenceId])
  @@index([contactId])
  @@map("sequence_enrollments")
}
```

## API Endpoints

### Sequences

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/sequences` | List all sequences with pagination |
| POST | `/sequences` | Create a new sequence |
| GET | `/sequences/:id` | Get a single sequence with steps |
| PATCH | `/sequences/:id` | Update a sequence |
| DELETE | `/sequences/:id` | Delete a sequence |
| GET | `/sequences/:id/stats` | Get sequence statistics |

### Steps

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/sequences/:id/steps` | Add a step to a sequence |
| PATCH | `/sequences/:id/steps/:stepId` | Update a step |
| DELETE | `/sequences/:id/steps/:stepId` | Delete a step |

### Enrollments

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/sequences/:id/enrollments` | List enrollments |
| POST | `/sequences/:id/enroll` | Enroll contacts |
| POST | `/sequences/:id/enrollments/:enrollmentId/cancel` | Cancel enrollment |

## Request/Response Examples

### Create Sequence

**Request:**
```json
POST /sequences
{
  "name": "New Lead Nurturing",
  "settings": {
    "description": "Automated follow-up for new leads"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "sequence": {
      "id": "uuid",
      "name": "New Lead Nurturing",
      "status": "draft",
      "settings": {
        "description": "Automated follow-up for new leads"
      },
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z",
      "steps": []
    }
  }
}
```

### Add Step

**Request (Email Step):**
```json
POST /sequences/:id/steps
{
  "type": "email",
  "subject": "Quick intro from {{company_name}}",
  "content": "Hi {{first_name}},\n\nI wanted to reach out..."
}
```

**Request (Wait Step):**
```json
POST /sequences/:id/steps
{
  "type": "wait",
  "waitDays": 2
}
```

### Enroll Contacts

**Request:**
```json
POST /sequences/:id/enroll
{
  "contactIds": ["uuid1", "uuid2", "uuid3"]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "enrolled": 3,
    "skipped": 0,
    "enrollments": [...]
  }
}
```

### Get Stats

**Request:**
```
GET /sequences/:id/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "enrolled": 150,
    "active": 45,
    "completed": 80,
    "cancelled": 10,
    "replied": 15,
    "sent": 0,
    "opened": 0,
    "clicked": 0,
    "openRate": 0,
    "clickRate": 0,
    "replyRate": 10
  }
}
```

## Frontend Integration

### Hooks Available

```typescript
import {
  useSequences,
  useSequence,
  useCreateSequence,
  useUpdateSequence,
  useDeleteSequence,
  useAddStep,
  useUpdateStep,
  useDeleteStep,
  useSequenceEnrollments,
  useEnrollContacts,
  useCancelEnrollment,
  useSequenceStats,
} from '@/hooks/api/useSequences'
```

### Example Usage

```tsx
// List sequences with filtering
const { data, isLoading } = useSequences({
  status: 'active',
  search: 'nurturing',
})

// Get single sequence with steps
const { data: sequence } = useSequence(sequenceId)

// Create a new sequence
const createMutation = useCreateSequence()
await createMutation.mutateAsync({
  name: 'My Sequence',
})

// Add a step
const addStepMutation = useAddStep()
await addStepMutation.mutateAsync({
  sequenceId,
  data: {
    type: 'email',
    subject: 'Hello {{first_name}}',
    content: 'Email body...',
  },
})

// Enroll contacts
const enrollMutation = useEnrollContacts()
await enrollMutation.mutateAsync({
  sequenceId,
  data: { contactIds: ['uuid1', 'uuid2'] },
})

// Get stats
const { data: stats } = useSequenceStats(sequenceId)
```

## Sequence Statuses

| Status | Description |
|--------|-------------|
| `draft` | Sequence is being built, not active |
| `active` | Sequence is running, emails will be sent |
| `paused` | Sequence is temporarily stopped |

## Enrollment Statuses

| Status | Description |
|--------|-------------|
| `active` | Contact is progressing through the sequence |
| `completed` | Contact has finished all steps |
| `replied` | Contact replied to an email |
| `cancelled` | Enrollment was manually cancelled |

## Template Variables

Email steps support template variables that are replaced with contact data:

| Variable | Description |
|----------|-------------|
| `{{first_name}}` | Contact's first name |
| `{{last_name}}` | Contact's last name |
| `{{email}}` | Contact's email address |
| `{{company_name}}` | Associated company name |

## Implementation Status

### Completed

- [x] Sequence CRUD operations
- [x] Step CRUD operations
- [x] Enrollment management
- [x] Stats endpoint
- [x] Frontend detail page connected to API
- [x] Loading states and error handling

### Planned

- [ ] Email tracking (opens, clicks)
- [ ] SequenceEmail model for tracking
- [ ] Automatic step execution scheduler
- [ ] Reply detection integration
- [ ] Per-step analytics
- [ ] A/B testing for email variants
- [ ] Send window configuration

## File Structure

```
backend/
  src/modules/sequences/
    sequences.service.ts     # Business logic
    sequences.controller.ts  # Request handlers
    sequences.routes.ts      # Route definitions
    sequences.schema.ts      # Zod validation schemas

frontend/
  src/pages/
    Sequences.tsx            # Sequence list page
    SequenceDetail.tsx       # Sequence detail/edit page
  src/hooks/api/
    useSequences.ts          # React Query hooks
    useDefaultEmailConnection.ts  # Default email hook
  src/components/sequences/
    index.ts                 # Barrel export
    NoDefaultEmailAlert.tsx  # Warning when no default email
    DefaultEmailInfo.tsx     # Shows default email info
```

## Email Configuration

Sequences send emails using the tenant's **default email connection**. Before sequences can send emails:

1. **Connect an email account** in Settings > Email (Gmail, Outlook, or IMAP/SMTP)
2. **Set one as default** - click the star icon to mark as default

The frontend displays:
- A **warning banner** on the Sequences list page if no default email is configured
- A **"Sending From" section** in each sequence's Settings tab showing the current default email

### Frontend Components

```typescript
// Hook to get default email connection
import { useDefaultEmailConnection } from '@/hooks/api/useDefaultEmailConnection'

const { defaultConnection, hasConnections, isLoading } = useDefaultEmailConnection()

// Components for displaying email status
import { NoDefaultEmailAlert, DefaultEmailInfo } from '@/components/sequences'
```

## Notes

- Sequences require at least one step before activation
- Sequences require a default email connection to send emails
- Contacts can only be enrolled once per sequence
- Deleting a sequence also deletes all steps and enrollments
- The `settings` field is a JSON object for future configuration options
