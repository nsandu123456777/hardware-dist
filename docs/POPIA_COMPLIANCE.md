# POPIA Compliance Module

## Overview

The POPIA (Protection of Personal Information Act) Compliance Module provides comprehensive tools for South African automotive dealerships to manage data privacy compliance. This module enables organizations to:

- Track and manage consent across contacts
- Process Data Subject Requests (DSRs) within legal timeframes
- Monitor data quality and retention compliance
- Perform bulk compliance operations
- Generate compliance reports and audit trails

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                           Frontend                                   │
├─────────────────────────────────────────────────────────────────────┤
│  POPIAComplianceDashboard    │    DSRManagement                     │
│  - Compliance scoring        │    - Request list & filtering        │
│  - Consent analytics         │    - Workflow management             │
│  - Data quality metrics      │    - Identity verification           │
│  - Retention tracking        │    - Request completion              │
│  - Branch comparison         │    - Assignment & notes              │
│  - Bulk actions              │                                       │
├─────────────────────────────────────────────────────────────────────┤
│                    React Query Hooks (usePOPIACompliance.ts)        │
│  - Dashboard data fetching   │    - DSR CRUD operations             │
│  - Consent mutations         │    - Bulk operation mutations        │
│  - Cache invalidation        │    - Audit log queries               │
├─────────────────────────────────────────────────────────────────────┤
│                           Backend                                    │
├─────────────────────────────────────────────────────────────────────┤
│  compliance.routes.ts        │    compliance.service.ts             │
│  - REST API endpoints        │    - Dashboard aggregation           │
│  - Request validation        │    - Consent statistics              │
│  - Authentication            │    - Review list generation          │
├──────────────────────────────┼──────────────────────────────────────┤
│  dsr.service.ts              │    bulk-compliance.service.ts        │
│  - DSR lifecycle mgmt        │    - Bulk consent updates            │
│  - Identity verification     │    - Bulk anonymization              │
│  - Request completion        │    - Bulk deletion                   │
│  - Contact data export       │    - Compliance report export        │
├─────────────────────────────────────────────────────────────────────┤
│                           Database (Prisma)                          │
├─────────────────────────────────────────────────────────────────────┤
│  DataSubjectRequest          │    ComplianceActionLog               │
│  DataSubjectRequestLog       │    ConsentLog (existing)             │
│  Contact (consent fields)    │                                       │
└─────────────────────────────────────────────────────────────────────┘
```

## Database Schema

### DataSubjectRequest

Tracks POPIA data subject requests through their lifecycle.

```prisma
model DataSubjectRequest {
  id                 String                     @id @default(uuid())
  tenantId           String                     @map("tenant_id")
  contactId          String                     @map("contact_id")
  requestType        DataSubjectRequestType     @map("request_type")
  status             DataSubjectRequestStatus   @default(pending)
  priority           DataSubjectRequestPriority @default(normal)
  requestedAt        DateTime                   @default(now())
  requestSource      String                     @map("request_source")
  requestMethod      String?                    @map("request_method")
  requesterName      String?                    @map("requester_name")
  requesterEmail     String?                    @map("requester_email")
  requesterPhone     String?                    @map("requester_phone")
  identityVerified   Boolean                    @default(false)
  identityVerifiedAt DateTime?                  @map("identity_verified_at")
  identityVerifiedBy String?                    @map("identity_verified_by")
  verificationMethod String?                    @map("verification_method")
  dueAt              DateTime                   @map("due_at")
  completedAt        DateTime?                  @map("completed_at")
  completedBy        String?                    @map("completed_by")
  assignedTo         String?                    @map("assigned_to")
  exportFormat       String?                    @map("export_format")
  exportUrl          String?                    @map("export_url")
  exportExpiresAt    DateTime?                  @map("export_expires_at")
  rectificationDetails Json?                    @map("rectification_details")
  deletionScope      Json?                      @map("deletion_scope")
  deletionDetails    String?                    @map("deletion_details")
  rejectionReason    String?                    @map("rejection_reason")
  internalNotes      String?                    @map("internal_notes")
  responseNotes      String?                    @map("response_notes")
  createdAt          DateTime                   @default(now())
  updatedAt          DateTime                   @updatedAt
}
```

### Enums

```prisma
enum DataSubjectRequestType {
  access        // Right to access personal data
  rectification // Right to correct inaccurate data
  deletion      // Right to erasure (right to be forgotten)
  portability   // Right to data portability
  restriction   // Right to restrict processing
  objection     // Right to object to processing
}

enum DataSubjectRequestStatus {
  pending     // Awaiting processing
  verifying   // Identity verification in progress
  processing  // Request being fulfilled
  completed   // Successfully completed
  rejected    // Rejected with reason
  cancelled   // Cancelled by requester or admin
}

