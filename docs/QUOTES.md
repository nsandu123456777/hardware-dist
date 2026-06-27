# Quotes Feature Documentation

## Overview

The Quotes module enables users to create, manage, and share professional quotes with clients. Quotes can be generated as PDFs, sent via email, and shared via public links.

## Architecture

### Hybrid PDF Generation Strategy

The system uses a **hybrid approach** for PDF generation:

| Quote Status | PDF Storage | Behavior |
|--------------|-------------|----------|
| Draft | Not stored | PDF generated on-demand when downloaded |
| Sent | Stored in GCS | PDF generated and stored when quote is sent (immutable record) |
| Viewed/Accepted/Rejected | Stored in GCS | Uses previously stored PDF |
| Expired | Stored in GCS | Uses previously stored PDF |

This approach ensures:
- Drafts can be edited without regenerating PDFs
- Sent quotes become immutable legal records
- Storage is used efficiently (only for finalized quotes)

### Data Flow

```
User Creates Quote
        │
        ▼
   Draft Quote ──────► Download PDF (on-demand, not stored)
        │
        ▼
  User Sends Quote
        │
        ├──► Generate PDF
        ├──► Store PDF in GCS
        ├──► Generate public token (optional)
        └──► Send email with PDF attachment
        │
        ▼
    Sent Quote ◄──► Public View (via token)
        │
        ▼
  Accept/Reject/Expire
```

## Database Schema

The Quote model includes the following PDF and sharing fields:

```prisma
model Quote {
  // ... existing fields ...

  // PDF Document Storage
  pdfKey             String?   @map("pdf_key")           // GCS object key
  pdfGeneratedAt     DateTime? @map("pdf_generated_at")  // When PDF was generated
  pdfVersion         Int       @default(0) @map("pdf_version") // For versioning

  // Public Sharing (legacy - for manually generated links)
  publicToken        String?   @unique @map("public_token")      // Secure token
  publicTokenExpiresAt DateTime? @map("public_token_expires_at") // Token expiry

  // Recipient-specific tokens (for sent quotes)
  recipients         QuoteRecipient[]
}
```

### Recipient Tracking

The `QuoteRecipient` model tracks individual recipients with unique tokens:

```prisma
enum QuoteRecipientType {
  to
  cc
  bcc
}

model QuoteRecipient {
  id              String              @id @default(uuid())
  quoteId         String              @map("quote_id")
  email           String              // Recipient email address
  type            QuoteRecipientType  // to, cc, or bcc

  // Unique token for this specific recipient
  token           String              @unique
  tokenExpiresAt  DateTime?           @map("token_expires_at")

  // View tracking
  viewedAt        DateTime?           @map("viewed_at")     // First view timestamp
  viewCount       Int                 @default(0) @map("view_count")
  lastViewedAt    DateTime?           @map("last_viewed_at") // Most recent view

  createdAt       DateTime            @default(now()) @map("created_at")

  quote           Quote               @relation(fields: [quoteId], references: [id], onDelete: Cascade)

  @@index([quoteId])
  @@index([token])
  @@index([quoteId, type])
  @@map("quote_recipients")
}
```

## API Endpoints

### Authenticated Endpoints

All authenticated endpoints require JWT token and tenant context.

#### Download PDF
```
GET /quotes/:id/pdf
```
Generates and returns PDF on-the-fly. For sent quotes, may return stored PDF.

**Response:** Binary PDF file with headers:
- `Content-Type: application/pdf`
- `Content-Disposition: attachment; filename="Q-2024-0001.pdf"`

#### Generate and Store PDF
```
POST /quotes/:id/generate-pdf
```
Generates PDF and stores it in Google Cloud Storage.

**Response:**
```json
{
  "success": true,
  "data": {
    "pdfKey": "quotes/tenant-id/Q-2024-0001-v1.pdf",
    "pdfUrl": "https://storage.googleapis.com/..."
  }
}
```

#### Send Quote
```
POST /quotes/:id/send
```
Sends quote via email with PDF attachment.

**Request Body:**
```json
{
  "to": ["client@example.com"],        // Optional: defaults to contact email
  "cc": ["manager@example.com"],       // Optional
  "bcc": ["records@example.com"],      // Optional
  "message": "Custom message...",       // Optional: personal message
  "subject": "Custom subject",          // Optional: overrides default
  "includePublicLink": true,            // Optional: default true
  "linkExpiresInDays": 30              // Optional: default 30
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "quote": { ... },
    "emailSent": true,
    "publicUrl": "https://app.zorahcrm.com/q/abc123...",
    "emailLogId": "uuid"
  }
}
```

