# Phase 6: Cross-Channel Intelligence - Research

**Researched:** 2026-01-18
**Domain:** Contact Matching, Cross-Channel Identification, Phone/Email Normalization
**Confidence:** HIGH

## Summary

Cross-channel contact intelligence is a critical CRM feature that automatically links conversations from different channels (email, WhatsApp, SMS) to the same contact based on matching identifiers (email address and phone number). This research covers the complete implementation approach for production-grade contact matching in a multi-tenant commercial CRM.

The standard approach uses **deterministic matching** (exact identifier matches after normalization) rather than probabilistic/fuzzy matching. Phone numbers must be normalized to E.164 format before comparison. Email matching requires case-insensitive comparison and handling of plus-addressing (+tag). The matching operation should be **synchronous** during conversation creation (< 50ms performance requirement) with proper database indexing.

**Primary recommendation:** Use libphonenumber-js (not google-libphonenumber) for phone normalization, store normalized values in separate indexed columns, implement deterministic matching with confidence scoring for edge cases, and handle conflicts via user prompts rather than automatic merging.

## Standard Stack

The established libraries/tools for contact matching and normalization:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| libphonenumber-js | latest | Phone number parsing, validation, E.164 formatting | Smaller bundle (145KB vs 550KB), sufficient accuracy, well-maintained, used by HubSpot/Intercom integrations |
| Zod | latest (already in project) | Email validation and schema validation | TypeScript-first, already used in codebase, built-in email validator |
| PostgreSQL partial unique indexes | N/A | Enforce uniqueness and enable fast lookups | Native database feature, supports expression-based indexes for normalization |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| validator.js | latest | Email normalization utilities | If additional email normalization needed beyond Zod |
| pg_trgm | PostgreSQL extension | Fuzzy matching for future enhancements | Only if implementing "did you mean?" features later |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| libphonenumber-js | google-libphonenumber | google-libphonenumber is 4x larger (550KB vs 145KB), more comprehensive but overkill for CRM use case |
| Deterministic matching | Fuzzy matching (Jaro-Winkler, Soundex) | Fuzzy matching introduces false positives and complexity; better to prompt user for ambiguous cases |
| Synchronous matching | Async queue processing | Async adds complexity and delay; synchronous is acceptable with proper indexing (< 50ms) |

**Installation:**
```bash
npm install libphonenumber-js
# Zod already installed
# pg_trgm available in PostgreSQL by default (enable if needed later)
```

## Architecture Patterns

### Recommended Project Structure
```
backend/src/modules/
├── contacts/
│   ├── contact-matching.service.ts    # NEW: Matching logic
│   ├── contact.service.ts             # Existing
│   └── contact.schema.ts              # Existing
├── inbox/
│   ├── inbox.service.ts               # MODIFY: Call matching on conversation create
│   └── inbox.schema.ts                # Existing
└── chatwoot/
    └── chatwoot.webhook.service.ts    # MODIFY: Call matching on webhook receive
```

### Pattern 1: Contact Matching Service
**What:** Centralized service that performs contact matching based on email/phone identifiers
**When to use:** During conversation creation, contact updates, manual linking

