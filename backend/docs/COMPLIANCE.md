# Email Compliance System

## Overview

The compliance module implements email marketing compliance features required by:
- **GDPR** (EU) - General Data Protection Regulation
- **POPIA** (South Africa) - Protection of Personal Information Act
- **CAN-SPAM** (US) - Controlling the Assault of Non-Solicited Pornography And Marketing Act
- **CASL** (Canada) - Canadian Anti-Spam Legislation

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                     COMPLIANCE SYSTEM                                │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌──────────────┐    ┌───────────────┐    ┌──────────────────┐      │
│  │   Contact    │───▶│   Consent     │───▶│   Suppression    │      │
│  │   Consent    │    │   Service     │    │   Service        │      │
│  │   Fields     │    └───────────────┘    └──────────────────┘      │
│  └──────────────┘             │                     │               │
│                               ▼                     ▼               │
│                     ┌───────────────┐    ┌──────────────────┐      │
│                     │   Consent     │    │   Suppression    │      │
│                     │   Log         │    │   List           │      │
│                     └───────────────┘    └──────────────────┘      │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────┐       │
│  │                    EMAIL SENDING                           │       │
│  ├──────────────────────────────────────────────────────────┤       │
│  │  1. Check consent (canSendEmail)                          │       │
│  │  2. Check suppression list                                │       │
│  │  3. Add compliance footer (unsubscribe, address)          │       │
│  │  4. Add List-Unsubscribe headers                          │       │
│  └──────────────────────────────────────────────────────────┘       │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────┐       │
│  │                    UNSUBSCRIBE FLOW                        │       │
│  ├──────────────────────────────────────────────────────────┤       │
│  │  1. User clicks unsubscribe link                          │       │
│  │  2. Token verified (JWT, 30 day expiry)                   │       │
│  │  3. Contact consent revoked                               │       │
│  │  4. Added to suppression list                             │       │
│  │  5. Active enrollments cancelled                          │       │
│  └──────────────────────────────────────────────────────────┘       │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

## Database Schema

### Contact Compliance Fields

```prisma
model Contact {
  // Consent fields
  emailConsent        Boolean   @default(false)    // Has user granted email consent?
  emailConsentDate    DateTime?                     // When was consent granted?
  emailConsentSource  String?                       // "form", "import", "manual", "api"
  emailConsentIp      String?                       // IP address at time of consent
  unsubscribedAt      DateTime?                     // When did they unsubscribe?
  unsubscribeReason   String?                       // Reason for unsubscribing
  doNotEmail          Boolean   @default(false)    // Hard opt-out flag
  doNotCall           Boolean   @default(false)    // Phone call opt-out
  bounceCount         Int       @default(0)        // Number of bounces
  lastBouncedAt       DateTime?                     // Last bounce timestamp
}
```

### Tenant Compliance Settings

```prisma
model Tenant {
  // Compliance settings
  physicalAddress     String?   // Required for CAN-SPAM (mailing address)
  companyName         String?   // Company name for footer
  privacyPolicyUrl    String?   // Link to privacy policy
  trackingDisclosure  String?   // Disclosure text for GDPR
  dataRetentionDays   Int       @default(365)       // Data retention period
  requireDoubleOptIn  Boolean   @default(false)     // Require confirmation email
}
```

### Suppression List

```prisma
enum SuppressionReason {
  unsubscribed
  hard_bounce
  soft_bounce_limit
  complaint
  manual
  invalid_email
}

model SuppressionEntry {
  id            String
  tenantId      String
  email         String            // Lowercase normalized
  reason        SuppressionReason
  source        String?           // "unsubscribe", "bounce", "complaint", etc.
  contactId     String?
  expiresAt     DateTime?         // For temporary suppressions
  createdAt     DateTime
}
```

### Consent Audit Log

```prisma
model ConsentLog {
  id            String
  tenantId      String
  contactId     String
  action        String    // "granted", "revoked", "updated"
  consentType   String    // "email", "sms", "phone", "all"
  previousValue Boolean?
  newValue      Boolean
  source        String    // "api", "form", "import", "admin", "unsubscribe"
  ipAddress     String?
  userAgent     String?
  notes         String?
  createdAt     DateTime
  createdById   String?
}
```

## API Endpoints

### Public Endpoints (No Auth Required)