#### Generate Share Link
```
POST /quotes/:id/share
```
Creates a public sharing link for the quote.

**Request Body:**
```json
{
  "expiresInDays": 30
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "abc123...",
    "url": "https://app.zorahcrm.com/q/abc123...",
    "expiresAt": "2024-02-15T00:00:00.000Z"
  }
}
```

#### Revoke Share Link
```
DELETE /quotes/:id/share
```
Revokes the public sharing link.

### Public Endpoints (No Authentication)

These endpoints allow external users to view shared quotes.

#### View Public Quote
```
GET /public/q/:token
```
Returns quote data for public viewing.

**Response:**
```json
{
  "success": true,
  "data": {
    "quote": {
      "quoteNumber": "Q-2024-0001",
      "status": "sent",
      "total": 15000,
      "lineItems": [...],
      ...
    }
  }
}
```

#### Download Public PDF
```
GET /public/q/:token/pdf
```
Downloads the quote PDF without authentication.

**Response:** Binary PDF file

## Backend Services

### PDF Generation Service

Location: `backend/src/services/pdf.service.ts`

The PDF service uses PDFKit to generate professional quote documents.

**Features:**
- Company branding (name, address, logo placeholder)
- Quote header with number, date, validity
- Client/contact information
- Line items table with quantities, prices, discounts, tax rates
- Totals section (subtotal, tax, discount, total)
- Notes and terms sections
- Page numbers and footer
- Multiple PDF layouts (standard, modern, minimal)
- Template branding overrides

**Line Items Table Columns:**

| Column | Description | Alignment |
|--------|-------------|-----------|
| DESCRIPTION | Product/service name | Left |
| QTY | Quantity | Center |
| UNIT PRICE | Price per unit (currency) | Right |
| DISC. | Discount amount (currency) or "-" | Right |
| TAX % | Tax rate percentage | Right |
| TOTAL | Line total including tax | Right |

**Dynamic Column System:**

The table uses a proportional width system where column ratios sum to 1.0:

```typescript
const QUOTE_TABLE_COLUMNS = [
  { key: 'description', widthRatio: 0.34 },  // ~168 pts
  { key: 'qty', widthRatio: 0.08 },          // ~40 pts
  { key: 'unitPrice', widthRatio: 0.16 },    // ~79 pts
  { key: 'discount', widthRatio: 0.10 },     // ~50 pts
  { key: 'tax', widthRatio: 0.10 },          // ~50 pts
  { key: 'total', widthRatio: 0.22 },        // ~109 pts
];
```

This ensures columns always fit within the page content width (495.28 pts for A4).

**Usage:**
```typescript
import { generateQuotePDF } from '@/services/pdf.service.js';

const result = await generateQuotePDF({
  quote: quoteData,
  tenant: tenantData,
  template: templateData, // Optional - for branding/layout overrides
});

// result.buffer - PDF buffer
// result.filename - Suggested filename
// result.contentType - 'application/pdf'
// result.size - File size in bytes
```

### Quote Service Extensions

Location: `backend/src/modules/quotes/quote.service.ts`

New methods added to QuoteService:

| Method | Description |
|--------|-------------|
| `generatePDF(request, id)` | Generates PDF on-demand |
| `generateAndStorePDF(request, id)` | Generates and stores PDF in GCS |
| `generatePublicToken(request, id, expiresInDays?)` | Creates share link |
| `revokePublicToken(request, id)` | Revokes share link |
| `getByPublicToken(token)` | Fetches quote by public token |
| `generatePDFByPublicToken(token)` | Generates PDF for public access |
| `sendQuote(request, id, options?)` | Sends quote via email |

### Storage Integration

PDFs are stored in Google Cloud Storage using the existing storage service:

```typescript
import { uploadFile, getFileUrl } from '@/services/storage.service.js';

// Upload PDF
const key = `quotes/${tenantId}/${quoteNumber}-v${version}.pdf`;
await uploadFile(key, pdfBuffer, 'application/pdf');

// Get download URL
const url = await getFileUrl(key);
```

