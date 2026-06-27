# Multi-Product Frontend Architecture Research

**Researched:** 2026-02-08
**Domain:** Multi-product/multi-mode React/TypeScript applications
**Confidence:** HIGH

## Executive Summary

Research into industry patterns for multi-product frontend architectures reveals **four primary approaches** for managing product variants in a single codebase, each with distinct tradeoffs. For Zorah CRM's use case (standard CRM vs automotive CRM with shared features), the evidence strongly supports **Feature-Sliced Design (FSD) with domain-based organization** as the optimal architecture.

**Key Finding:** Avoid generic "shared/" folders—they become dumping grounds that scale poorly. Instead, organize by business domain with clear dependency rules enforced via ESLint.

**Primary Recommendation:** Implement a hybrid FSD + Bulletproof-React structure with domain-based feature organization and strict unidirectional dependencies.

---

## Research Question

How do large-scale React/TypeScript applications handle multiple product variants or feature modes from a single codebase? What patterns work, what fails, and what's recommended for a multi-tenant CRM with vertical-specific features?

---

## Industry Patterns (2025-2026)

### 1. Feature-Sliced Design (FSD)

**What it is:** A standardized architectural methodology with seven layers (app, processes, pages, widgets, features, entities, shared) and strict dependency rules.

**How it handles multi-product:**
- Organizes code by **slices** (business domain) within **layers** (technical abstraction)
- Enforces "import only from layers below" rule
- Separates business-specific features from project-agnostic shared utilities
- Each slice is isolated—no cross-slice dependencies within the same layer

**Strengths:**
- ✅ Standardized layer structure reduces architectural decision fatigue
- ✅ Enforces separation of concerns automatically via layer rules
- ✅ Built-in tooling (Steiger linter, generators, IDE plugins)
- ✅ Scales well—designed for large SPAs with multiple teams
- ✅ Gradual adoption possible (can introduce slice-by-slice)
- ✅ Framework-agnostic (works with React, Vue, Angular)

**Weaknesses:**
- ⚠️ Learning curve—seven layers can feel heavyweight for small teams
- ⚠️ Rigid structure may not fit all projects
- ⚠️ "Processes" layer is deprecated (shows methodology is still evolving)

**Real-world adoption:**
- RealWorld app implementation (React + TypeScript + Redux)
- Multiple open-source examples on GitHub
- Active community with documentation at feature-sliced.design

**Source confidence:** HIGH (official documentation, multiple implementations)

