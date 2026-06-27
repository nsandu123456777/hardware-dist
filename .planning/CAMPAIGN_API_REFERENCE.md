# Email Campaign API Reference

**Base URL:** `https://api.zorahcrm.com/v1`
**Authentication:** Bearer token required for all endpoints

---

## Email Templates

### List Email Templates
```http
GET /email-templates
```

**Query Parameters:**
- `page` (number) - Page number (default: 1)
- `limit` (number) - Items per page (default: 20, max: 100)
- `search` (string) - Search name, description, subject
- `type` (string) - Filter by type (e.g., 'service_reminder', 'promotional')
- `branchId` (uuid) - Filter by branch
- `departmentId` (uuid) - Filter by department
- `isActive` (boolean) - Filter by active status
- `isDefault` (boolean) - Filter by default status

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Service Reminder Template",
      "subject": "Time for your {{vehicleMake}} service!",
      "description": "Monthly service reminder",
      "html": "<html>...",
      "text": "Plain text version",
      "json": { "sections": [...] },
      "branding": { "primaryColor": "#0066cc" },
      "type": "service_reminder",
      "branchId": "uuid",
      "departmentId": "uuid",
      "isActive": true,
      "isDefault": false,
      "createdBy": "uuid",
      "createdAt": "2026-01-25T10:00:00Z",
      "updatedAt": "2026-01-25T10:00:00Z",
      "branch": { "id": "uuid", "name": "Main Dealership" },
      "department": { "id": "uuid", "name": "Service" }
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "totalPages": 3
  }
}
```

### Get Email Template
```http
GET /email-templates/:id
```

**Response:** Same as list item

### Create Email Template
```http
POST /email-templates
```

**Request Body:**
```json
{
  "name": "Service Reminder Template",
  "subject": "Time for your {{vehicleMake}} service!",
  "description": "Monthly service reminder",
  "html": "<html><body><h1>Hello {{firstName}}!</h1>...",
  "text": "Hello {{firstName}}!...",
  "json": {
    "sections": [
      {
        "id": "header",
        "type": "header",
        "content": { "text": "Service Reminder" }
      }
    ]
  },
  "branding": {
    "primaryColor": "#0066cc",
    "accentColor": "#ff6600",
    "logoUrl": "https://example.com/logo.png"
  },
  "type": "service_reminder",
  "branchId": "uuid",
  "departmentId": "uuid",
  "isActive": true,
  "isDefault": false
}
```

**Response:**
```json
{
  "success": true,
  "data": { /* template object */ }
}
```

### Update Email Template
```http
PATCH /email-templates/:id
```

**Request Body:** Same as create (all fields optional)

### Delete Email Template
```http
DELETE /email-templates/:id
```

**Response:** 204 No Content

**Notes:**
- Cannot delete template used in campaigns
- Returns 400 if template has associated campaigns

### Preview Email Template
```http
POST /email-templates/:id/preview
```

**Request Body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "vehicleMake": "Toyota",
  "vehicleModel": "Camry",
  "vehicleYear": 2024
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "html": "<html><body><h1>Hello John!</h1>...",
    "text": "Hello John!...",
    "subject": "Time for your Toyota service!",
    "tokens": ["firstName", "lastName", "vehicleMake", "vehicleModel", "vehicleYear"]
  }
}
```

### Duplicate Email Template
```http
POST /email-templates/:id/duplicate
```

**Request Body:**
```json
{
  "name": "Service Reminder Template (Copy)"
}
```

**Response:**
```json
{
  "success": true,
  "data": { /* new template object */ }
}
```

### Send Test Email
```http
POST /email-templates/:id/test
```

**Request Body:**
```json
{
  "toEmail": "test@example.com",
  "personalizationData": {
    "firstName": "John",
    "vehicleMake": "Toyota"
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Test email queued for sending"
}
```

---

## Campaigns

### List Campaigns
```http
GET /campaigns
```