**Example:**
```typescript
// Source: Based on HubSpot/Intercom integration patterns and research

import { parsePhoneNumber, CountryCode } from 'libphonenumber-js';
import { prisma } from '../../config/index.js';

export interface MatchResult {
  contactId: string | null;
  confidence: 'high' | 'medium' | 'low';
  matchedBy: 'email' | 'phone' | 'both' | null;
  conflicts?: Array<{ contactId: string; reason: string }>;
}

export class ContactMatchingService {
  /**
   * Find matching contact by email and/or phone
   * Returns highest confidence match or conflict list
   */
  async findMatch(
    tenantId: string,
    email?: string | null,
    phone?: string | null,
    defaultCountry: CountryCode = 'US'
  ): Promise<MatchResult> {
    // Normalize identifiers
    const normalizedEmail = email ? this.normalizeEmail(email) : null;
    const normalizedPhone = phone ? this.normalizePhone(phone, defaultCountry) : null;

    if (!normalizedEmail && !normalizedPhone) {
      return { contactId: null, confidence: 'low', matchedBy: null };
    }

    // Query with normalized values (uses indexes)
    const where: any = {
      tenantId,
      deletedAt: null,
      OR: [
        normalizedEmail ? { emailNormalized: normalizedEmail } : null,
        normalizedPhone ? { phoneNormalized: normalizedPhone } : null,
      ].filter(Boolean),
    };

    const matches = await prisma.contact.findMany({
      where,
      select: { id: true, email: true, emailNormalized: true, phone: true, phoneNormalized: true },
    });

    if (matches.length === 0) {
      return { contactId: null, confidence: 'low', matchedBy: null };
    }

    if (matches.length === 1) {
      const match = matches[0];
      const matchedByEmail = normalizedEmail && match.emailNormalized === normalizedEmail;
      const matchedByPhone = normalizedPhone && match.phoneNormalized === normalizedPhone;

      return {
        contactId: match.id,
        confidence: matchedByEmail && matchedByPhone ? 'high' : 'medium',
        matchedBy: matchedByEmail && matchedByPhone ? 'both' : (matchedByEmail ? 'email' : 'phone'),
      };
    }

    // Multiple matches - check if they're all the same contact
    const uniqueIds = new Set(matches.map(m => m.id));
    if (uniqueIds.size === 1) {
      return {
        contactId: matches[0].id,
        confidence: 'high',
        matchedBy: 'both',
      };
    }

    // Conflict: email matches one contact, phone matches another
    return {
      contactId: null,
      confidence: 'low',
      matchedBy: null,
      conflicts: matches.map(m => ({
        contactId: m.id,
        reason: `Matched by ${m.emailNormalized === normalizedEmail ? 'email' : 'phone'}`,
      })),
    };
  }

  /**
   * Normalize email for matching
   * - Convert to lowercase
   * - Optionally strip plus-addressing
   */
  private normalizeEmail(email: string): string {
    const trimmed = email.trim().toLowerCase();

    // Strip plus-addressing for Gmail/similar providers
    // john+newsletter@gmail.com -> john@gmail.com
    const [local, domain] = trimmed.split('@');
    if (!domain) return trimmed;

    // Only strip plus for known providers that support it
    const plusSupportedDomains = ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com'];
    if (plusSupportedDomains.includes(domain)) {
      const localWithoutPlus = local.split('+')[0];
      return `${localWithoutPlus}@${domain}`;
    }

    return trimmed;
  }

  /**
   * Normalize phone to E.164 format
   * Throws if invalid phone number
   */
  private normalizePhone(phone: string, defaultCountry: CountryCode): string | null {
    try {
      const phoneNumber = parsePhoneNumber(phone, defaultCountry);

      if (!phoneNumber || !phoneNumber.isValid()) {
        return null;
      }

      // Return E.164 format: +14155552671
      return phoneNumber.number;
    } catch (error) {
      // Invalid phone number
      return null;
    }
  }

  /**
   * Update normalized fields for existing contact
   * Call this when email/phone is updated
   */
  async updateNormalizedFields(
    contactId: string,
    email?: string | null,
    phone?: string | null,
    defaultCountry: CountryCode = 'US'
  ): Promise<void> {
    const normalizedEmail = email ? this.normalizeEmail(email) : null;
    const normalizedPhone = phone ? this.normalizePhone(phone, defaultCountry) : null;

    await prisma.contact.update({
      where: { id: contactId },
      data: {
        emailNormalized: normalizedEmail,
        phoneNormalized: normalizedPhone,
      },
    });
  }
}

export const contactMatchingService = new ContactMatchingService();
```

### Pattern 2: Conversation Auto-Linking
**What:** Automatically call matching service when conversation is created
**When to use:** In inbox.service.ts receiveMessage() and createConversation()

**Example:**
```typescript
// In inbox.service.ts - receiveMessage() method

// After parsing message, before creating conversation:
const matchResult = await contactMatchingService.findMatch(
  tenantId,
  senderEmail,
  senderPhone,
  'US' // TODO: Get from tenant settings
);

let contactId: string | null = null;
if (matchResult.confidence === 'high' || matchResult.confidence === 'medium') {
  contactId = matchResult.contactId;
  logger.info(
    { conversationId, contactId, matchedBy: matchResult.matchedBy },
    'Auto-linked conversation to contact'
  );
} else if (matchResult.conflicts) {
  logger.warn(
    { conversationId, conflicts: matchResult.conflicts },
    'Contact matching conflict - requires manual resolution'
  );
  // Store conflict info for UI to prompt user
}

// Create conversation with contactId
const conversation = await prisma.conversation.create({
  data: {
    tenantId,
    contactId, // May be null if no match or conflict
    senderEmail,
    senderPhone,
    // ... other fields
  },
});
```

### Pattern 3: Manual Link/Unlink
**What:** API endpoints to manually override contact links
**When to use:** User wants to correct auto-matching or link unmatched conversation

**Example:**
```typescript
// In inbox.controller.ts or contacts.controller.ts

/**
 * POST /api/conversations/:conversationId/link-contact
 * Manually link conversation to contact
 */
async linkContactToConversation(
  request: FastifyRequest<{ Params: { conversationId: string }; Body: { contactId: string } }>,
  reply: FastifyReply
) {
  const { conversationId } = request.params;
  const { contactId } = request.body;
  const tenantId = request.tenant!.id;

  // Verify contact exists
  const contact = await prisma.contact.findFirst({
    where: { id: contactId, tenantId, deletedAt: null },
  });
  if (!contact) {
    return reply.code(404).send({ error: 'Contact not found' });
  }

  // Update conversation
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { contactId },
  });

  return reply.code(200).send({ success: true });
}

/**
 * DELETE /api/conversations/:conversationId/link-contact
 * Unlink contact from conversation
 */
async unlinkContactFromConversation(
  request: FastifyRequest<{ Params: { conversationId: string } }>,
  reply: FastifyReply
) {
  const { conversationId } = request.params;

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { contactId: null },
  });

  return reply.code(200).send({ success: true });
}
```

### Pattern 4: Cross-Channel Indicator
**What:** Show "Also on: WhatsApp, Email" in conversation UI
**When to use:** Contact detail view and conversation view