enum DataSubjectRequestPriority {
  low
  normal
  high
  urgent
}
```

### ComplianceActionLog

Audit trail for all compliance-related actions.

```prisma
model ComplianceActionLog {
  id            String   @id @default(uuid())
  tenantId      String   @map("tenant_id")
  actionType    String   @map("action_type")
  entityType    String   @map("entity_type")
  entityId      String?  @map("entity_id")
  details       Json?
  affectedCount Int?     @map("affected_count")
  performedBy   String?  @map("performed_by")
  performedAt   DateTime @default(now())
  ipAddress     String?  @map("ip_address")
  userAgent     String?  @map("user_agent")
}
```

## API Endpoints

### Dashboard & Analytics

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/compliance/popia/dashboard` | Get full compliance dashboard data |
| GET | `/api/compliance/popia/review/:type` | Get contacts for review (stale, no_consent, duplicates, bounced) |
| GET | `/api/compliance/consent/stats` | Get consent statistics |
| GET | `/api/compliance/audit-logs` | Get compliance action audit logs |
| POST | `/api/compliance/export/report` | Export compliance report (JSON/CSV) |

### Data Subject Requests

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/compliance/dsr` | List DSRs with filtering |
| GET | `/api/compliance/dsr/metrics` | Get DSR metrics summary |
| GET | `/api/compliance/dsr/recent` | Get recent DSRs |
| GET | `/api/compliance/dsr/:id` | Get DSR details |
| POST | `/api/compliance/dsr` | Create new DSR |
| PATCH | `/api/compliance/dsr/:id` | Update DSR |
| POST | `/api/compliance/dsr/:id/verify` | Verify requester identity |
| POST | `/api/compliance/dsr/:id/complete-access` | Complete access request |
| POST | `/api/compliance/dsr/:id/complete-rectification` | Complete rectification request |
| POST | `/api/compliance/dsr/:id/complete-deletion` | Complete deletion request |
| GET | `/api/compliance/dsr/export/:contactId` | Generate contact data export |

### Consent Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/compliance/contacts/:id/consent-history` | Get consent history |
| GET | `/api/compliance/contacts/:id/can-send` | Check if can send marketing |
| POST | `/api/compliance/contacts/:id/consent` | Grant consent |
| DELETE | `/api/compliance/contacts/:id/consent` | Revoke consent |
| POST | `/api/compliance/consent/bulk` | Bulk consent update |

### Bulk Operations

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/compliance/bulk/anonymize` | Bulk anonymize contacts |
| POST | `/api/compliance/bulk/delete` | Bulk delete contacts |

## Frontend Components

### POPIAComplianceDashboard

Location: `frontend/src/components/reports/POPIAComplianceDashboard.tsx`

Main dashboard component providing:

- **Overview Tab**: Compliance score breakdown, branch comparison
- **Consent Tab**: Consent analytics, age breakdown, recent changes
- **Data Quality Tab**: Field completion rates, bounced emails, duplicates
- **Retention Tab**: Inactivity tracking, lifecycle stage analysis
- **Special PI Tab**: Finance applications, license data, trade-in finance info

Features:
- Branch filtering (for multi-branch organizations)
- Review tables with bulk selection
- Bulk action dialogs (grant consent, anonymize, delete)
- Export functionality
- Click-through to contact details

### DSRManagement

Location: `frontend/src/components/reports/DSRManagement.tsx`

Full DSR workflow management:

- **Metrics Cards**: Total, pending, overdue, completed counts
- **Request List**: Filterable by status, type, with search
- **Create Dialog**: Contact search, request type selection
- **Detail Dialog**: Full request information with workflow actions
- **Verification Dialog**: Identity verification workflow
- **Completion Dialog**: Request completion by type
- **Rejection Dialog**: Rejection with required reason

### React Query Hooks

Location: `frontend/src/hooks/api/usePOPIACompliance.ts`

#### Query Keys

```typescript
export const popiaKeys = {
  all: ['popia'],
  dashboard: (branchId?: string) => [..., 'dashboard', branchId],
  review: (type, page, limit) => [..., 'review', type, page, limit],
  dsr: {
    all: [..., 'dsr'],
    list: (params) => [..., 'list', params],
    detail: (id) => [..., 'detail', id],
    metrics: () => [..., 'metrics'],
    recent: (limit) => [..., 'recent', limit],
  },
  consent: {
    all: [..., 'consent'],
    stats: () => [..., 'stats'],
    history: (contactId) => [..., 'history', contactId],
    canSend: (contactId) => [..., 'canSend', contactId],
  },
  auditLogs: (params) => [..., 'auditLogs', params],
}
```

#### Available Hooks

**Dashboard:**
- `usePOPIADashboard(options)` - Full dashboard data
- `useReviewContacts(options)` - Paginated review lists

**DSR Management:**
- `useDSRList(options)` - List with filtering
- `useDSRDetail(id)` - Single DSR details
- `useDSRMetrics()` - Metrics summary
- `useRecentDSRs(limit)` - Recent requests
- `useCreateDSR()` - Create mutation
- `useUpdateDSR()` - Update mutation
- `useVerifyDSRIdentity()` - Verification mutation
- `useCompleteDSRAccess()` - Access completion
- `useCompleteDSRRectification()` - Rectification completion
- `useCompleteDSRDeletion()` - Deletion completion
- `useRejectDSR()` - Rejection mutation

**Consent:**
- `useConsentStats()` - Consent statistics
- `useConsentHistory(contactId)` - Contact consent history
- `useCanSendEmail(contactId)` - Marketing permission check
- `useGrantConsent()` - Grant mutation
- `useRevokeConsent()` - Revoke mutation
- `useBulkConsent()` - Bulk consent mutation

**Bulk Operations:**
- `useBulkAnonymize()` - Anonymize contacts
- `useBulkDelete()` - Delete contacts

**Audit:**
- `useComplianceAuditLogs(options)` - Audit log query

## Backend Services

### DSRService

Location: `backend/src/modules/compliance/dsr.service.ts`

Key methods:

```typescript
class DSRService {
  // CRUD
  create(tenantId, input, userId?, ipAddress?)
  getById(tenantId, id)
  list(tenantId, options)
  update(tenantId, id, input, userId?)

