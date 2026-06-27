---
phase: 06-cross-channel-intelligence
plan: 09
subsystem: testing
tags: [testing, unit-tests, vitest, normalization, matching, contact-linking]

dependencies:
  requires:
    - 06-02-normalization-service
    - 06-04-auto-link-integration
    - 06-05-manual-linking-api
  provides:
    - comprehensive-test-coverage-for-cross-channel-features
  affects:
    - future-phases-can-refactor-with-confidence

tech-stack:
  added: []
  patterns:
    - vitest-mock-extended-for-prisma-mocking
    - unit-test-isolation-with-mocked-dependencies

file-tracking:
  created:
    - backend/src/modules/contacts/normalization.utils.test.ts
    - backend/src/modules/contacts/contact-matching.service.test.ts
    - backend/src/modules/inbox/inbox.service.test.ts
  modified: []

decisions:
  - id: test-normalization-edge-cases
    choice: Test provider-specific email normalization rules (Gmail dots, plus-addressing for Gmail/Outlook/Hotmail/ProtonMail/FastMail)
    rationale: Different email providers handle aliasing differently - comprehensive tests ensure correct matching across all providers

  - id: test-phone-normalization-formats
    choice: Test E.164 normalization with multiple input formats (parentheses, dashes, dots, spaces) and country codes (US, GB, FR)
    rationale: Phone numbers come in many formats from different channels - tests verify robust parsing and normalization

  - id: test-matching-confidence-levels
    choice: Test all three confidence levels (high=both match, medium=one matches, low=no match or conflict)
    rationale: Matching service uses confidence scoring for UI decision-making - tests ensure correct confidence calculation

  - id: test-conflict-detection
    choice: Test conflict scenario where email matches one contact and phone matches another
    rationale: Conflicts are critical edge case requiring manual resolution - must be detected reliably

metrics:
  test-coverage:
    normalization-utils: 36 tests
    contact-matching-service: 18 tests
    inbox-service-link-unlink: 10 tests
    total: 64 tests
  duration: 4 min
  completed: 2026-01-18
---

# Phase 6 Plan 9: Cross-Channel Intelligence Tests Summary

**One-liner:** Comprehensive unit tests for email/phone normalization, contact matching with conflict detection, and manual linking operations

## What Was Built

Added 64 unit tests covering the complete cross-channel intelligence feature set:

### 1. Normalization Utility Tests (36 tests)
- **Email normalization:** lowercase conversion, whitespace trimming, Gmail dot removal, plus-addressing for 5 providers (Gmail/Googlemail/Outlook/Hotmail/Live/ProtonMail/FastMail)
- **Phone normalization:** E.164 format conversion, multiple input formats (parentheses, dashes, dots, spaces), country code handling (US, GB, FR)
- **Phone formatting:** national and international display formats
- **Country extraction:** ISO country codes from phone numbers
- **Edge cases:** null/undefined/empty inputs, invalid emails (no @, empty local/domain), invalid phones

### 2. Contact Matching Service Tests (18 tests)
- **Match scenarios:** single email match, single phone match, both identifiers match same contact
- **Confidence levels:** high (both match), medium (one matches), low (no match or conflict)
- **Conflict detection:** email matches Contact A but phone matches Contact B
- **Normalization integration:** verify email/phone normalized before matching
- **Mobile field matching:** phone query matches both `phoneNormalized` and `mobileNormalized` fields
- **Tenant isolation:** all queries scoped to tenantId
- **Country code handling:** default US, custom country codes
- **Channel discovery:** getContactChannels with distinct filter

### 3. Inbox Service Link/Unlink Tests (10 tests)
- **Link operation:** validates tenant ownership of both conversation and contact before linking
- **Unlink operation:** sets contactId to null without deleting conversation
- **Error handling:** throws for missing conversation, missing contact, wrong tenant
- **Tenant isolation:** verifies both entities belong to same tenant
- **Soft delete check:** contact query includes `deletedAt: null` filter

## Test Patterns Used

### vitest-mock-extended Pattern
All tests use the established codebase pattern:
```typescript
vi.mock('../../config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}));

const mockPrisma = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

beforeEach(() => {
  mockReset(mockPrisma);
  service = new ServiceClass();
});
```

### Assertion Style
- **Result validation:** Check all fields in result object (confidence, matchedBy, contactId, conflicts)
- **Mock verification:** Verify Prisma calls with correct parameters using `expect.objectContaining`
- **Error testing:** Use `rejects.toThrow` for error scenarios
- **Edge cases:** Explicit tests for null, undefined, empty string inputs

## Key Testing Insights

### Email Normalization Complexity
Gmail's dual handling of dots and plus-addressing required careful test coverage:
```typescript
normalizeEmail('john.doe+newsletter@gmail.com') // → 'johndoe@gmail.com'
```
Tests verify dots removed first, then plus-addressing stripped, then domain normalized (googlemail.com → gmail.com).

### Phone Matching Strategy
Phone queries check both `phoneNormalized` and `mobileNormalized` fields:
```typescript
OR: [
  { phoneNormalized: '+14155551234' },
  { mobileNormalized: '+14155551234' }
]
```
Tests verify single contact returned when mobile field matches.

### Conflict Detection Logic
When email matches Contact A and phone matches Contact B:
```typescript
{
  contactId: null,
  confidence: 'low',
  conflicts: [
    { contactId: 'contact-1', matchedBy: 'email', reason: 'Matched by email' },
    { contactId: 'contact-2', matchedBy: 'phone', reason: 'Matched by phone' }
  ]
}
```
Tests verify conflict array structure for UI consumption.

## Deviations from Plan

None - plan executed exactly as written.

## Test Execution Results

All 64 new tests pass (100% success rate):
- ✅ normalization.utils.test.ts: 36/36 passed
- ✅ contact-matching.service.test.ts: 18/18 passed
- ✅ inbox.service.test.ts: 10/10 passed

No flaky tests, no skipped tests.

## Coverage Impact

New coverage for previously untested modules:
- `normalization.utils.ts`: 0% → 100% (all functions covered)
- `contact-matching.service.ts`: 0% → ~90% (findMatch, getContactChannels covered; updateNormalizedFields integration-tested in 06-03)
- `inbox.service.ts`: partial → improved (linkContactToConversation, unlinkContactFromConversation now covered)

## Next Phase Readiness

**Status:** ✅ Ready

Phase 6 testing complete. All cross-channel intelligence features have comprehensive unit test coverage.

**Blockers:** None

**Concerns:** None - tests follow established patterns and integrate cleanly with existing test suite.

## Related Artifacts

- **Implementation:** 06-02 (Normalization service), 06-04 (Auto-link), 06-05 (Manual link API)
- **Tests rely on:** vitest-mock-extended (Phase 1 decision), Prisma mocking patterns (01-03)
- **Future work:** Integration tests for end-to-end contact matching flows (deferred per 02-04 decision pending dependency injection refactor)