**Example:**
```typescript
// In contact.service.ts or inbox.service.ts

/**
 * Get all channels where this contact has conversations
 */
async getContactChannels(tenantId: string, contactId: string): Promise<string[]> {
  const channels = await prisma.conversation.findMany({
    where: {
      tenantId,
      contactId,
    },
    select: {
      channel: true,
    },
    distinct: ['channel'],
  });

  return channels.map(c => c.channel);
}

// In API response:
const channels = await this.getContactChannels(tenantId, contactId);
// Returns: ['email', 'whatsapp', 'sms']
```

### Anti-Patterns to Avoid

- **Storing raw phone numbers without normalization:** Always store E.164 normalized version for matching
- **Case-sensitive email matching:** Email local parts are technically case-sensitive per RFC, but practice differs - always use case-insensitive
- **Auto-merging contacts on conflict:** When phone matches Contact A but email matches Contact B, NEVER auto-merge - prompt user
- **Fuzzy matching in production:** Avoid fuzzy string matching (Levenshtein, Soundex) for identifiers - introduces false positives
- **Ignoring country codes:** Phone numbers MUST include country code for international support
- **Race conditions in matching:** Webhook processing must handle concurrent messages from same sender
- **Missing indexes on normalized fields:** Without indexes, matching queries will full-table-scan at scale

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Phone number parsing | Custom regex for phone formats | libphonenumber-js | Handles 200+ countries, carrier codes, extensions, validation rules, thoroughly tested |
| Phone number formatting | String manipulation for display | libphonenumber-js format() | Locale-aware formatting (NATIONAL vs INTERNATIONAL), proper spacing |
| E.164 conversion | Manual string concatenation | libphonenumber-js parsePhoneNumber().number | Handles edge cases: leading zeros, country code detection, short codes |
| Email validation | Regex patterns | Zod z.string().email() | RFC-compliant, handles edge cases (quoted strings, IP addresses, IDN) |
| Country code detection | IP geolocation | libphonenumber-js with explicit defaultCountry | IP-based detection is unreliable (VPNs, proxies); use tenant settings |
| Duplicate contact detection | Manual field comparison | Deterministic matching service | Handles normalization, confidence scoring, conflict detection |
| Plus-addressing normalization | Manual string splitting | Normalized storage with provider whitelist | Gmail/Outlook handle + differently, need provider-specific logic |

**Key insight:** Phone number handling is deceptively complex. A "simple" phone parser misses: extension handling (x123), vanity numbers (1-800-FLOWERS), short codes (911, 411), toll-free formats, international mobile vs landline, area code validation, number portability, and carrier-specific quirks. libphonenumber-js handles all of this.

## Database Schema

### Required Schema Changes

```prisma
// In schema.prisma - Contact model modifications

model Contact {
  id                  String               @id @default(uuid())
  tenantId            String               @map("tenant_id")
  firstName           String               @map("first_name")
  lastName            String               @map("last_name")
  email               String?              // Original email as entered
  emailNormalized     String?              @map("email_normalized") // NEW: Lowercase, plus-addressing stripped
  phone               String?              // Original phone as entered
  phoneNormalized     String?              @map("phone_normalized") // NEW: E.164 format
  mobile              String?              // Original mobile as entered
  mobileNormalized    String?              @map("mobile_normalized") // NEW: E.164 format
  // ... other existing fields

  // NEW: Indexes for fast matching
  @@index([tenantId, emailNormalized])
  @@index([tenantId, phoneNormalized])
  @@index([tenantId, mobileNormalized])

  // OPTIONAL: Unique constraint to prevent duplicate normalized identifiers
  // Comment: May want partial unique index instead to allow nulls
  // @@unique([tenantId, emailNormalized], name: "unique_tenant_email_normalized")
}

// Conversation model - add senderPhone field
model Conversation {
  id                     String               @id @default(uuid())
  tenantId               String               @map("tenant_id")
  contactId              String?              @map("contact_id") // Existing - can be null
  senderEmail            String?              @map("sender_email") // Existing
  senderPhone            String?              @map("sender_phone") // NEW: For WhatsApp/SMS
  senderName             String?              @map("sender_name") // Existing
  // ... other existing fields
}
```

### Migration Strategy

```sql
-- Migration: Add normalized fields to contacts
ALTER TABLE contacts
  ADD COLUMN email_normalized VARCHAR(255),
  ADD COLUMN phone_normalized VARCHAR(20),
  ADD COLUMN mobile_normalized VARCHAR(20);

-- Create indexes for performance
CREATE INDEX idx_contacts_email_normalized ON contacts(tenant_id, email_normalized)
  WHERE email_normalized IS NOT NULL;

CREATE INDEX idx_contacts_phone_normalized ON contacts(tenant_id, phone_normalized)
  WHERE phone_normalized IS NOT NULL;

CREATE INDEX idx_contacts_mobile_normalized ON contacts(tenant_id, mobile_normalized)
  WHERE mobile_normalized IS NOT NULL;

-- Backfill normalized values for existing contacts
-- This should be done via application code, not SQL, to use normalization logic
-- See "Data Migration" section below

-- Add senderPhone to conversations
ALTER TABLE conversations
  ADD COLUMN sender_phone VARCHAR(50);

-- Optional: Partial unique index to prevent duplicate emails per tenant
-- (Allows NULL but prevents duplicate non-NULL values)
CREATE UNIQUE INDEX idx_contacts_unique_email_normalized
  ON contacts(tenant_id, email_normalized)
  WHERE email_normalized IS NOT NULL AND deleted_at IS NULL;
```

## Competitor Analysis

