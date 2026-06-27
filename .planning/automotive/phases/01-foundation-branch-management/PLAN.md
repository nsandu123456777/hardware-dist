# Phase 1: Foundation & Branch Management

## Overview

Establish automotive feature isolation and branch infrastructure for the DeepOne Auto MVP. This phase creates the foundation that all subsequent phases build upon.

**Phase Goal:** Non-automotive tenants see 404 for /automotive/* routes; automotive tenants can manage branches and assign staff.

## Requirements Implemented

- **AUTO-01**: Branch Entity & Management (6 sub-requirements)
- **AUTO-02**: Branch Staff Assignment (7 sub-requirements)
- **AUTO-03**: Feature Flag Isolation (6 sub-requirements)
- **AUTO-20**: Tenant Provisioning (partial - setup on enable)

## Success Criteria

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Non-automotive tenants receive 404 for /automotive/* routes | Integration test |
| 2 | Branch CRUD works: create, list, update, delete branches | API tests |
| 3 | Staff can be assigned to branches with roles | API tests |
| 4 | Users can switch between assigned branches in UI | Manual/E2E test |
| 5 | Automotive tenant has default branch created on enable | Integration test |

## Plans

| Plan | Description | Est. Tasks | Dependencies |
|------|-------------|------------|--------------|
| 01-01 | Feature flag middleware and tenant setup | 8 | None |
| 01-02 | Branch entity and API | 12 | 01-01 |
| 01-03 | BranchStaff and staff assignment | 10 | 01-02 |
| 01-04 | Frontend branch management pages | 14 | 01-02, 01-03 |
| 01-05 | Tenant provisioning for automotive | 6 | 01-01, 01-02 |

## Execution Order

```
01-01 (Feature Flags) ──┬──▶ 01-02 (Branch Entity) ──┬──▶ 01-03 (Staff)
                        │                            │
                        └──────────▶ 01-05 (Provisioning) ◀─────┘
                                            │
                                            ▼
                                    01-04 (Frontend)
```

**Wave 1:** 01-01 (Feature Flags) - must complete first
**Wave 2:** 01-02 (Branch Entity) - depends on feature flags
**Wave 3:** 01-03 (Staff), 01-05 (Provisioning) - can run in parallel
**Wave 4:** 01-04 (Frontend) - needs all backend ready

## Technical Context

### Existing Patterns to Follow

- Module structure: `backend/src/modules/{name}/{name}.{routes|controller|service|schema}.ts`
- Middleware stack: `authenticate` → `requireTenant` → `requirePermission(resource, action)`
- All queries must include `tenantId` filter for multi-tenant isolation
- Use Zod for validation, custom error classes for responses
- Prisma models with snake_case DB columns, PascalCase TypeScript fields

### New Module Structure

```
backend/src/modules/automotive/
├── middleware/
│   └── requireAutomotiveFeature.ts
├── branch/
│   ├── branch.routes.ts
│   ├── branch.controller.ts
│   ├── branch.service.ts
│   └── branch.schema.ts
├── branch-staff/
│   ├── branch-staff.routes.ts
│   ├── branch-staff.controller.ts
│   ├── branch-staff.service.ts
│   └── branch-staff.schema.ts
└── index.ts
```

### Database Changes

New tables:
- `branches` - Branch entity
- `branch_staff` - Junction table for user-branch assignment

Modified tables:
- `roles` - Add `scope` enum (CORPORATE | BRANCH)

Feature flags structure in `Tenant.featureFlags`:
```json
{
  "automotive": {
    "enabled": true,
    "modules": {
      "inventory": true,
      "service": true,
      "tradeIn": true
    }
  }
}
```

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Feature flag breaks existing tenants | High | Default to disabled, comprehensive testing |
| Branch isolation too strict | Medium | Allow corporate scope bypass |
| Migration fails on existing data | Medium | Backfill script with default branch |

## Testing Strategy

- Unit tests for middleware, services
- Integration tests for API endpoints
- E2E tests for branch management flow
- Manual testing for UI components

---

*Created: 2026-01-21*
*Phase: 1 of 7*
*Target: Foundation for DeepOne Auto MVP*