**Query Parameters:**
- `page` (number) - Page number
- `limit` (number) - Items per page
- `search` (string) - Search name, description
- `status` (string) - Filter by status (draft, scheduled, sending, completed, paused, failed)
- `type` (string) - Filter by type
- `branchId` (uuid) - Filter by branch
- `departmentId` (uuid) - Filter by department

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "January Service Campaign",
      "description": "Service reminders for vehicles due",
      "templateId": "uuid",
      "type": "service_reminder",
      "status": "completed",
      "scheduledFor": "2026-01-20T09:00:00Z",
      "startedAt": "2026-01-20T09:00:00Z",
      "completedAt": "2026-01-20T12:30:00Z",
      "totalRecipients": 500,
      "sentCount": 498,
      "deliveredCount": 495,
      "openedCount": 245,
      "clickedCount": 89,
      "bouncedCount": 2,
      "complainedCount": 0,
      "failedCount": 2,
      "segmentation": {
        "vehicleMake": ["Toyota", "Honda"],
        "mileageMin": 30000
      },
      "metadata": {},
      "branchId": "uuid",
      "departmentId": null,
      "createdBy": "uuid",
      "createdAt": "2026-01-15T10:00:00Z",
      "updatedAt": "2026-01-20T12:30:00Z",
      "template": {
        "id": "uuid",
        "name": "Service Reminder Template",
        "subject": "Time for service!"
      },
      "branch": { "id": "uuid", "name": "Main Dealership" }
    }
  ],
  "meta": { /* pagination */ }
}
```

### Get Campaign
```http
GET /campaigns/:id
```

**Response:** Same as list item

### Create Campaign
```http
POST /campaigns
```

**Request Body:**
```json
{
  "name": "January Service Campaign",
  "description": "Service reminders for vehicles due",
  "templateId": "uuid",
  "type": "service_reminder",
  "segmentation": {
    "vehicleMake": ["Toyota", "Honda"],
    "vehicleModel": ["Camry", "Accord"],
    "vehicleYearMin": 2018,
    "vehicleYearMax": 2024,
    "mileageMin": 30000,
    "mileageMax": 100000,
    "lifecycleStage": ["customer"],
    "tags": ["service-due"],
    "branchIds": ["uuid1", "uuid2"],
    "lastServiceDaysAgo": 180,
    "purchaseDateAfter": "2020-01-01",
    "purchaseDateBefore": "2024-12-31"
  },
  "metadata": {
    "customData": { "season": "winter" }
  },
  "branchId": "uuid",
  "departmentId": "uuid",
  "scheduledFor": "2026-01-20T09:00:00Z"
}
```

**Response:**
```json
{
  "success": true,
  "data": { /* campaign object with calculated totalRecipients */ }
}
```

**Notes:**
- Validates template exists and is active
- Calculates recipient count from segmentation
- Returns 400 if no recipients match criteria

### Update Campaign
```http
PATCH /campaigns/:id
```

**Request Body:** Same as create (all fields optional)

**Notes:**
- Cannot edit campaigns with status 'sending' or 'completed'
- Recalculates recipients if segmentation changed

### Delete Campaign
```http
DELETE /campaigns/:id
```

**Response:** 204 No Content

**Notes:**
- Cannot delete campaigns with status 'sending'

### Get Campaign Statistics
```http
GET /campaigns/:id/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalRecipients": 500,
    "sentCount": 498,
    "deliveredCount": 495,
    "openedCount": 245,
    "clickedCount": 89,
    "bouncedCount": 2,
    "complainedCount": 0,
    "failedCount": 2,
    "openRate": 0.49,
    "clickRate": 0.178,
    "bounceRate": 0.004,
    "complaintRate": 0
  }
}
```

### Execute Campaign
```http
POST /campaigns/:id/execute
```

**Request Body:**
```json
{
  "campaignId": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Campaign execution queued"
}
```

**Notes:**
- Queues campaign to BullMQ for sending
- Changes status from 'draft' to 'sending'
- If scheduledFor is in the future, status becomes 'scheduled'

### Pause Campaign
```http
POST /campaigns/:id/pause
```

**Response:**
```json
{
  "success": true,
  "data": { /* updated campaign with status: 'paused' */ }
}
```

**Notes:**
- Only campaigns with status 'sending' can be paused

### Resume Campaign
```http
POST /campaigns/:id/resume
```

**Response:**
```json
{
  "success": true,
  "data": { /* updated campaign with status: 'sending' */ }
}
```

**Notes:**
- Only campaigns with status 'paused' can be resumed

---

## Suppressions

### List Suppressions
```http
GET /suppressions
```

**Query Parameters:**
- `page` (number)
- `limit` (number)
- `search` (string) - Search email
- `reason` (string) - BOUNCE, COMPLAINT, MANUAL, UNSUBSCRIBE
- `source` (string) - ses_webhook, manual, import, unsubscribe_link

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "email": "bounce@example.com",
      "reason": "BOUNCE",
      "bounceType": "Permanent",
      "bounceSubtype": "NoEmail",
      "source": "ses_webhook",
      "sourceId": "campaign_send_id",
      "metadata": { /* full SES event data */ },
      "suppressedAt": "2026-01-20T10:00:00Z",
      "createdAt": "2026-01-20T10:00:00Z",
      "updatedAt": "2026-01-20T10:00:00Z"
    }
  ],
  "meta": { /* pagination */ }
}
```