  // Workflow
  verifyIdentity(tenantId, id, verificationMethod, userId?, ipAddress?)
  completeAccessRequest(tenantId, id, input, userId?, ipAddress?)
  completeRectificationRequest(tenantId, id, input, userId?, ipAddress?)
  completeDeletionRequest(tenantId, id, input, userId?, ipAddress?)

  // Analytics
  getMetrics(tenantId)
  getRecent(tenantId, limit)

  // Export
  generateContactExport(tenantId, contactId, format)
}
```

### BulkComplianceService

Location: `backend/src/modules/compliance/bulk-compliance.service.ts`

Key methods:

```typescript
class BulkComplianceService {
  bulkUpdateConsent(tenantId, input, userId?, ipAddress?)
  bulkAnonymize(tenantId, input, userId?, ipAddress?)
  bulkDelete(tenantId, input, userId?, ipAddress?)
  exportComplianceReport(tenantId, options)
  getComplianceActionLogs(tenantId, options)
}
```

## POPIA Compliance Features

### 30-Day Response Requirement

DSRs are automatically assigned a due date 30 days from creation. The system:
- Highlights overdue requests in red
- Shows "Overdue" badge and count in metrics
- Allows filtering for overdue requests only

### Identity Verification

Before processing sensitive requests, identity must be verified:
- Multiple verification methods supported
- Verification is logged with timestamp and method
- Request status changes to "verifying" then "processing"

### Right to Access (Section 23)

Data subjects can request all personal information held about them:
- Auto-generates comprehensive data export
- Includes contact info, deals, activities, quotes, invoices
- Export formats: JSON, CSV, PDF
- Export URL with expiration for secure delivery

### Right to Rectification (Section 24)

Data subjects can request correction of inaccurate data:
- Records what was changed (old vs new values)
- Creates audit trail of modifications

### Right to Deletion (Section 24)

Data subjects can request erasure of personal data:
- Configurable deletion scope (contacts, deals, activities, etc.)
- Option to anonymize vs hard delete
- Cascading deletion of related records
- Soft delete with PII removal for audit trail preservation

### Consent Management

Full consent lifecycle tracking:
- Grant/revoke consent with source tracking
- Consent age monitoring (POPIA requires fresh consent)
- Bulk consent operations
- Complete consent history per contact

### Audit Trail

All compliance actions are logged:
- Who performed the action
- When it was performed
- What was affected
- IP address and user agent (where available)

## Usage Examples

### Creating a DSR

```typescript
const createDSR = useCreateDSR()

await createDSR.mutateAsync({
  contactId: 'contact-uuid',
  requestType: 'access',
  requestSource: 'email',
  priority: 'normal',
  internalNotes: 'Customer called to request their data'
})
```

### Processing an Access Request

```typescript
const verifyIdentity = useVerifyDSRIdentity()
const completeAccess = useCompleteDSRAccess()

// Step 1: Verify identity
await verifyIdentity.mutateAsync({
  id: dsrId,
  verificationMethod: 'id_document'
})

// Step 2: Complete with export
await completeAccess.mutateAsync({
  id: dsrId,
  exportFormat: 'csv',
  exportUrl: '/api/compliance/dsr/export/contact-id',
  exportExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  responseNotes: 'Data export sent via secure link'
})
```

### Bulk Consent Update

```typescript
const bulkConsent = useBulkConsent()

await bulkConsent.mutateAsync({
  contactIds: ['id1', 'id2', 'id3'],
  action: 'grant',
  consentType: 'email',
  source: 'opt_in_form'
})
```

## Security Considerations

1. **Authentication**: All endpoints require authentication via JWT
2. **Authorization**: Tenant isolation ensures data separation
3. **Audit Logging**: All actions are logged for compliance
4. **Data Minimization**: Exports only include necessary data
5. **Secure Exports**: Export URLs have expiration times
6. **Soft Deletes**: Contact deletions preserve audit trail

## Future Enhancements

- [ ] Automated DSR reminder emails
- [ ] Integration with email for consent collection
- [ ] Automated data retention policies
- [ ] POPIA compliance scoring algorithm refinement
- [ ] Multi-language support for DSR communications
- [ ] PDF report generation with branding
- [ ] Webhook notifications for DSR status changes