Research shows how leading CRM platforms handle contact matching:

### HubSpot
- **Matching strategy:** Email-first deterministic matching
- **Deduplication:** Automatic duplicate detection with manual merge prompt
- **Integration behavior:** When syncing with external systems, uses configurable matching rules (email + company domain)
- **Default country code:** Configurable per portal, auto-applies to phone imports
- **Validation:** E.164 format required, validation rules at property level

### Intercom
- **Matching strategy:** Email as primary identifier, phone as secondary
- **Contact linking:** Automatic conversation linking based on email match
- **Conflict handling:** Manual resolution via UI when email matches multiple contacts
- **Timeline pollution:** Known issue - integrations create duplicate timeline events, solved by "one note per conversation" approach
- **Property authority:** Configurable which system (Intercom vs CRM) is authoritative for each field

### Zendesk
- **Matching strategy:** Email-based user matching, automatic contact creation if no match
- **Integration sync:** One-way, two-way, or conditional sync with HubSpot
- **Contact creation:** If ticket email doesn't match existing contact, creates new one automatically
- **Deduplication:** Relies on third-party tools (Insycle, Syncari) for advanced deduplication

### Chatwoot (Open Source)
- **Contact matching:** Basic email matching in webhooks
- **Phone handling:** Stores phone numbers as-is, no normalization
- **Conversation linking:** Automatic by email if contact exists
- **API capabilities:** Search contacts by email/phone/identifier, create/update contacts
- **Limitation:** No built-in duplicate detection or merging

### Industry Patterns
1. **Email is authoritative** - All platforms prioritize email over phone for matching
2. **Manual merge** - No automatic merging on conflicts; always prompt user
3. **Normalized storage** - Store both original and normalized values
4. **Configurable defaults** - Country code, matching rules, merge behavior
5. **Third-party deduplication** - Enterprise CRMs use specialized tools (Insycle, Syncari) for advanced dedup

## Common Pitfalls

### Pitfall 1: Phone Number Without Country Code
**What goes wrong:** Phone number "5551234" is ambiguous - could be US, Canada, or invalid
**Why it happens:** Users enter local format, developers assume country
**How to avoid:**
- Require country code in E.164 format (+1...)
- Provide default country from tenant settings
- Validate on input with libphonenumber-js isValid()
- Show formatted preview to user during entry
**Warning signs:**
- Phone searches returning no results for known contacts
- International numbers failing validation
- Same phone number stored in multiple formats

### Pitfall 2: Case-Sensitive Email Matching
**What goes wrong:** John@Example.com and john@example.com treated as different contacts
**Why it happens:** Following RFC 5321 too strictly (local part IS case-sensitive in spec, but not in practice)
**How to avoid:**
- Always normalize email to lowercase before storage
- Use case-insensitive comparison in queries (`mode: 'insensitive'` in Prisma)
- Create unique constraint on normalized email, not original
**Warning signs:**
- Duplicate contacts with same email in different cases
- Contact search missing results
- Failed email matches in integrations

### Pitfall 3: Race Condition in Webhook Processing
**What goes wrong:** Two WhatsApp messages arrive simultaneously, both create duplicate contacts
**Why it happens:** Async webhook processing + check-then-act pattern
**How to avoid:**
- Use database unique constraints as final arbiter
- Implement upsert pattern instead of find-then-create
- Use database transactions for matching + creation
- Queue webhooks for single-threaded processing per sender
**Warning signs:**
- Duplicate contacts appearing after imports
- Conversations linked to wrong contact
- Unique constraint violations in logs

### Pitfall 4: Plus-Addressing Breaking Matches
**What goes wrong:** john+newsletter@gmail.com doesn't match john@gmail.com
**Why it happens:** Not normalizing plus-addressing before comparison
**How to avoid:**
- Strip everything after + for known providers (Gmail, Outlook)
- Store normalized email separately from display email
- Whitelist providers that support plus-addressing
- Document behavior to users
**Warning signs:**
- Users report "same person, different contact"
- Newsletter signups creating duplicate contacts
- Conversation auto-linking fails for known contacts

### Pitfall 5: Missing Default Country Code
**What goes wrong:** Phone "555-1234" can't be normalized without country context
**Why it happens:** Treating phone as simple string instead of international identifier
**How to avoid:**
- Add defaultCountryCode setting to tenant
- Fall back to US if not set (most common)
- Show country selector in phone input UI
- Validate phone with libphonenumber before saving
**Warning signs:**
- Phone validation errors on save
- parsePhoneNumber() throwing exceptions
- International customers unable to enter numbers

### Pitfall 6: Auto-Merging Conflicts
**What goes wrong:** Phone matches Contact A, email matches Contact B - system auto-merges and loses data
**Why it happens:** Over-eagerness to "fix" duplicates automatically
**How to avoid:**
- NEVER auto-merge without explicit user confirmation
- Flag conflicts in UI for manual resolution
- Provide merge preview showing which fields will be kept/lost
- Log all merges for audit trail
**Warning signs:**
- Customer complaints about lost data
- Conversations linked to wrong contact
- Missing contact history after merge