## Frontend Integration

### React Hooks

Location: `frontend/src/hooks/api/useQuotes.ts`

#### useSendQuote
```typescript
const sendQuote = useSendQuote();

await sendQuote.mutateAsync({
  id: quoteId,
  options: {
    to: ['client@example.com'],
    cc: ['manager@example.com'],
    message: 'Please review the attached quote.',
    includePublicLink: true,
  }
});
```

#### useDownloadQuotePDF
```typescript
const downloadPDF = useDownloadQuotePDF();

await downloadPDF.mutateAsync({
  id: quoteId,
  quoteNumber: 'Q-2024-0001'
});
// Automatically triggers download
```

#### useGenerateShareLink
```typescript
const generateLink = useGenerateShareLink();

const result = await generateLink.mutateAsync({
  id: quoteId,
  expiresInDays: 30
});
// result.url contains the shareable link
```

### Public Quote Hooks

Location: `frontend/src/hooks/api/usePublicQuote.ts`

```typescript
// Fetch public quote
const { data: quote, isLoading } = usePublicQuote(token);

// Download public PDF
const downloadPDF = useDownloadPublicQuotePDF();
await downloadPDF.mutateAsync({ token, quoteNumber });
```

### Pages

#### QuoteDetail Page
Location: `frontend/src/pages/QuoteDetail.tsx`

Features:
- Download PDF button
- Print button (opens PDF in new tab for printing)
- Copy Link button (generates and copies share link)
- Send Quote dialog with CC/BCC support
- Share link confirmation dialog

#### Public Quote Page
Location: `frontend/src/pages/public/PublicQuotePage.tsx`

Route: `/q/:token`

Features:
- View quote details without logging in
- Download PDF button
- Print button
- Mobile-responsive design
- Error handling for expired/invalid links

## Scheduled Tasks

### Quote Expiry Task

Location: `backend/src/modules/tasks/tasks.routes.ts`

```
POST /tasks/quote-expiry
```

This endpoint is designed to be called by Google Cloud Scheduler daily. It:
1. Finds all quotes with `validUntil` date in the past
2. Filters to only `sent` or `viewed` status
3. Updates their status to `expired`

**Request Body (optional):**
```json
{
  "tenantId": "uuid"  // Optional: filter to specific tenant
}
```

**Response:**
```json
{
  "success": true,
  "expired": 5
}
```

### Setting Up Cloud Scheduler

To enable automatic quote expiry:

```bash
gcloud scheduler jobs create http quote-expiry-daily \
  --location=europe-west1 \
  --schedule="0 2 * * *" \
  --uri="https://your-api.run.app/tasks/quote-expiry" \
  --http-method=POST \
  --headers="Content-Type=application/json" \
  --oidc-service-account-email=your-service-account@project.iam.gserviceaccount.com
```

This runs daily at 2 AM.

## Email Integration

When a quote is sent, the system:

1. Generates and stores the PDF (if cloud storage is configured)
2. Generates a public share link (if enabled)
3. Builds an HTML email with:
   - Quote summary (number, total, validity)
   - Personal message (if provided)
   - Public link (if enabled)
   - PDF attachment