| Method | Path | Description |
|--------|------|-------------|
| GET | /compliance/unsubscribe?token=... | Get unsubscribe page data |
| POST | /compliance/unsubscribe | One-click unsubscribe (RFC 8058) |
| POST | /compliance/unsubscribe/with-reason | Unsubscribe with feedback |
| POST | /compliance/unsubscribe/list | List-Unsubscribe header handler |

### Protected Endpoints (Auth Required)

| Method | Path | Description |
|--------|------|-------------|
| GET | /compliance/suppression | List suppression entries |
| GET | /compliance/suppression/stats | Get suppression statistics |
| GET | /compliance/suppression/check/:email | Check if email is suppressed |
| POST | /compliance/suppression | Add email to suppression list |
| POST | /compliance/suppression/bulk | Bulk import to suppression list |
| DELETE | /compliance/suppression/:email | Remove from suppression list |
| GET | /compliance/consent/stats | Get consent statistics |
| GET | /compliance/contacts/:id/can-send | Check if can send to contact |
| GET | /compliance/contacts/:id/consent-history | Get consent audit log |
| POST | /compliance/contacts/:id/consent | Grant email consent |
| DELETE | /compliance/contacts/:id/consent | Revoke email consent |
| POST | /compliance/consent/bulk-grant | Bulk grant consent |

## Usage Examples

### Check Before Sending

```typescript
import { consentService } from './modules/compliance';

// Check if contact can receive emails
const result = await consentService.canSendEmail(tenantId, contactId);

if (!result.canSend) {
  console.log(`Cannot send: ${result.reason}`);
  return;
}

// Safe to send email
await sendEmail(contact.email, subject, body);
```

### Sequence Enrollment (Automatic Consent Check)

The sequence enrollment already checks consent:

```typescript
// enrollContacts now checks:
// - Email exists
// - emailConsent is true
// - doNotEmail is false
// - Not in suppression list
// - Not unsubscribed

const result = await sequencesService.enrollContacts(tenantId, sequenceId, {
  contactIds: ['contact-1', 'contact-2'],
});

// Result now includes:
// - enrolled: Successfully enrolled contacts
// - skipped: Contacts that failed consent check with reasons
// - summary: { total, enrolled, skipped }
```

### Generate Compliant Email

```typescript
import { prepareCompliantEmail } from './modules/compliance';

const { html, headers } = await prepareCompliantEmail(emailBody, {
  tenantId,
  contactId,
  contactEmail: contact.email,
  sequenceId,
});

// html now includes:
// - Unsubscribe link
// - Physical address (if configured)
// - Privacy policy link
// - Tracking disclosure

// headers includes:
// - List-Unsubscribe
// - List-Unsubscribe-Post
```

### Grant Consent

```typescript
import { consentService } from './modules/compliance';

await consentService.grantEmailConsent({
  tenantId,
  contactId,
  source: 'form',  // or "import", "manual", "api"
  ipAddress: request.ip,
  userId: currentUser.id,
});
```

### Handle Bounce

```typescript
import { suppressionService } from './modules/compliance';

// Hard bounce - immediately suppresses
await suppressionService.handleBounce(tenantId, email, true, contactId);

// Soft bounce - suppresses after 3 occurrences
await suppressionService.handleBounce(tenantId, email, false, contactId);
```

## Unsubscribe Flow

### 1. Generate Unsubscribe Link

```typescript
import { generateUnsubscribeUrl } from './modules/compliance';

const unsubscribeUrl = generateUnsubscribeUrl({
  tenantId,
  contactId,
  email: contact.email,
  sequenceId,  // optional
});
// Returns: https://app.example.com/unsubscribe?token=eyJ...
```

### 2. Email Headers

For email clients (Gmail, Outlook) to show unsubscribe button:

```typescript
import { generateUnsubscribeHeaders } from './modules/compliance';

const headers = generateUnsubscribeHeaders({
  tenantId,
  contactId,
  contactEmail: contact.email,
});

// Returns:
// {
//   "List-Unsubscribe": "<https://app.example.com/unsubscribe?token=...>",
//   "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
// }
```

### 3. Frontend Unsubscribe Page

The `/unsubscribe` page:
1. Validates the token
2. Shows contact email and company name
3. Allows optional feedback
4. Processes unsubscribe on confirmation
5. Shows success/error state

## Compliance Settings

Configure tenant compliance settings via Settings page or API:

```typescript
await prisma.tenant.update({
  where: { id: tenantId },
  data: {
    companyName: 'Acme Corp',
    physicalAddress: '123 Main St, City, State 12345',
    privacyPolicyUrl: 'https://example.com/privacy',
    trackingDisclosure: 'This email may contain tracking to measure engagement.',
    dataRetentionDays: 365,
    requireDoubleOptIn: false,
  },
});
```

## Compliance Checklist

| Requirement | GDPR | POPIA | CAN-SPAM | CASL | Status |
|-------------|------|-------|----------|------|--------|
| Unsubscribe link in emails | ✓ | ✓ | ✓ | ✓ | ✅ Implemented |
| Physical address in emails | - | - | ✓ | ✓ | ✅ Implemented |
| Consent before sending | ✓ | ✓ | - | ✓ | ✅ Implemented |
| Consent tracking/audit | ✓ | ✓ | - | - | ✅ Implemented |
| Opt-out mechanism | ✓ | ✓ | ✓ | ✓ | ✅ Implemented |
| Tracking disclosure | ✓ | ✓ | - | - | ✅ Implemented |
| Suppression list | ✓ | ✓ | ✓ | ✓ | ✅ Implemented |
| Bounce handling | - | - | ✓ | ✓ | ✅ Implemented |
| Sender identification | - | - | ✓ | ✓ | ✅ Implemented |

## File Structure

```
src/modules/compliance/
├── index.ts                    # Module exports
├── suppression.service.ts      # Suppression list management
├── consent.service.ts          # Consent management
├── email-footer.service.ts     # Compliance footer generation
├── unsubscribe.routes.ts       # Public unsubscribe endpoints
└── compliance.routes.ts        # Protected management endpoints

frontend/src/pages/
└── Unsubscribe.tsx             # Public unsubscribe page
```

## Migration Notes

### Existing Contacts

For existing contacts without consent fields, you have options:

1. **Require re-consent**: Mark all as `emailConsent: false`
2. **Grandfather existing**: Mark as `emailConsent: true` with source "legacy"
3. **Import consent**: If you have consent data, use bulk import

### Existing Sequences

- Sequence enrollments now check consent before adding contacts
- Contacts without consent will be skipped (returned in `skipped` array)
- Existing enrollments are cancelled when contact unsubscribes

## Public Booking Page Compliance

### Background Theme Customization

Public booking pages support configurable background themes (light, dark, grey, slate, warm, blue). This feature is GDPR and POPIA compliant:

| Requirement | Status | Implementation |
|-------------|--------|----------------|
| Data Minimization | ✅ | Stores single enum value (theme preference only) |
| Lawful Basis | ✅ | Legitimate interest for UX customization |
| User Control | ✅ | Users can modify via Settings > Branding at any time |
| No PII Collection | ✅ | Theme preference is non-personal data |
| Input Validation | ✅ | Zod enum schema (`backgroundThemeSchema`) |
| Database Constraints | ✅ | CHECK constraint ensures valid values only |
| Data Isolation | ✅ | Public pages isolated from app auth/theme system |

### Public Booking Page Architecture

Public booking pages (`/book/:tenantSlug/*`, `/booking/cancel/:token`, `/booking/reschedule/:token`) are:

1. **Authentication-Free**: No login required, no auth headers sent
2. **Theme-Isolated**: Uses `getBookingPageStyles()` utility, not app theme system
3. **Token-Based Access**: Cancel/reschedule use secure tokens (not user sessions)
4. **No Cookies Required**: Booking flow doesn't require any cookies

### Data Storage

```prisma
model UserAvailability {
  backgroundTheme  String  @default("light")  // Enum: light, dark, grey, slate, warm, blue
}
```

The background theme is stored as part of the user's scheduler settings and is exposed only to public booking pages for the purpose of displaying the configured theme to guests.

## Changelog

| Date | Change |
|------|--------|
| 2025-01-02 | Initial compliance system implementation |
| 2025-01-02 | Added consent fields to Contact model |
| 2025-01-02 | Added compliance settings to Tenant model |
| 2025-01-02 | Created SuppressionEntry and ConsentLog models |
| 2025-01-02 | Implemented suppression and consent services |
| 2025-01-02 | Created unsubscribe routes (RFC 8058 compliant) |
| 2025-01-02 | Updated sequence enrollment with consent check |
| 2025-01-02 | Created frontend unsubscribe page |
| 2026-01-11 | Added public booking page background theme system (GDPR/POPIA compliant) |