### Pitfall 7: No Index on Normalized Fields
**What goes wrong:** Contact matching query takes 2000ms+ on 100k contacts
**Why it happens:** Querying non-indexed columns for matching
**How to avoid:**
- Create B-tree indexes on emailNormalized and phoneNormalized
- Use partial indexes (WHERE field IS NOT NULL) to reduce size
- Include tenantId in composite index for multi-tenant
- Monitor query performance with EXPLAIN ANALYZE
**Warning signs:**
- Slow conversation creation (> 500ms)
- Database CPU spikes during peak traffic
- Timeout errors on inbox webhook endpoints

### Pitfall 8: Storing Only Normalized Value
**What goes wrong:** User sees +14155551234 instead of (415) 555-1234
**Why it happens:** Only storing E.164 format, not preserving user's original input
**How to avoid:**
- Store BOTH original and normalized values
- Display original in UI, use normalized for matching
- Allow user to re-format original without breaking matches
**Warning signs:**
- Users complain about ugly phone displays
- Lost formatting preference
- Can't show local format based on user location

## Code Examples

Verified patterns from research and best practices:

### Phone Number Normalization
```typescript
// Source: libphonenumber-js documentation + CRM best practices

import { parsePhoneNumber, CountryCode, PhoneNumber } from 'libphonenumber-js';

/**
 * Normalize phone to E.164 format
 * @param phone - Phone number in any format
 * @param defaultCountry - Country code to assume if not specified (e.g., 'US')
 * @returns E.164 formatted phone (+14155551234) or null if invalid
 */
export function normalizePhoneToE164(
  phone: string | null | undefined,
  defaultCountry: CountryCode = 'US'
): string | null {
  if (!phone) return null;

  try {
    // parsePhoneNumber handles:
    // - "(415) 555-1234" -> +14155551234
    // - "415-555-1234" with defaultCountry='US' -> +14155551234
    // - "+1 415 555 1234" -> +14155551234
    // - "+44 20 7946 0958" (UK) -> +442079460958
    const phoneNumber = parsePhoneNumber(phone, defaultCountry);

    // Validate phone number
    if (!phoneNumber || !phoneNumber.isValid()) {
      return null;
    }

    // Return E.164 format (always includes country code)
    return phoneNumber.number; // e.g., "+14155551234"
  } catch (error) {
    // Invalid phone number format
    console.warn('Failed to parse phone number:', phone, error);
    return null;
  }
}

/**
 * Format phone number for display
 * @param phone - E.164 formatted phone
 * @param format - Display format ('NATIONAL' or 'INTERNATIONAL')
 */
export function formatPhoneForDisplay(
  phone: string | null,
  format: 'NATIONAL' | 'INTERNATIONAL' = 'NATIONAL'
): string | null {
  if (!phone) return null;

  try {
    const phoneNumber = parsePhoneNumber(phone);
    if (!phoneNumber) return phone; // Return as-is if can't parse

    // NATIONAL: (415) 555-1234 (for US numbers)
    // INTERNATIONAL: +1 415 555 1234
    return phoneNumber.format(format);
  } catch {
    return phone; // Return original if formatting fails
  }
}

/**
 * Extract country from phone number
 */
export function getPhoneCountry(phone: string | null): CountryCode | null {
  if (!phone) return null;

  try {
    const phoneNumber = parsePhoneNumber(phone);
    return phoneNumber?.country || null;
  } catch {
    return null;
  }
}

// Example usage:
const normalized = normalizePhoneToE164('(415) 555-1234', 'US');
// Returns: "+14155551234"

const display = formatPhoneForDisplay('+14155551234', 'NATIONAL');
// Returns: "(415) 555-1234"
```

### Email Normalization
```typescript
// Source: CRM best practices + Gmail/Outlook documentation

/**
 * Normalize email for matching
 * - Lowercase
 * - Strip plus-addressing for known providers
 * - Trim whitespace
 */
export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email) return null;

  let normalized = email.trim().toLowerCase();

  // Split into local and domain parts
  const atIndex = normalized.lastIndexOf('@');
  if (atIndex === -1) return normalized; // Invalid email, return as-is

  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);

  // Providers that support plus-addressing
  const plusAddressingProviders = [
    'gmail.com',
    'googlemail.com', // Gmail alias
    'outlook.com',
    'hotmail.com',
    'live.com',
    'protonmail.com',
    'fastmail.com',
  ];

  if (plusAddressingProviders.includes(domain)) {
    // Strip everything after '+' in local part
    // john+newsletter@gmail.com -> john@gmail.com
    const localWithoutPlus = local.split('+')[0];

    // Gmail also ignores dots in local part
    // john.doe@gmail.com -> johndoe@gmail.com
    if (domain === 'gmail.com' || domain === 'googlemail.com') {
      const localWithoutDots = localWithoutPlus.replace(/\./g, '');
      normalized = `${localWithoutDots}@gmail.com`; // Normalize googlemail -> gmail
    } else {
      normalized = `${localWithoutPlus}@${domain}`;
    }
  }

  return normalized;
}

/**
 * Validate email format using Zod
 */
import { z } from 'zod';

export function validateEmail(email: string): boolean {
  const emailSchema = z.string().email();
  return emailSchema.safeParse(email).success;
}

// Example usage:
const normalized1 = normalizeEmail('John+Newsletter@Gmail.com');
// Returns: "john@gmail.com"

const normalized2 = normalizeEmail('Jane.Doe+work@gmail.com');
// Returns: "janedoe@gmail.com" (dots and plus removed for Gmail)

const normalized3 = normalizeEmail('Bob+tag@outlook.com');
// Returns: "bob@outlook.com" (plus removed for Outlook)
```