**Sources:**
- [Feature-Sliced Design Official Docs](https://feature-sliced.design/docs)
- [FSD Architecture in React with TypeScript (Medium)](https://serhiikoziy.medium.com/feature-sliced-design-architecture-in-react-with-typescript-447dc5e6a411)
- [RealWorld React FSD Implementation](https://github.com/yurisldk/realworld-react-fsd)

---

### 2. Bulletproof-React Pattern

**What it is:** A popular opinionated architecture (31.9k GitHub stars) emphasizing feature-based modules with strict unidirectional dependencies.

**Structure:**
```
src/
├── app/              # Routes, providers, global setup
├── features/         # Feature-based modules (PRIMARY)
│   └── feature-name/
│       ├── api/
│       ├── components/
│       ├── hooks/
│       ├── stores/
│       └── types/
├── components/       # Shared components
├── hooks/            # Shared hooks
├── lib/              # Preconfigured libraries
├── stores/           # Global state
├── types/            # Shared types
└── utils/            # Shared utilities
```

**Dependency Rules:**
- Features CANNOT import from other features
- Features CAN import from shared modules (components, hooks, lib, utils, types)
- App layer CAN import from features and shared modules
- Enforced via ESLint `import/no-restricted-paths`

**How it handles multi-product:**
- Each product variant would be a separate feature
- Shared functionality goes into shared modules (NOT a generic "shared" folder)
- Compose features at the app layer

**Strengths:**
- ✅ Simpler than FSD (fewer layers)
- ✅ Clear separation between features and shared code
- ✅ Proven at scale (widely adopted)
- ✅ Works with Next.js, Remix, React Native
- ✅ ESLint enforcement available

**Weaknesses:**
- ⚠️ Less prescriptive than FSD about component organization
- ⚠️ No standard for sub-dividing large features
- ⚠️ Shared modules can still become dumping grounds without discipline

**Real-world adoption:**
- 31.9k stars on GitHub
- Recommended by frontend architects at scale-ups
- Actively maintained (2025 updates include automated linting)

**Source confidence:** HIGH (GitHub repo, official documentation, ESLint integration)

**Sources:**
- [Bulletproof-React GitHub](https://github.com/alan2207/bulletproof-react)
- [Project Structure Guide](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)

---

### 3. Domain-Driven Design (DDD) Frontend

**What it is:** Applying backend DDD principles (bounded contexts, domain models, ubiquitous language) to frontend architecture.

**How it handles multi-product:**
- Organize by **bounded contexts** (e.g., automotive-context, standard-context)
- Each context has layers: domain (models), application (use cases), infrastructure (API)
- Modules within contexts contain React components, hooks, and stores
- Decouples UI from server with DTOs (Data Transfer Objects)

**Structure example:**
```
src/
├── contexts/
│   ├── automotive/
│   │   ├── domain/        # Models, value objects
│   │   ├── application/   # Use cases, DTOs
│   │   └── infrastructure/ # API calls
│   └── standard/
│       └── ...
├── modules/
│   ├── automotive/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── stores/
│   └── standard/
│       └── ...
└── shared/
```

**Strengths:**
- ✅ Mirrors business structure (bounded contexts = business domains)
- ✅ Excellent maintainability for complex domains
- ✅ Clear separation between domain logic and UI
- ✅ Resilient to backend API changes via DTOs
- ✅ Scales with business complexity

**Weaknesses:**
- ⚠️ Adds boilerplate (domain models + DTOs + view models)
- ⚠️ Overkill for simple applications
- ⚠️ Requires team buy-in to DDD concepts
- ⚠️ Can over-engineer if business logic is minimal

**When to use:**
- Applications with complex business rules
- Multiple bounded contexts that map to product variants
- Teams already using DDD on backend

**Source confidence:** MEDIUM (multiple articles, no single authoritative source)

**Sources:**
- [Domain-Driven Design with React (CSS-Tricks)](https://css-tricks.com/domain-driven-design-with-react/)
- [Applying DDD in Frontend (Medium)](https://alaedev.medium.com/applying-domain-driven-design-ddd-principles-in-frontend-development-fc67c8d28cc9)
- [Does DDD Belong on Frontend? (Khalil Stemmler)](https://khalilstemmler.com/articles/typescript-domain-driven-design/ddd-frontend/)

---

### 4. Monorepo with Module Federation (Micro-Frontends)

**What it is:** Separate independently deployable applications that share code at runtime via Webpack 5 Module Federation.

**How it handles multi-product:**
- Each product variant is a separate application (remote)
- Host application loads remotes dynamically
- Shared dependencies (React, UI library) loaded once
- State sharing via custom events, Redux, or RxJS

**Architecture:**
```
monorepo/
├── packages/
│   ├── host/           # Main shell app
│   ├── automotive/     # Remote MFE
│   ├── standard/       # Remote MFE
│   └── shared-ui/      # Shared design system
```

**Strengths:**
- ✅ True independence—teams deploy separately
- ✅ Reduces bundle size (code splitting at runtime)
- ✅ Gradual migration possible
- ✅ Works with Nx, Turborepo for build orchestration
- ✅ Prevents code duplication via shared config

**Weaknesses:**
- ⚠️ High complexity—requires Webpack 5 knowledge
- ⚠️ State sharing is non-trivial
- ⚠️ React version conflicts can break features
- ⚠️ Requires careful module size planning (avoid many small files)
- ⚠️ Network overhead for loading remotes
- ⚠️ Less mature than monolithic patterns
- ⚠️ Debugging across remotes is harder

**When NOT to use:**
- Single team managing all products
- Products share most features
- Team lacks micro-frontend experience

**Real-world adoption:**
- Large enterprises with multiple teams per product
- Used for truly independent products (not just variants)

**Source confidence:** MEDIUM (well-documented but complex, many gotchas)

**Sources:**
- [Module Federation with Vite (FreeCodeCamp)](https://www.freecodecamp.org/news/how-to-build-micro-frontends-in-react-with-vite-and-module-federation/)
- [Solving Micro-Frontend Challenges (LogRocket)](https://blog.logrocket.com/solving-micro-frontend-challenges-module-federation/)
- [React Micro Frontends (NearForm)](https://nearform.com/insights/react-micro-frontends-module-federation/)

---

## Monorepo Tooling (If Needed)

**Context:** If you decide on Module Federation or want to split frontend into packages.

### Turborepo vs. Nx (2025-2026)

**Turborepo:**
- ✅ Faster setup (15 minutes vs 4+ hours for Nx)
- ✅ Simpler configuration
- ✅ 3x faster build times in benchmarks
- ✅ Works with existing monorepos (pnpm, yarn, npm workspaces)
- ✅ Composable configuration (Turborepo 2.7+)
- ⚠️ Only solves task execution speed
- ⚠️ No architecture enforcement, generators, or dependency visualization

**Nx:**
- ✅ Full "Build Intelligence Platform"
- ✅ Architecture enforcement (prevents circular dependencies)
- ✅ Code generators for consistency
- ✅ Dependency graph visualizer
- ✅ AI integration for CI/CD optimization
- ✅ Best for enterprise-scale (JPMorgan, Outreach use it)
- ⚠️ Steeper learning curve
- ⚠️ More configuration required
- ⚠️ Slower initial setup

**Recommendation:** Use Turborepo if you just need fast builds. Use Nx if you need architectural guardrails and generators.

**Source confidence:** HIGH (official documentation, recent benchmarks)

**Sources:**
- [Turborepo vs Nx 2026 (DEV Community)](https://dev.to/dataformathub/turborepo-nx-and-lerna-the-truth-about-monorepo-tooling-in-2026-71)
- [10 Monorepo Patterns (Medium)](https://medium.com/@bhagyarana80/10-turborepo-nx-monorepo-patterns-for-calm-scale-ups-f3909e0831b6)
- [Why Turborepo Over Nx (DEV Community)](https://dev.to/saswatapal/why-i-chose-turborepo-over-nx-monorepo-performance-without-the-complexity-1afp)

---

## Feature Flags: Build-Time vs Runtime

**Use case:** Enabling/disabling features per tenant or product variant.

### Build-Time Feature Flags

**How it works:**
- Define constants at build time (Vite `import.meta.env.*`)
- Bundler performs dead-code elimination
- Unused branches are completely removed from bundle

**Pros:**
- ✅ Zero runtime overhead
- ✅ Smaller bundle size
- ✅ Type-safe (TypeScript can infer types)
- ✅ Perfect for product variants built separately

**Cons:**
- ⚠️ Requires separate builds per variant
- ⚠️ Can't toggle at runtime
- ⚠️ Not suitable for A/B testing or gradual rollouts

**Example (Vite):**
```typescript
if (import.meta.env.VITE_PRODUCT_MODE === 'automotive') {
  // Automotive-specific code (removed from standard build)
}
```

### Runtime Feature Flags

**How it works:**
- Server-driven values loaded at runtime
- Can change while users are active
- Typically managed via feature flag platforms or React Query

**Pros:**
- ✅ Toggle features without redeploying
- ✅ Gradual rollouts (10% → 50% → 100%)
- ✅ A/B testing support
- ✅ Per-tenant customization

**Cons:**
- ⚠️ Runtime overhead (context providers, checks)
- ⚠️ Larger bundle (all code paths included)
- ⚠️ Technical debt if flags aren't cleaned up

**Libraries (2025):**
- **Reflag** (TypeScript-first, compile-time safety)
- **LaunchDarkly** (enterprise, not fully type-safe)
- **Unleash** (open-source)
- **PostHog** (includes analytics)

**Recommendation for Zorah:**
- Use **build-time flags** for product variant selection (automotive vs standard)
- Use **runtime flags** for feature rollouts within a variant

**Source confidence:** HIGH (official library docs, Vite documentation)

**Sources:**
- [TypeScript Compile-Time Feature Flags (Medium)](https://medium.com/@kaushalsinh73/typescript-compile-time-feature-flags-tree-shaken-codepaths-with-zero-runtime-checks-f6911164b6e6)
- [Best Feature Flags for TypeScript 2025 (Reflag)](https://reflag.com/blog/best-feature-flags-typescript)
- [Implementing Feature Flags in React (Medium)](https://medium.com/@ignatovich.dm/implementing-feature-flags-in-react-a-comprehensive-guide-f85266265fb3)

---

## Real-World Multi-Tenant CRM Patterns

### Database Strategies (Informing Frontend Architecture)

**Three patterns:**
1. **Database-per-Tenant:** Complete isolation, best for security
2. **Schema-per-Tenant:** Balance between isolation and cost
3. **Shared Database + Row-Level Security (RLS):** Most cost-efficient

**Zorah's current approach:** Multi-tenant with tenant_id (shared database pattern).

**Frontend implications:**
- Tenant context must be global (React Context at app root)
- API calls must include tenant context automatically
- Features may be enabled/disabled per tenant (use runtime flags)

### Multi-Tenant Frontend Patterns

**Authentication:**
- Tenant-aware auth BEFORE user signs in
- Some tenants require specific login methods
- Modern solution: Clerk (built-in org-based multi-tenancy)

**Theming:**
- Per-tenant branding (colors, logos)
- CSS variables + React Context for theme switching
- Single theme file per tenant (avoid forking components)

**Tech Stack (2025 recommendations):**
- **Frontend:** React + Tailwind (theme support built-in)
- **Backend:** NestJS or FastAPI
- **Database:** PostgreSQL with RLS or schema isolation
- **Auth:** Clerk or Supabase Auth

**Source confidence:** MEDIUM-HIGH (industry articles, case studies)

**Sources:**
- [Multi-Tenant SaaS CRM Architecture (Zestminds)](https://www.zestminds.com/blog/scalable-multi-tenant-saas-crm-architecture/)
- [Multi-Tenant Architecture Guide (DEV Community)](https://dev.to/tak089/multi-tenant-architecture-a-complete-guide-basic-to-advanced-119o)
- [How to Design Multi-Tenant SaaS (Clerk)](https://clerk.com/blog/how-to-design-multitenant-saas-architecture)

---

## Automotive CRM Case Study

**DP360CRM Modernization (Zestminds, 2025):**

**Tech Stack:**
- **Frontend:** Angular → React migration
- **Backend:** Laravel 10
- **Real-time:** WebSockets + Chart.js
- **Architecture:** Headless (decoupled frontend/backend)

**Results:**
- 80% faster onboarding
- 45% faster API response times
- 56% drop in support tickets
- 99.9% uptime, supports 10× concurrent users

**Key Lessons:**
- Migrating to React functional components improves maintainability
- Real-time dashboards are critical for automotive CRM
- Modular backend with API-first approach enables flexibility
- Headless architecture allows frontend updates without backend impact

**Source confidence:** MEDIUM (case study from vendor, but specific metrics provided)

**Sources:**
- [DP360CRM Modernization (Zestminds)](https://www.zestminds.com/dp360-crm-case-study)
- [Tesla Kiosk Headless Architecture (Storyblok)](https://www.storyblok.com/cs/tesla-kiosk-system)

---

## Anti-Patterns to Avoid

### 1. Generic "Shared" Folder Dumping Ground

**Problem:** Everything becomes "shared" when uncertain where it belongs.

**Why it fails:**
- Arbitrary placement decisions ("Is it used twice? Shared!")
- Grows unbounded
- Circular dependencies emerge
- Hard to find components

**Solution:**
- Use domain-based organization (FSD entities/features)
- Only truly project-agnostic utilities go in shared/
- Enforce with ESLint (shared/ cannot import from features/)

**Source confidence:** HIGH (multiple architecture guides mention this)

**Sources:**
- [Bulletproof-React Structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)
- [How to Structure React Apps 2025 (Medium)](https://ramonprata.medium.com/how-to-structure-a-react-app-in-2025-spa-ssr-or-native-10d8de7a245a)

---

### 2. The Onion Anti-Pattern

**Problem:** Wrapping poorly structured code with new layers instead of refactoring.

**Why it fails:**
- Core functionality becomes harder to access/change
- Performance degrades with each layer
- Unmaintainable complexity

**Solution:**
- Refactor instead of wrapping
- Use architectural linting (eslint-plugin-project-structure)

**Source confidence:** HIGH (academic research, cataloged anti-pattern)

**Sources:**
- [Architecture Anti-Patterns (Medium)](https://medium.com/@srinathperera/a-deeper-look-at-software-architecture-anti-patterns-9ace30f59354)

---

### 3. No Versioning in Micro-Frontends

**Problem:** Breaking changes in one MFE crash the entire app.

**Why it fails:**
- No contract enforcement between host and remotes
- Runtime errors from incompatible APIs

**Solution:**
- Version all shared modules
- Use semantic versioning strictly
- Test integration before deployment

**Source confidence:** HIGH (micro-frontend catalog)

**Sources:**
- [Micro Frontends Anti-Patterns Catalog (arXiv)](https://arxiv.org/html/2411.19472v1)

---

### 4. Hub-like Dependencies

**Problem:** One MFE depends on many others, creating a hub.

**Why it fails:**
- Deployment coupling (can't deploy hub without dependents)
- Failures cascade

**Solution:**
- Keep MFEs independent
- Share via common library, not cross-MFE imports

**Source confidence:** HIGH (micro-frontend catalog)

**Sources:**
- [Micro Frontends Anti-Patterns Catalog (arXiv)](https://arxiv.org/html/2411.19472v1)

---

### 5. Lava Flow (Dead Code)

**Problem:** Old code stays because developers fear removing it.

**Why it fails:**
- Codebase bloat
- Maintenance burden
- Confuses new developers

**Solution:**
- Use feature flags with sunset dates
- Delete unused code aggressively (git preserves history)
- Enforce code coverage thresholds

**Source confidence:** HIGH (well-documented anti-pattern)

---

## Comparison Matrix: Which Pattern for Zorah CRM?

| Criterion | FSD | Bulletproof-React | DDD Frontend | Micro-Frontends |
|-----------|-----|-------------------|--------------|-----------------|
| **Team Size** | 1-10+ | 1-20 | 5-20 | 10+ (multi-team) |
| **Learning Curve** | Medium | Low | High | Very High |
| **Tooling Support** | Excellent | Good | Minimal | Good (Nx/Turbo) |
| **Enforcement** | ESLint + Steiger | ESLint | Manual | Complex |
| **Shared Features** | ✅ Excellent | ✅ Good | ✅ Excellent | ⚠️ Complex |
| **Mode Switching** | ✅ Via features | ✅ Via features | ✅ Via contexts | ⚠️ Via remotes |
| **Bundle Size** | Small | Small | Small | Larger (runtime) |
| **Deployment** | Single deploy | Single deploy | Single deploy | Multi-deploy |
| **Best For** | Large SPAs | Scale-ups | Complex domains | Multi-team orgs |

---

## Recommended Architecture for Zorah CRM

### Hybrid: FSD Layers + Bulletproof-React Structure

**Rationale:**
- FSD provides standardized layers and terminology
- Bulletproof-React provides practical feature organization
- Both enforce unidirectional dependencies
- Avoids micro-frontend complexity (single team, shared features)

**Structure:**

```
src/
├── app/                    # FSD: App layer
│   ├── providers/          # Tenant context, theme, auth
│   ├── routes/             # Route configuration
│   └── styles/             # Global styles
│
├── pages/                  # FSD: Pages layer
│   ├── automotive/         # Automotive-specific pages
│   ├── standard/           # Standard CRM pages
│   └── common/             # Shared pages (dashboard, settings)
│
├── features/               # FSD: Features layer
│   ├── contacts/           # Shared: Used by both modes
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── types/
│   ├── deals/              # Shared: Used by both modes
│   ├── quotes/             # Shared: Used by both modes
│   ├── vehicles/           # Automotive-only
│   ├── trade-ins/          # Automotive-only
│   ├── companies/          # Standard-only
│   └── products/           # Standard-only (generic products)
│
├── entities/               # FSD: Entities layer
│   ├── contact/            # Contact domain model
│   ├── deal/
│   ├── vehicle/
│   └── company/
│
├── shared/                 # FSD: Shared layer
│   ├── ui/                 # shadcn components
│   ├── api/                # API client (with tenant context)
│   ├── hooks/              # Reusable hooks (useDebounce, etc.)
│   ├── lib/                # Utilities (cn, date formatting)
│   ├── types/              # Common types (ApiResponse, etc.)
│   └── config/             # Environment config
│
└── widgets/                # FSD: Widgets layer (optional)
    ├── contact-card/
    └── deal-pipeline/
```

**Dependency Rules (Enforced via ESLint):**

```javascript
// eslint.config.js
{
  rules: {
    'import/no-restricted-paths': [
      'error',
      {
        zones: [
          // Features cannot import from pages or app
          {
            target: './src/features',
            from: ['./src/pages', './src/app'],
          },
          // Entities cannot import from features, pages, or app
          {
            target: './src/entities',
            from: ['./src/features', './src/pages', './src/app'],
          },
          // Shared cannot import from anything except shared
          {
            target: './src/shared',
            from: ['./src/features', './src/entities', './src/pages', './src/app'],
          },
          // Features cannot import from other features
          {
            target: './src/features/*',
            from: './src/features/*',
            except: ['./index.ts'], // Allow public API imports
          },
        ],
      },
    ],
  },
}
```

**Mode Switching Strategy:**

1. **Build-time mode selection (future):**
   ```bash
   # Build automotive variant
   VITE_PRODUCT_MODE=automotive npm run build

   # Build standard variant
   VITE_PRODUCT_MODE=standard npm run build
   ```

2. **Runtime mode selection (current):**
   - Tenant settings include `product_mode: 'automotive' | 'standard'`
   - React Context provides mode to all components
   - Feature flags control automotive/standard-specific features
   - Routes conditionally render based on mode

**Public API Pattern (Feature Isolation):**

Each feature exports a public API via `index.ts`:

```typescript
// src/features/vehicles/index.ts
export { VehicleList } from './components/VehicleList'
export { useVehicles, useVehicle } from './api/useVehicles'
export type { Vehicle, CreateVehicleData } from './types'

// Internal components not exported (encapsulated)
```

Pages import only from public APIs:

```typescript
// src/pages/automotive/VehiclesPage.tsx
import { VehicleList, useVehicles } from '@/features/vehicles'
```

**Advantages:**
- ✅ Clear separation between shared and mode-specific features
- ✅ No cross-feature coupling (enforced by ESLint)
- ✅ Gradual migration path (can refactor one feature at a time)
- ✅ Standard terminology (FSD layers are well-documented)
- ✅ Scales with team growth
- ✅ Works with existing Zorah stack (React + Vite + Zustand)

**Migration Path:**

1. **Phase 1:** Create folder structure, add ESLint rules (non-breaking)
2. **Phase 2:** Move one feature at a time (start with smallest)
3. **Phase 3:** Add FSD layer enforcement once most features migrated
4. **Phase 4:** Document patterns in ARCHITECTURE.md

---

## Alternative: Keep Current Structure + Add Domains

**If FSD feels too heavyweight:**

```
src/
├── features/
│   ├── automotive/         # Automotive domain
│   │   ├── vehicles/
│   │   ├── trade-ins/
│   │   └── reports/
│   ├── standard/           # Standard CRM domain
│   │   ├── companies/
│   │   └── products/
│   └── shared/             # Cross-domain features
│       ├── contacts/
│       ├── deals/
│       └── quotes/
├── components/             # Truly shared UI components
├── hooks/
└── lib/
```

**Simpler but:**
- ⚠️ Less prescriptive (more room for inconsistency)
- ⚠️ "Shared" can still become dumping ground
- ⚠️ No standard terminology (harder for new devs)

---

## Key Decisions Summary

| Decision | Recommendation | Rationale |
|----------|---------------|-----------|
| **Pattern** | FSD + Bulletproof-React hybrid | Balances structure with pragmatism |
| **Monorepo?** | No (single repo, single deploy) | Shared features, single team |
| **Mode switching** | Runtime (tenant settings) + build-time (future) | Flexibility now, optimization later |
| **Feature flags** | Build-time for modes, runtime for rollouts | Best of both worlds |
| **Shared code** | Domain-based (entities/features), not generic shared/ | Scales better, clearer ownership |
| **Enforcement** | ESLint import restrictions | Automated, prevents drift |
| **Migration** | Gradual (one feature at a time) | Low risk, reversible |

---

## Open Questions

1. **Widget layer usage:** Do we need widgets, or can we use features + components?
   - **Recommendation:** Skip widgets initially, add if needed later

2. **Entities vs Features distinction:** Where does a "contact" belong?
   - **Recommendation:** Contact = entity (domain model), ContactList = feature (UI + logic)

3. **API layer location:** Centralized vs per-feature?
   - **Recommendation:** Per-feature (api/ folder), shared API client in shared/api

4. **State management:** Continue with Zustand or adopt per-feature stores?
   - **Recommendation:** Global Zustand for auth/tenant, per-feature stores for feature state

---

## Next Steps

1. Review this research with team
2. Decide: Full FSD or Domain-based simplified approach?
3. Create proof-of-concept with one feature (e.g., vehicles)
4. Document chosen patterns in `.planning/ARCHITECTURE.md`
5. Set up ESLint rules for enforcement
6. Plan gradual migration roadmap

---

## Sources

### High Confidence (Official Docs, Standards)
- [Feature-Sliced Design Documentation](https://feature-sliced.design/docs)
- [Bulletproof-React GitHub](https://github.com/alan2207/bulletproof-react)
- [Webpack Module Federation Docs](https://webpack.js.org/concepts/module-federation/)
- [Vite Environment Variables](https://vitejs.dev/guide/env-and-mode)

### Medium-High Confidence (Industry Articles, Case Studies)
- [React Architecture Patterns 2025 (Bacancy)](https://www.bacancytechnology.com/blog/react-architecture-patterns-and-best-practices)
- [Feature-Sliced Design Tutorial (Medium)](https://serhiikoziy.medium.com/feature-sliced-design-architecture-in-react-with-typescript-447dc5e6a411)
- [Vertical Slice Architecture in React Native (Martin Piliar)](https://www.piliar.me/blog/vertical-slice-architecture-react-native/)
- [Turborepo vs Nx 2026 (DEV)](https://dev.to/dataformathub/turborepo-nx-and-lerna-the-truth-about-monorepo-tooling-in-2026-71)
- [Multi-Tenant CRM Architecture (Zestminds)](https://www.zestminds.com/blog/scalable-multi-tenant-saas-crm-architecture/)
- [DP360CRM Case Study (Zestminds)](https://www.zestminds.com/dp360-crm-case-study)

### Medium Confidence (Community Articles, WebSearch Verified)
- [Domain-Driven Design with React (CSS-Tricks)](https://css-tricks.com/domain-driven-design-with-react/)
- [Frontend Architecture 2025 Guide (Feature-Sliced Design Blog)](https://feature-sliced.design/blog/frontend-architecture-guide)
- [Micro Frontends Anti-Patterns (arXiv)](https://arxiv.org/html/2411.19472v1)
- [Feature Flags in React (Medium)](https://medium.com/@ignatovich.dm/implementing-feature-flags-in-react-a-comprehensive-guide-f85266265fb3)

---

**Research completed:** 2026-02-08
**Confidence:** HIGH for FSD/Bulletproof-React patterns, MEDIUM for micro-frontends complexity
**Valid until:** 2026-03-08 (30 days, stable ecosystem)
