# Marketing Hub - Overview

> **WARNING**: The detailed engineering docs (01-10) have been removed because they contained
> fabricated code patterns that don't match this codebase. For implementation patterns,
> ALWAYS reference: `.planning/CODEBASE_PATTERNS.md` and the actual source files it points to.

## Purpose

Marketing Hub is an automotive-specific marketing automation system for the DeepOne Auto platform.

## Scope

**IN SCOPE - Automotive Module Only:**
- `backend/src/modules/automotive/marketing-hub/` - All marketing hub backend code
- Integrates with: vehicle, branch, trade-in, test-drive modules
- Activates only for tenants with automotive feature flag enabled

**OUT OF SCOPE:**
- Generic CRM campaigns (`/modules/campaigns/`)
- Non-automotive tenants

## Current Implementation

The marketing-hub module has been implemented with:
- Research agents (inventory intelligence, customer lifecycle)
- Promotional offers with approval workflows
- Creative generation with AI
- Campaign management
- Inquiry handling

## Reference Files

For implementation patterns, see:
- `.planning/CODEBASE_PATTERNS.md` - Verified patterns from actual codebase
- `backend/src/modules/automotive/marketing-hub/` - Actual implementation
- `backend/src/modules/deals/` - Canonical CRUD pattern reference

## GSD Plans

Execution plans are in: `.planning/marketing-hub/gsd/`

---

*The detailed specification documents (01-10) were removed on 2026-01-26 because they contained incorrect code patterns that caused TypeScript errors during implementation.*