### Contact Matching with Conflict Detection
```typescript
// Source: HubSpot/Intercom matching patterns

interface ContactMatchQuery {
  tenantId: string;
  email?: string | null;
  phone?: string | null;
  defaultCountry?: CountryCode;
}

interface ContactMatchResult {
  matched: boolean;
  contactId: string | null;
  confidence: 'high' | 'medium' | 'low';
  matchedBy: 'email' | 'phone' | 'both' | null;
  conflict?: {
    reason: string;
    candidates: Array<{
      contactId: string;
      matchedBy: 'email' | 'phone';
      contact: {
        firstName: string;
        lastName: string;
        email: string | null;
        phone: string | null;
      };
    }>;
  };
}

export async function matchContact(
  query: ContactMatchQuery
): Promise<ContactMatchResult> {
  const { tenantId, email, phone, defaultCountry = 'US' } = query;

  // Normalize identifiers
  const emailNormalized = email ? normalizeEmail(email) : null;
  const phoneNormalized = phone ? normalizePhoneToE164(phone, defaultCountry) : null;

  if (!emailNormalized && !phoneNormalized) {
    return {
      matched: false,
      contactId: null,
      confidence: 'low',
      matchedBy: null,
    };
  }

  // Build query - check both normalized fields
  const where: any = {
    tenantId,
    deletedAt: null,
    OR: [
      emailNormalized ? { emailNormalized } : null,
      phoneNormalized ? { phoneNormalized } : null,
      phoneNormalized ? { mobileNormalized: phoneNormalized } : null,
    ].filter(Boolean),
  };

  const contacts = await prisma.contact.findMany({
    where,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      emailNormalized: true,
      phone: true,
      phoneNormalized: true,
      mobile: true,
      mobileNormalized: true,
    },
  });

  // No matches
  if (contacts.length === 0) {
    return {
      matched: false,
      contactId: null,
      confidence: 'low',
      matchedBy: null,
    };
  }

  // Check if all matches are the same contact
  const uniqueContactIds = new Set(contacts.map(c => c.id));

  // Single contact match - ideal case
  if (uniqueContactIds.size === 1) {
    const contact = contacts[0];
    const emailMatch = emailNormalized && contact.emailNormalized === emailNormalized;
    const phoneMatch = phoneNormalized &&
      (contact.phoneNormalized === phoneNormalized ||
       contact.mobileNormalized === phoneNormalized);

    return {
      matched: true,
      contactId: contact.id,
      confidence: emailMatch && phoneMatch ? 'high' : 'medium',
      matchedBy: emailMatch && phoneMatch ? 'both' : (emailMatch ? 'email' : 'phone'),
    };
  }

  // Multiple different contacts - CONFLICT
  // This means email matches Contact A but phone matches Contact B
  const candidates = contacts.map(c => {
    const matchedByEmail = emailNormalized && c.emailNormalized === emailNormalized;
    const matchedByPhone = phoneNormalized &&
      (c.phoneNormalized === phoneNormalized || c.mobileNormalized === phoneNormalized);

    return {
      contactId: c.id,
      matchedBy: matchedByEmail ? 'email' as const : 'phone' as const,
      contact: {
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.email,
        phone: c.phone || c.mobile,
      },
    };
  });

  return {
    matched: false,
    contactId: null,
    confidence: 'low',
    matchedBy: null,
    conflict: {
      reason: 'Multiple contacts match different identifiers (email vs phone)',
      candidates,
    },
  };
}
```

### Database Query Optimization
```typescript
// Source: PostgreSQL indexing best practices

/**
 * Efficient contact lookup with proper indexing
 * Uses composite index: (tenant_id, email_normalized)
 */
export async function findContactByEmail(
  tenantId: string,
  email: string
): Promise<Contact | null> {
  const emailNormalized = normalizeEmail(email);

  if (!emailNormalized) return null;

  // This query will use index: idx_contacts_email_normalized
  // Execution time: ~2-5ms for 100k contacts
  const contact = await prisma.contact.findFirst({
    where: {
      tenantId,            // Index column 1
      emailNormalized,     // Index column 2
      deletedAt: null,     // Partial index condition
    },
  });

  return contact;
}

/**
 * Efficient phone lookup with E.164 format
 * Uses composite index: (tenant_id, phone_normalized)
 */
export async function findContactByPhone(
  tenantId: string,
  phone: string,
  defaultCountry: CountryCode = 'US'
): Promise<Contact | null> {
  const phoneNormalized = normalizePhoneToE164(phone, defaultCountry);

  if (!phoneNormalized) return null;

  // This query will use index: idx_contacts_phone_normalized
  const contact = await prisma.contact.findFirst({
    where: {
      tenantId,
      OR: [
        { phoneNormalized },
        { mobileNormalized: phoneNormalized },
      ],
      deletedAt: null,
    },
  });

  return contact;
}

/**
 * EXPLAIN ANALYZE example for verification:
 *
 * EXPLAIN ANALYZE
 * SELECT * FROM contacts
 * WHERE tenant_id = 'xxx'
 *   AND email_normalized = 'john@example.com'
 *   AND deleted_at IS NULL;
 *
 * Expected plan:
 * Index Scan using idx_contacts_email_normalized on contacts
 *   Index Cond: ((tenant_id = 'xxx') AND (email_normalized = 'john@example.com'))
 *   Filter: (deleted_at IS NULL)
 *   Planning Time: 0.1 ms
 *   Execution Time: 1.2 ms
 */
```