4. Sends via the email service (uses tenant's configured email connection)
5. Creates an email log entry (visible in Inbox)

### Email Template

The email includes:
- Professional header with quote number
- Personalized greeting using contact name
- Optional custom message from sender
- Quote summary table (number, total, validity date)
- Link to view online (if enabled)
- PDF attachment

## Recipient View Tracking

### Overview

When a quote is sent via email, the system distinguishes between primary recipients (TO) and secondary recipients (CC/BCC) to ensure accurate view tracking. **Only primary (TO) recipients trigger the quote's "viewed" status change.**

### Why This Matters

- Sales representatives often CC themselves or their managers on quote emails
- Without recipient distinction, internal users viewing the quote would trigger "viewed" status
- This leads to inaccurate reporting - the sales rep sees "viewed" but the actual client may not have seen it yet

### How It Works

1. **Token Generation:** When sending a quote:
   - Each recipient (TO, CC, BCC) receives a unique token
   - Recipient type (to/cc/bcc) is stored with the token
   - Only TO recipients receive the public link in their email
   - CC/BCC recipients receive the email with PDF attachment but no public link

2. **View Tracking:** When a token is accessed:
   - The recipient's `viewedAt`, `viewCount`, and `lastViewedAt` are updated
   - If the recipient type is `to` AND the quote hasn't been viewed:
     - Quote's `viewedAt` is set
     - Quote's `status` changes to `viewed`
   - CC/BCC views are tracked on the recipient record but don't affect quote status

3. **Legacy Support:** For backward compatibility:
   - Manually generated share links (via "Copy Link") still use `Quote.publicToken`
   - These legacy tokens trigger "viewed" status (owner-initiated sharing)

### Token Lookup Priority

When a public link is accessed:
1. First, check `QuoteRecipient.token` (recipient-specific)
2. If not found, check `Quote.publicToken` (legacy)

### Data Model

```
Quote (status: sent)
  │
  ├── QuoteRecipient (type: to, email: client@example.com)
  │     └── Views trigger quote "viewed" status
  │
  ├── QuoteRecipient (type: cc, email: manager@company.com)
  │     └── Views tracked but don't affect quote status
  │
  └── QuoteRecipient (type: bcc, email: records@company.com)
        └── Views tracked but don't affect quote status
```

### Email Behavior

| Recipient Type | Receives PDF | Receives Public Link | Views Trigger Status |
|----------------|--------------|----------------------|---------------------|
| TO             | ✅           | ✅                   | ✅                  |
| CC             | ✅           | ❌                   | ❌                  |
| BCC            | ✅           | ❌                   | ❌                  |

## Security Considerations

### Public Token Security
- Tokens are 32-byte cryptographically secure random values
- Stored as hex strings (64 characters)
- Can have expiration dates
- Can be revoked at any time
- Only allow read access to quote data
- Recipient-specific tokens ensure view attribution

### PDF Security
- PDFs are stored with tenant-scoped keys
- Storage access requires valid GCS credentials
- Public PDF access requires valid public token

### Rate Limiting
- Consider adding rate limiting to PDF generation endpoints
- Public endpoints should have stricter limits

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GCS_BUCKET` | Google Cloud Storage bucket name | For PDF storage |
| `GCS_PROJECT_ID` | GCP project ID | For PDF storage |
| `FRONTEND_URL` | Frontend URL for share links | Yes |

### Feature Flags

PDF and sharing features work even without cloud storage configured:
- PDFs are generated on-demand
- Share links still work (data served from database)
- Storage simply isn't used for persistence

## Testing

### Manual Testing Checklist

#### Basic Quote Flow
- [ ] Create a quote with line items
- [ ] Download PDF for draft quote
- [ ] Send quote to test email
- [ ] Verify email received with PDF attachment
- [ ] Click public link in email
- [ ] Verify public page displays correctly
- [ ] Download PDF from public page
- [ ] Print from public page

#### Share Link Management
- [ ] Generate share link from QuoteDetail
- [ ] Copy and open share link in incognito
- [ ] Revoke share link
- [ ] Verify revoked link returns 404

#### Quote Expiry
- [ ] Wait for quote to expire (or set past date)
- [ ] Run expiry task
- [ ] Verify quote status changed to expired

#### Recipient View Tracking
- [ ] Send quote with TO, CC, and BCC recipients
- [ ] Verify TO recipient receives email with public link
- [ ] Verify CC recipient receives email without public link (PDF only)
- [ ] Verify BCC recipient receives email without public link (PDF only)
- [ ] Have CC recipient try to access quote (should be able to if they have direct link)
- [ ] Have TO recipient view the quote via public link
- [ ] Verify quote status changes to "viewed" only after TO recipient views
- [ ] Verify QuoteRecipient records show correct view counts
- [ ] Test that CC/BCC views don't change quote status even if they access the quote somehow

## Troubleshooting

### PDF Generation Fails
1. Check PDFKit is installed: `npm list pdfkit`
2. Check for memory issues (PDFs are generated in memory)
3. Check quote has required data (line items, tenant info)

### Email Not Sending
1. Verify email connection is configured for tenant
2. Check email service logs
3. Verify recipient email addresses are valid

### Public Link Not Working
1. Check token hasn't expired
2. Verify token exists in database
3. Check frontend routes are configured
4. Verify CORS allows public endpoints

### Storage Issues
1. Verify GCS credentials are configured
2. Check bucket permissions
3. Verify `isStorageConfigured()` returns true