### Add Suppression
```http
POST /suppressions
```

**Request Body:**
```json
{
  "email": "unsubscribe@example.com",
  "reason": "MANUAL",
  "source": "manual",
  "bounceType": null,
  "bounceSubtype": null,
  "metadata": { "note": "Customer requested removal" }
}
```

**Response:**
```json
{
  "success": true,
  "data": { /* suppression object */ }
}
```

### Remove Suppression
```http
DELETE /suppressions/:email
```

**Response:** 204 No Content

**Notes:**
- Cannot remove complaint suppressions (legal requirement)
- Cannot remove permanent bounce suppressions

### Check Suppression
```http
GET /suppressions/check/:email
```

**Response:**
```json
{
  "success": true,
  "data": {
    "email": "test@example.com",
    "isSuppressed": true,
    "suppression": { /* suppression object */ }
  }
}
```

### Export Suppressions
```http
GET /suppressions/export
```

**Response:**
```json
{
  "success": true,
  "data": [
    "bounce1@example.com",
    "bounce2@example.com",
    "complaint@example.com"
  ]
}
```

### Get Suppression Statistics
```http
GET /suppressions/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "total": 145,
    "byReason": {
      "BOUNCE": 89,
      "COMPLAINT": 12,
      "MANUAL": 34,
      "UNSUBSCRIBE": 10
    },
    "bySource": {
      "ses_webhook": 101,
      "manual": 34,
      "import": 10
    }
  }
}
```

### Bulk Suppress
```http
POST /suppressions/bulk
```

**Request Body:**
```json
{
  "emails": [
    "bounce1@example.com",
    "bounce2@example.com"
  ],
  "reason": "MANUAL",
  "source": "import"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "suppressed": 98,
    "skipped": 2
  }
}
```

---

## Webhooks

### SES Event Webhook
```http
POST /webhooks/ses
```

**Request Body:** SNS notification format

**Event Types Handled:**
- **SubscriptionConfirmation** - Auto-confirms subscription
- **Bounce** - Updates CampaignSend, auto-suppresses permanent bounces
- **Complaint** - Updates CampaignSend, auto-suppresses (legal requirement)
- **Delivery** - Updates CampaignSend with delivery timestamp
- **Open** - Tracks first/last open, increments count
- **Click** - Tracks first/last click, increments count

**Response:**
```json
{
  "status": "processed"
}
```

**Required Tags:**
- `campaign_send_id` - Maps event to CampaignSend record
- `tenant_id` - For suppression isolation

---

## Personalization Tokens

Available tokens for email templates:

**Contact:**
- `{{firstName}}` - Contact first name
- `{{lastName}}` - Contact last name
- `{{email}}` - Contact email

**Vehicle:**
- `{{vehicleMake}}` - Vehicle make (Toyota)
- `{{vehicleModel}}` - Vehicle model (Camry)
- `{{vehicleYear}}` - Vehicle year (2024)

**Branch:**
- `{{branchName}}` - Dealership branch name
- `{{branchAddress}}` - Branch address
- `{{branchPhone}}` - Branch phone number

**Sales Rep:**
- `{{salesRepName}}` - Assigned sales representative

**Custom:**
- Any key in personalizationData passed to preview/send

---

## Error Responses

### Validation Error (400)
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "templateId",
        "message": "Invalid template ID",
        "code": "invalid_string"
      }
    ]
  }
}
```

### Not Found (404)
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Email template not found"
  }
}
```

### Forbidden (403)
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have access to this branch"
  }
}
```

### Bad Request (400)
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "No recipients match the segmentation criteria"
  }
}
```

---

## Rate Limits

- **API requests:** 100/minute per user
- **Email sending:** 14/second (default SES quota, configurable)
- **Webhook processing:** No limit (SNS handles retry)
