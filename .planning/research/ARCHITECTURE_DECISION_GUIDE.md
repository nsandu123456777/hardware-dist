# Architecture Decision Guide: Multi-Mode CRM

**Quick reference for choosing the right architecture pattern for Zorah CRM**

---

## TL;DR Recommendation

**Use: Hybrid FSD + Bulletproof-React** with domain-based feature organization.

**Why:** Balances structure (FSD layers) with pragmatism (Bulletproof-React's proven pattern). Scales well, enforced via ESLint, gradual migration possible.

**Don't use:** Micro-frontends (too complex for single team with shared features).

---

## Decision Tree

```
Do you have multiple teams deploying independently?
├─ YES → Consider Micro-Frontends (Module Federation)
└─ NO ↓

Do you have complex business domains with many rules?
├─ YES → Consider DDD Frontend (bounded contexts)
└─ MOSTLY UI/CRUD ↓

Do you want standardized layers with tooling support?
├─ YES → Use FSD (Feature-Sliced Design)
└─ NO → Use Bulletproof-React

Do you want the best of both?
└─ Use FSD layers + Bulletproof-React structure (RECOMMENDED)
```

---

## Pattern Comparison

### 1. FSD + Bulletproof-React (RECOMMENDED)

**Structure:**
```
src/
├── app/          # Routes, providers, global setup
├── pages/        # Page components by domain
├── features/     # Business features (contacts, vehicles, deals)
├── entities/     # Domain models (Contact, Vehicle)
├── shared/       # Truly reusable utilities
└── widgets/      # Composite UI components (optional)
```

**Pros:**
- Clear layer hierarchy with standard names
- ESLint enforcement available
- Gradual adoption (migrate feature by feature)
- Works with your current stack (React + Vite + Zustand)
- Great documentation and community

**Cons:**
- Learning curve for FSD layers
- More folders than simple approach

**Use when:**
- Team will grow beyond 2-3 developers
- Want long-term maintainability
- Need to enforce architecture automatically

**Effort:** Medium (3-5 days to set up, 1-2 weeks to migrate)

---

### 2. Simplified Domain-Based

**Structure:**
```
src/
├── features/
│   ├── automotive/    # vehicles/, trade-ins/, reports/
│   ├── standard/      # companies/, products/
│   └── shared/        # contacts/, deals/, quotes/
├── components/        # Truly shared UI
└── hooks/             # Truly shared hooks
```

**Pros:**
- Simpler than FSD
- Domain separation is obvious
- Easier to understand for new devs

**Cons:**
- Less prescriptive (more inconsistency risk)
- No standard layer terminology
- "Shared" folder can still become dumping ground
- No built-in tooling

**Use when:**
- Small team (1-3 devs)
- Want quick wins
- Don't need strict enforcement

**Effort:** Low (1-2 days to set up, 1 week to migrate)

---

### 3. Micro-Frontends

**Structure:**
```
monorepo/
├── packages/
│   ├── host/          # Shell app
│   ├── automotive/    # Automotive MFE
│   ├── standard/      # Standard CRM MFE
│   └── shared-ui/     # Design system
```

**Pros:**
- True independence (deploy separately)
- Smaller bundles via code splitting
- Different tech stacks possible per MFE

**Cons:**
- High complexity (Webpack 5, Module Federation)
- State sharing is hard
- React version conflicts break features
- Network overhead
- Debugging is harder
- Overkill for shared features

**Use when:**
- Multiple teams per product variant
- Products are truly independent (different codebases makes sense)
- Team has micro-frontend experience

**Effort:** Very High (2-4 weeks setup, ongoing complexity)

**Verdict for Zorah:** ❌ **DON'T USE** (single team, shared features)

---

## Mode Switching Strategies

### Runtime (Current Approach)

**How:**
- Tenant settings: `product_mode: 'automotive' | 'standard'`
- React Context provides mode globally
- Components check mode and render accordingly

**Example:**
```typescript
const { productMode } = useTenant()

if (productMode === 'automotive') {
  return <VehiclesPage />
}
return <ProductsPage />
```

**Pros:**
- ✅ Single build
- ✅ Switch modes instantly
- ✅ Works with existing multi-tenant setup

**Cons:**
- ⚠️ Larger bundle (includes all code paths)
- ⚠️ Runtime overhead (checking mode)

**Use for:** Current implementation, per-tenant mode toggling

---

### Build-Time (Future Optimization)

**How:**
- Environment variable: `VITE_PRODUCT_MODE=automotive`
- Code paths tree-shaken at build time
- Deploy separate builds per mode

**Example:**
```typescript
if (import.meta.env.VITE_PRODUCT_MODE === 'automotive') {
  // This code is REMOVED from standard build
  return <VehiclesPage />
}
```

**Pros:**
- ✅ Smaller bundles (dead code eliminated)
- ✅ Zero runtime overhead
- ✅ Type-safe

**Cons:**
- ⚠️ Separate deployments required
- ⚠️ Can't switch modes at runtime

**Use for:** Future optimization when hosting separate instances per mode

---

### Hybrid (Recommended)

**Strategy:**
1. **Product mode:** Build-time (automotive build vs standard build)
2. **Feature rollouts:** Runtime flags (gradual rollouts within a mode)
3. **Tenant customization:** Runtime (per-tenant branding, features)

**Example:**
```typescript
// Build-time: Include automotive features only in automotive build
if (import.meta.env.VITE_PRODUCT_MODE === 'automotive') {
  // Runtime: Gradual rollout of new report feature
  const { isEnabled } = useFeatureFlag('advanced-reports')

  if (isEnabled) {
    return <AdvancedReportsPage />
  }
}
```

**Pros:**
- ✅ Best of both worlds
- ✅ Small bundles + flexible rollouts

**Cons:**
- ⚠️ More complex setup

---

## Feature Organization Patterns

### Pattern 1: Shared vs Mode-Specific

```
features/
├── contacts/        # Used by BOTH modes
├── deals/           # Used by BOTH modes
├── quotes/          # Used by BOTH modes
├── vehicles/        # Automotive ONLY
├── trade-ins/       # Automotive ONLY
├── companies/       # Standard ONLY
└── products/        # Standard ONLY
```

**Pros:**
- Clear ownership
- Easy to find features
- No cross-mode coupling

**Cons:**
- Some features might have mode-specific variations

**Use when:** Features are mostly independent per mode

---

### Pattern 2: Domain-Based Grouping

```
features/
├── automotive/
│   ├── vehicles/
│   ├── trade-ins/
│   └── reports/
├── standard/
│   ├── companies/
│   └── products/
└── shared/
    ├── contacts/
    ├── deals/
    └── quotes/
```

**Pros:**
- Domain boundaries are explicit
- Easy to see what belongs to each mode
- Could split into separate packages later

**Cons:**
- Deeper nesting
- "Shared" folder name (avoid generic dumping ground)

**Use when:** Clear domain separation exists

**Recommendation for Zorah:** Use Pattern 1 (flatter, clearer)

---

## Anti-Patterns to Avoid

| Anti-Pattern | Problem | Solution |
|--------------|---------|----------|
| **Generic "shared/" dumping ground** | Everything becomes "shared" when uncertain | Only truly reusable, project-agnostic code goes in shared/ |
| **Cross-feature imports** | Features depend on each other, become coupled | Enforce with ESLint, compose at app/pages layer |
| **Deep nesting** | Hard to navigate, long import paths | Max 2-3 levels deep |
| **No public API** | Internal components leak, hard to refactor | Export only public API via index.ts |
| **Feature flags as permanent** | Technical debt accumulates | Set sunset dates, clean up after rollout |

---

## Migration Strategy

### Phase 1: Setup (Non-Breaking)

**Tasks:**
1. Create new folder structure alongside existing
2. Add ESLint import restriction rules (warn only)
3. Document patterns in ARCHITECTURE.md

**Effort:** 2-3 days
**Risk:** Low (no code changes)

---

### Phase 2: Move One Feature (Proof of Concept)

**Tasks:**
1. Choose smallest feature (e.g., vehicles)
2. Move to new structure
3. Update imports
4. Verify build works

**Effort:** 1-2 days per feature
**Risk:** Low (isolated changes)

**Success criteria:**
- Feature works identically
- No cross-feature imports
- ESLint passes

---

### Phase 3: Migrate Remaining Features

**Tasks:**
1. Move one feature per day/week
2. Update imports as you go
3. Delete old folders when empty

**Effort:** 2-4 weeks (depending on feature count)
**Risk:** Medium (many changes)

**Parallel work possible:**
- Developers can work on unmigrated features
- Gradual rollout reduces risk

---

### Phase 4: Enforce Rules

**Tasks:**
1. Change ESLint rules from "warn" to "error"
2. Add pre-commit hooks
3. Document final architecture

**Effort:** 1 day
**Risk:** Low (all features already comply)

---

## Tooling Setup

### ESLint Import Restrictions

```javascript
// eslint.config.js
rules: {
  'import/no-restricted-paths': [
    'error',
    {
      zones: [
        // Features cannot import from pages/app
        { target: './src/features', from: ['./src/pages', './src/app'] },

        // Features cannot import from other features
        { target: './src/features/*', from: './src/features/*' },

        // Shared cannot import from features/pages/app
        { target: './src/shared', from: ['./src/features', './src/pages', './src/app'] },
      ],
    },
  ],
}
```

### TypeScript Path Aliases

```json
// tsconfig.json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/app/*": ["src/app/*"],
      "@/pages/*": ["src/pages/*"],
      "@/features/*": ["src/features/*"],
      "@/entities/*": ["src/entities/*"],
      "@/shared/*": ["src/shared/*"]
    }
  }
}
```

### Public API Pattern

```typescript
// src/features/vehicles/index.ts
export { VehicleList } from './components/VehicleList'
export { useVehicles, useVehicle } from './api/useVehicles'
export type { Vehicle } from './types'

// DON'T export internal components
// VehicleListItem stays private
```

---

## Checklist: Ready to Start?

- [ ] Decision made: Which pattern? (FSD hybrid / Simplified / MFE)
- [ ] Mode switching strategy decided (Runtime / Build-time / Hybrid)
- [ ] ESLint rules prepared (written but not enforced)
- [ ] Team reviewed this guide
- [ ] ARCHITECTURE.md created with chosen patterns
- [ ] Proof-of-concept feature chosen (smallest one)
- [ ] Migration timeline estimated

**Once checklist complete → Start Phase 1**

---

## Quick Reference Table

| Aspect | Current | Recommended | Future (Optional) |
|--------|---------|-------------|-------------------|
| **Structure** | Flat features/ | FSD layers | Same |
| **Mode switching** | Runtime (tenant) | Runtime | Build-time |
| **Feature flags** | None | Runtime (LaunchDarkly/Unleash) | Compile-time (Vite) |
| **Enforcement** | Manual | ESLint errors | Pre-commit hooks |
| **Deployment** | Single build | Single build | Per-mode builds |

---

## Questions?

**"Is FSD overkill for us?"**
→ Possibly. Try simplified domain-based first, adopt FSD if structure feels lacking.

**"Can we mix patterns?"**
→ Yes! Use FSD layers with Bulletproof-React feature structure (recommended).

**"What if we grow to 3+ teams?"**
→ Re-evaluate micro-frontends then. Current approach scales to 10-20 developers.

**"How do we handle shared components with mode-specific variants?"**
→ Props/composition: `<ContactCard mode={productMode} />` OR separate components: `AutomotiveContactCard` vs `StandardContactCard`

**"Should we use a monorepo?"**
→ No, not yet. Single repo works fine. Revisit if you split into separate products (not just modes).

---

**Next:** Review comprehensive research in `MULTI_PRODUCT_ARCHITECTURE_RESEARCH.md`