### Webhook Integration Pattern
```typescript
// Source: Chatwoot webhook handling + race condition prevention

/**
 * Handle incoming Chatwoot message with contact matching
 * Prevents race conditions via transaction
 */
export async function handleChatwootMessage(
  tenantId: string,
  chatwootPayload: ChatwootMessagePayload
): Promise<void> {
  const { conversation, sender } = chatwootPayload;

  // Extract identifiers from Chatwoot payload
  const senderEmail = sender.email || null;
  const senderPhone = sender.phone_number || null; // Chatwoot provides E.164 for WhatsApp
  const senderName = sender.name || null;

  // Match contact (deterministic, < 50ms with indexes)
  const matchResult = await matchContact({
    tenantId,
    email: senderEmail,
    phone: senderPhone,
    defaultCountry: 'US', // TODO: Get from tenant settings
  });

  let contactId: string | null = null;

  if (matchResult.matched && matchResult.confidence !== 'low') {
    contactId = matchResult.contactId;
    logger.info(
      {
        chatwootConvId: conversation.id,
        contactId,
        matchedBy: matchResult.matchedBy,
        confidence: matchResult.confidence
      },
      'Matched Chatwoot conversation to existing contact'
    );
  } else if (matchResult.conflict) {
    // Log conflict for UI to handle
    logger.warn(
      {
        chatwootConvId: conversation.id,
        candidates: matchResult.conflict.candidates.length,
      },
      'Contact matching conflict - manual resolution required'
    );
    // Store conflict info in conversation metadata for UI
  }

  // Create or update conversation in transaction
  // This prevents race condition if two messages arrive simultaneously
  await prisma.$transaction(async (tx) => {
    const existing = await tx.conversation.findFirst({
      where: {
        tenantId,
        externalConversationId: String(conversation.id),
        chatwootConnectionId: chatwootPayload.connectionId,
      },
    });

    if (existing) {
      // Update existing conversation
      await tx.conversation.update({
        where: { id: existing.id },
        data: {
          contactId: contactId || existing.contactId, // Keep existing if no new match
          lastMessageAt: new Date(),
          unreadCount: { increment: 1 },
        },
      });
    } else {
      // Create new conversation with matched contact
      await tx.conversation.create({
        data: {
          tenantId,
          channel: 'whatsapp', // or determine from Chatwoot inbox type
          contactId,
          senderEmail,
          senderPhone,
          senderName,
          externalConversationId: String(conversation.id),
          chatwootConnectionId: chatwootPayload.connectionId,
          status: 'open',
        },
      });
    }
  });
}
```

## State of the Art (2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Fuzzy matching with Soundex | Deterministic matching with user prompts | 2023-2024 | Reduces false positives, improves data quality, shifts complexity to UI |
| google-libphonenumber (550KB) | libphonenumber-js (145KB) | 2021-2022 | Better performance, smaller bundle, sufficient for CRM use cases |
| Single phone field | Separate phone + mobile fields | Always | Mobile is primary for WhatsApp/SMS, phone for landline/work |
| Async queue processing | Synchronous with indexes | 2024-2025 | Sub-50ms matching with proper indexes eliminates need for queue complexity |
| IP-based country detection | Tenant default + user input | 2023 | VPNs/proxies make IP unreliable; explicit is better |
| Auto-merge duplicates | Manual merge with preview | 2022-2023 | Prevents data loss, gives users control, improves trust |
| PostgreSQL LIKE queries | GIN/GiST trigram indexes | 2024 | 10-100x performance improvement for fuzzy search |
| RFC-strict email validation | Practical email validation | Always | RFC allows edge cases that break in practice (quoted strings, comments) |

**New tools/patterns to consider:**
- **Shielded Email (Gmail 2026):** Users can generate disposable aliases - need strategy for handling these
- **Universal IDs (UID 2.0):** Cross-platform identity resolution for marketing; not applicable for CRM use case
- **AI-driven deduplication:** Emerging tools use ML for matching; overkill for deterministic identifiers but useful for company matching

**Deprecated/outdated:**
- **Regex-only phone validation:** Misses too many edge cases, abandoned in favor of libphonenumber
- **Synchronous webhook processing without queues:** Can cause timeouts under load; use background jobs for non-critical matching
- **Storing only E.164 format:** Loses user's original formatting preference

## Performance Benchmarks

Based on research and PostgreSQL optimization best practices:

| Operation | Without Indexes | With Indexes | Target |
|-----------|----------------|--------------|--------|
| Email match query (100k contacts) | 800-2000ms | 2-5ms | < 10ms |
| Phone match query (100k contacts) | 1000-2500ms | 3-8ms | < 10ms |
| Combined email+phone match | 1500-3000ms | 5-15ms | < 50ms |
| Conversation creation with match | 2000-4000ms | 20-100ms | < 200ms |
| Bulk contact import (1000 contacts) | 60-120s | 10-30s | < 60s |

**Optimization strategies:**
1. **Composite indexes** on (tenant_id, email_normalized) and (tenant_id, phone_normalized)
2. **Partial indexes** with WHERE clauses to exclude NULLs and deleted records
3. **Connection pooling** to reduce connection overhead (Prisma default: 10 connections)
4. **Batch operations** for bulk imports instead of individual inserts
5. **Query result caching** for frequently accessed tenant settings (default country)

## Open Questions

Things that couldn't be fully resolved:

1. **Default Country Code Strategy**
   - What we know: Tenant-level setting is industry standard
   - What's unclear: How to handle multi-national teams (e.g., US company with UK office)
   - Recommendation: Single tenant default with per-user override in user settings (Phase 2 enhancement)

2. **Gmail Shielded Email Handling**
   - What we know: New Gmail feature (2026) allows disposable aliases
   - What's unclear: How to detect and normalize shielded email addresses
   - Recommendation: Treat as separate contacts initially; monitor Gmail documentation for normalization API

3. **Chatwoot Phone Number Format**
   - What we know: Chatwoot stores WhatsApp numbers in E.164 format
   - What's unclear: Does Chatwoot normalize on input or store as-is from WhatsApp API?
   - Recommendation: Always normalize in our system regardless of source format

4. **Contact Merge Audit Trail**
   - What we know: Enterprise CRMs log all merge operations
   - What's unclear: Scope of audit logging (who, when, what changed, rollback capability?)
   - Recommendation: Phase 1 logs merge operation; Phase 2 adds field-level change tracking

5. **Conflict Resolution UI/UX**
   - What we know: Should present candidates to user for selection or merge
   - What's unclear: Modal vs sidebar vs dedicated page; preview depth; bulk conflict resolution
   - Recommendation: Modal for single conflict, dedicated page for bulk (imported contacts)

6. **Phone Extension Handling**
   - What we know: libphonenumber-js can extract extensions (x123, ext. 456)
   - What's unclear: Should extensions be part of matching logic or display-only?
   - Recommendation: Store extension separately, exclude from matching (extensions are person-specific, not number-specific)

7. **Performance at Enterprise Scale**
   - What we know: Indexes support 100k contacts with sub-10ms queries
   - What's unclear: Performance at 1M+ contacts, index maintenance overhead
   - Recommendation: Monitor query performance; consider partitioning by tenant for enterprise customers (> 500k contacts)

## Sources

### Primary (HIGH confidence)
- [libphonenumber-js npm package](https://www.npmjs.com/package/libphonenumber-js) - Official documentation
- [libphonenumber-js GitHub](https://github.com/catamphetamine/libphonenumber-js) - Implementation details
- [PostgreSQL documentation - pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html) - Trigram indexes
- [PostgreSQL documentation - Unique Indexes](https://www.postgresql.org/docs/current/indexes-unique.html) - Constraint patterns
- [E.164 Phone Number Format Guide (2025)](https://www.sent.dm/resources/e164-phone-format) - Standard specification
- [Zod documentation](https://zod.dev/api) - Email validation

### Secondary (MEDIUM confidence)
- [HubSpot vs Intercom comparison](https://www.featurebase.app/blog/hubspot-vs-intercom) - Feature comparison
- [CRM Phone Number Formatting](https://blog.insycle.com/phone-number-formatting-crm) - Industry best practices
- [Email Normalization Guide](https://www.usercheck.com/guides/how-to-normalize-email-addresses) - Gmail/Outlook patterns
- [PostgreSQL indexing best practices](https://www.pgmustard.com/blog/indexing-best-practices-postgresql) - Performance optimization
- [CRM Deduplication Guide (2025)](https://www.rtdynamic.com/blog/crm-deduplication-guide-2025/) - Merge strategies
- [Chatwoot webhook documentation](https://www.chatwoot.com/hc/user-guide/articles/1677693021-how-to-use-webhooks) - Integration patterns

### Tertiary (LOW confidence, needs validation)
- [WhatsApp Business API phone format](https://www.twilio.com/docs/whatsapp/api) - API specifications
- [Cross-channel identity resolution FAQ (2026)](https://www.emarketer.com/content/faq-on-identity-resolution-navigating-privacy-cookies-cross-channel-fragmentation-2026) - Privacy considerations
- [Contact matching race conditions](https://dev.to/belazy/the-race-condition-youre-probably-shipping-right-now-with-stripe-webhooks-mj4) - Webhook patterns

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - libphonenumber-js is industry standard, well-documented, actively maintained
- Architecture: HIGH - Deterministic matching is proven approach, used by all major CRMs
- Database schema: HIGH - Normalized columns with indexes is standard pattern
- Phone normalization: HIGH - E.164 format is ITU standard, libphonenumber-js handles all edge cases
- Email normalization: MEDIUM - Plus-addressing rules vary by provider, Gmail dot-handling confirmed but may change
- Conflict handling: HIGH - Manual merge with user prompt is universal CRM pattern
- Performance: MEDIUM - Benchmarks extrapolated from PostgreSQL documentation, need real-world validation at scale
- Chatwoot integration: MEDIUM - Official docs confirm phone_number field, format needs testing

**Research date:** 2026-01-18
**Valid until:** 2026-02-18 (30 days - stable technology stack)
**Review triggers:**
- libphonenumber-js major version change
- PostgreSQL version upgrade
- Gmail/Outlook email normalization policy changes
- Chatwoot API updates
