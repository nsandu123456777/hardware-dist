# CI/CD & Deterministic Quality Systems

A comprehensive guide to making Zorah CRM's development pipeline robust, deterministic, and enterprise-ready.

**Last Updated**: February 2025
**Project Version**: 0.1.0 (Pre-launch)
**Development Stage**: Solo developer → preparing for team scale

---

## Table of Contents

1. [Philosophy: Deterministic vs Probabilistic](#philosophy-deterministic-vs-probabilistic)
2. [Project Context](#project-context)
3. [Branching Strategy](#branching-strategy)
4. [CI Pipeline Architecture](#ci-pipeline-architecture)
5. [Quality Gates](#quality-gates)
6. [Security Scanning](#security-scanning)
7. [Implementation Status](#implementation-status)
8. [Scale Later (When Team Grows)](#scale-later-when-team-grows)
9. [Quick Reference](#quick-reference)

---

## Philosophy: Deterministic vs Probabilistic

### The Problem with Probabilistic Systems

Traditional AI coding tools operate probabilistically:
- Same input can produce different outputs
- 66% of developers spend more time debugging AI code than writing manually
- "Almost right, but not quite" affects 45% of developers

### The Deterministic Advantage

Deterministic systems provide:
- **Identical outputs for identical inputs** - no variability
- **Complete auditability** - every decision is traceable
- **Regulatory compliance** - meets NIST AI RMF standards
- **Developer trust** - consistent, predictable behavior

### Hybrid Approach

The optimal strategy combines:
```
┌─────────────────────────────────────────────────────────────┐
│                    HYBRID ARCHITECTURE                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   PROBABILISTIC (Creative)     DETERMINISTIC (Execution)   │
│   ├─ AI code suggestions       ├─ ESLint rules             │
│   ├─ Architecture exploration  ├─ Prettier formatting      │
│   └─ Problem solving           ├─ TypeScript compiler      │
│                                ├─ Zod validation           │
│                                ├─ Test assertions          │
│                                └─ Security scanning        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Project Context

### What is Zorah CRM?

Zorah CRM is a **multi-tenant SaaS platform optimized for automotive dealerships**. It's not a generic CRM with automotive add-ons—automotive is the core domain.

### Module Landscape

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         ZORAH CRM MODULES                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  AUTOMOTIVE CORE (Domain-Specific)          GENERIC CRM (Foundation)   │
│  ├─ Vehicles (inventory, media)             ├─ Contacts                │
│  ├─ Test Drives (scheduling, booking)       ├─ Companies               │
│  ├─ Quotes (PDF builder, templates)         ├─ Deals (pipeline)        │
│  ├─ Invoices (generation, public view)      ├─ Activities (tasks)      │
│  ├─ Trade-ins (valuation)                   ├─ Inbox (messaging)       │
│  ├─ Parts (catalog, invoicing)              ├─ Email campaigns         │
│  ├─ Branches (multi-location)               ├─ Sequences               │
│  ├─ Finance applications                    └─ Dashboard               │
│  └─ Branch staff management                                            │
│                                                                         │
│  COMMUNICATION                              SYSTEM                      │
│  ├─ Chatwoot integration                    ├─ Auth (JWT, RBAC)        │
│  ├─ WhatsApp, SMS, Email, Telegram          ├─ Multi-tenancy           │
│  ├─ Direct messages                         ├─ Custom fields           │
│  ├─ Team channels                           ├─ Brand hub               │
│  └─ Notifications                           └─ Integrations            │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Current Development Reality

| Aspect | Current State |
|--------|---------------|
| Team size | Solo developer |
| Version | 0.1.0 (pre-launch) |
| Branching | Single branch (main) |
| Deployment | Manual |
| Clients | Pre-launch, preparing for first dealerships |

---

## Branching Strategy

### Recommended: Lightweight Trunk-Based Development

Given your project's context (solo developer, 42+ modules, rapid iteration needed), a **simplified trunk-based** approach is optimal:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    BRANCHING STRATEGY FOR ZORAH CRM                      │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   main (always deployable)                                              │
│   ════════════════════════════════════════════════════════════════════ │
│     │         │              │                    │                     │
│     │         │              │                    │                     │
│     ▼         ▼              ▼                    ▼                     │
│   Quick    feature/      feature/            hotfix/                   │
│   fixes    quote-pdf     test-drive-         critical-                 │
│   direct   -mobile       notifications       auth-fix                  │
│   to main                                                               │
│                                                                         │
│   WHEN TO USE EACH:                                                    │
│   ───────────────────────────────────────────────────────────────────  │
│   Direct to main:     Feature branches:      Hotfix branches:          │
│   • Single-file fix   • Multi-day work       • Production bug          │
│   • Typo correction   • Risky changes        • Security issue          │
│   • Config tweak      • New module           • Data integrity          │
│   • Small refactor    • Major refactor       • Urgent client fix       │
│                       • Might abandon                                   │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Branch Naming Convention

| Type | Pattern | Example |
|------|---------|---------|
| Feature | `feature/<module>-<description>` | `feature/quotes-mobile-pdf` |
| Bugfix | `fix/<module>-<description>` | `fix/test-drive-timezone` |
| Hotfix | `hotfix/<description>` | `hotfix/auth-token-expiry` |
| Refactor | `refactor/<scope>` | `refactor/inbox-components` |
| Experiment | `experiment/<description>` | `experiment/ai-copilot` |

### Module-Based Branching (When Needed)

For large features spanning multiple modules:

```
feature/quote-system-v2
├── Touches: quotes, quote-templates, invoices, email
├── Duration: 1-2 weeks
├── Risk: High (affects client-facing PDFs)
└── Strategy: Feature branch with incremental PRs
```

### Why NOT GitFlow?

GitFlow (with develop, release branches) adds overhead that doesn't benefit solo development:

| GitFlow | Trunk-Based (Recommended) |
|---------|---------------------------|
| develop → release → main | main only |
| Multiple long-lived branches | Short-lived feature branches |
| Complex merge ceremonies | Simple PR → merge |
| Better for large teams | Better for solo/small teams |

### Branch Protection (Recommended Settings)

Configure in GitHub → Settings → Branches → Add rule for `main`:

```
┌─────────────────────────────────────────────────────────────┐
│              BRANCH PROTECTION FOR main                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  [x] Require status checks to pass before merging           │
│      Select checks:                                         │
│      • backend-lint                                         │
│      • backend-test                                         │
│      • frontend-lint                                        │
│      • frontend-test                                        │
│      • ci-success                                           │
│                                                             │
│  [ ] Require pull request reviews  (skip for solo)         │
│                                                             │
│  [x] Do not allow bypassing the above settings             │
│      EXCEPT: Add yourself as allowed actor                  │
│      (allows direct push for quick fixes)                   │
│                                                             │
│  [ ] Require linear history  (optional, cleaner git log)   │
│                                                             │
│  [x] Restrict deletions                                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

This gives you:
- **CI must pass** before any merge (deterministic gate)
- **Direct push allowed** for you (flexibility for quick fixes)
- **Protection** against accidental force-push or deletion

---

## CI Pipeline Architecture

### Pipeline Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         CI PIPELINE STAGES                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  STAGE 1: Quality Gates (Fast Feedback - ~2-3 min)                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐        │
│  │  Backend Lint   │  │ Frontend Lint   │  │ Security Audit  │        │
│  │  ├─ ESLint      │  │ ├─ ESLint       │  │ ├─ npm audit    │        │
│  │  ├─ TypeScript  │  │ ├─ Prettier     │  │ └─ CodeQL       │        │
│  │  └─ Build       │  │ ├─ TypeScript   │  │    (weekly)     │        │
│  └────────┬────────┘  │ └─ Build        │  └─────────────────┘        │
│           │           └────────┬────────┘                              │
│           ▼                    ▼                                        │
│  STAGE 2: Tests (Parallel - ~5-10 min)                                 │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐        │
│  │  Backend Tests  │  │ Frontend Tests  │  │ Migration Check │        │
│  │  ├─ Unit        │  │ ├─ Unit         │  │ ├─ Apply        │        │
│  │  ├─ Integration │  │ ├─ Component    │  │ └─ Rollback     │        │
│  │  └─ Coverage    │  │ └─ Coverage     │  └─────────────────┘        │
│  └────────┬────────┘  └────────┬────────┘                              │
│           │                    │                                        │
│           ▼                    ▼                                        │
│  STAGE 3: Final Gate                                                   │
│  ┌─────────────────────────────────────────────────────────────┐      │
│  │                     CI Success Check                         │      │
│  │  All required jobs must pass before merge is allowed         │      │
│  └─────────────────────────────────────────────────────────────┘      │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Job Dependencies

```yaml
backend-lint    ──► backend-test    ──┐
                                      │
frontend-lint   ──► frontend-test   ──┼──► ci-success
                                      │
security-audit  ──────────────────────┤
                                      │
backend-migration-check ──────────────┘
```

### Workflow Files

| File | Purpose | Trigger |
|------|---------|---------|
| `.github/workflows/test.yml` | Main CI pipeline | Push/PR to main |
| `.github/workflows/codeql.yml` | Security scanning | Push to main, weekly |

---

## Quality Gates

### Gate 1: Linting (Deterministic Style Enforcement)

**What it catches**: Code style violations, unused variables, hook rule violations

**Backend checks**:
```bash
npm run lint        # ESLint with TypeScript parser
npm run typecheck   # tsc --noEmit
npm run build       # Full TypeScript compilation
```

**Frontend checks**:
```bash
npm run lint          # ESLint with React rules
npm run format:check  # Prettier verification
npm run typecheck     # tsc --noEmit
npm run build         # Vite production build
```

### Gate 2: Testing

**Coverage Thresholds** (in vitest.config.ts):

| Metric | Backend | Frontend |
|--------|---------|----------|
| Lines | 70% | 60% |
| Functions | 70% | 60% |
| Branches | 70% | 60% |
| Statements | 70% | 60% |

### Gate 3: Security Audit

```bash
npm audit --audit-level=high
```

**Status**: Advisory (doesn't block merge) - many vulnerabilities are in dev dependencies or don't apply to your usage.

### Gate 4: Migration Verification

Ensures:
1. Migrations apply to fresh database
2. Rollback scripts exist (`down.sql`)

---

## Security Scanning

### CodeQL (Static Application Security Testing)

**Status**: DISABLED - Requires GitHub Advanced Security (paid feature for private repos)

**What it would do**: Analyze code for security vulnerabilities (SQL injection, XSS, etc.)

**To enable later**:
- Make repo public, OR
- Upgrade to GitHub Enterprise with Advanced Security
- Rename `.github/workflows/codeql.yml.disabled` to `.github/workflows/codeql.yml`

### Dependabot (Dependency Vulnerability Scanning)

**What it does**: Automatically creates PRs to update vulnerable dependencies.

**Configuration**: `.github/dependabot.yml`

```yaml
# Scans:
# - /frontend (npm) - weekly
# - /backend (npm) - weekly
# - /mobile (npm) - weekly
# - GitHub Actions - weekly
```

### npm audit

**What it does**: Checks package-lock.json against known vulnerability database.

**Runs**: Every CI pipeline (advisory mode)

---

## Implementation Status

### ✅ Implemented (Working Now)

| Item | File/Location | Status |
|------|---------------|--------|
| CI Pipeline with lint/build | `.github/workflows/test.yml` | Active |
| Dependabot config | `.github/dependabot.yml` | Active |
| PR template | `.github/pull_request_template.md` | Active |
| CODEOWNERS | `.github/CODEOWNERS` | Active |
| Security audit in CI | `test.yml` → `security-audit` job | Active |
| Concurrency control | `test.yml` → cancels outdated runs | Active |
| This documentation | `docs/CI_CD_DETERMINISTIC_SYSTEMS.md` | Active |

### ❌ Not Available (Private Repo + Free Tier)

| Item | Reason | Alternative |
|------|--------|-------------|
| CodeQL | Requires GitHub Advanced Security (paid) | Use `npm audit`, manual security review |

### ⏳ Needs Manual Setup (One-Time)

| Item | Action Required | Priority |
|------|-----------------|----------|
| Branch protection rules | GitHub Settings → Branches → Add rule | High |
| Enable CodeQL | GitHub Settings → Security → Code scanning | High |
| Review Dependabot PRs | Merge PRs as they come in | Medium |

### Branch Protection Setup Steps

1. Go to GitHub repo → **Settings** → **Branches**
2. Click **Add branch protection rule**
3. Branch name pattern: `main`
4. Check these options:
   - [x] Require status checks to pass before merging
   - [x] Require branches to be up to date before merging
   - Select required checks: `backend-lint`, `backend-test`, `frontend-lint`, `frontend-test`, `ci-success`
5. Under "Allow specified actors to bypass":
   - Add your GitHub username
6. Check:
   - [x] Do not allow deletions
7. Click **Create**

---

## Scale Later (When Team Grows)

These items add value when you have multiple developers, but add overhead for solo development.

### When You Have 2-3 Developers

| Item | Why Wait | Implementation |
|------|----------|----------------|
| **Required PR reviews** | No one to review solo | Branch protection → Require approvals |
| **CODEOWNERS enforcement** | Only you own everything | Branch protection → Require CODEOWNERS review |
| **Conventional commits** | Overkill for solo | Add commitlint + husky |
| **Pre-commit hooks (Husky)** | CI catches everything anyway | `npm install -D husky lint-staged` |

### When You Have 5+ Developers

| Item | Why Wait | Implementation |
|------|----------|----------------|
| **develop branch** | Adds merge overhead | Create `develop`, update branch protection |
| **Release branches** | No release cadence yet | `release/v1.x` branches |
| **Staging environment** | Cost + complexity | Separate deployment target |
| **E2E tests (Playwright)** | Time investment | See E2E section below |
| **Visual regression tests** | UI stability not critical yet | Chromatic or Percy |

### When You Have Paying Clients

| Item | Why Wait | Implementation |
|------|----------|----------------|
| **CD pipeline** | No automated deploy yet | `.github/workflows/deploy.yml` |
| **Deployment approvals** | No staging environment | GitHub Environments |
| **Rollback automation** | Manual rollback is fine for now | Deployment scripts |
| **SLO tracking** | No SLAs yet | Prometheus + Grafana |
| **On-call rotation** | Just you | PagerDuty or Opsgenie |

### Pre-Commit Hooks (Optional Enhancement)

If you want faster local feedback:

```bash
# Install
npm install -D husky lint-staged

# Initialize
npx husky init

# Configure .husky/pre-commit
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"
npx lint-staged
```

```json
// package.json (root)
{
  "lint-staged": {
    "frontend/src/**/*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "backend/src/**/*.ts": ["eslint --fix"]
  }
}
```

### E2E Testing Setup (Future)

When ready for E2E tests:

```bash
cd frontend
npm install -D @playwright/test
npx playwright install
```

Priority test scenarios for automotive CRM:
1. Public test drive booking flow
2. Quote creation → PDF generation → email send
3. Deal pipeline drag-and-drop
4. Contact search and filtering
5. Login → dashboard load

---

## Quick Reference

### Commands Cheat Sheet

```bash
# Local development checks (run before pushing)
cd frontend && npm run format && npm run lint:fix && npm run build
cd backend && npm run lint && npm run typecheck && npm run build

# Run all tests
cd frontend && npm run test:coverage
cd backend && npm run test:coverage

# Security check
cd frontend && npm audit --audit-level=high
cd backend && npm audit --audit-level=high
```

### CI Status Badges

Add to README.md:
```markdown
![CI](https://github.com/YOUR_USERNAME/zorah_crm/actions/workflows/test.yml/badge.svg)
![CodeQL](https://github.com/YOUR_USERNAME/zorah_crm/actions/workflows/codeql.yml/badge.svg)
```

### Troubleshooting

| Issue | Solution |
|-------|----------|
| CI fails but local passes | Run `npm ci` locally (not `npm install`) |
| Lint errors on CI only | Run `npm run format:check` locally first |
| Coverage below threshold | Check `vitest.config.ts` for excluded paths |
| Migration check fails | Add `down.sql` for new migrations |
| CodeQL not running | Enable in GitHub Settings → Security → Code scanning |
| Dependabot PRs failing | Check if dependencies have breaking changes |

### Git Workflow (Daily)

```bash
# Quick fix (direct to main)
git add .
git commit -m "fix: correct timezone in test drive booking"
git push origin main

# Feature work (branch)
git checkout -b feature/quotes-mobile-pdf
# ... work ...
git add .
git commit -m "feat: add mobile-responsive PDF layout"
git push origin feature/quotes-mobile-pdf
# Create PR in GitHub, wait for CI, merge
```

---

## Enforcement Level Summary

| System | Level | Meaning |
|--------|-------|---------|
| ESLint | 3 - CI enforced | PR blocked if violations |
| Prettier | 3 - CI enforced | PR blocked if unformatted |
| TypeScript | 3 - CI enforced | PR blocked if type errors |
| Build | 3 - CI enforced | PR blocked if build fails |
| Tests | 3 - CI enforced | PR blocked if tests fail |
| Coverage | 1 - Thresholds set | Reported but doesn't block |
| Security audit | 1 - Advisory | Reported but doesn't block |
| CodeQL | N/A | Disabled (requires paid GitHub Advanced Security) |
| Pre-commit hooks | 0 - Not installed | Available for later |

---

## References

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [GitHub Branch Protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches)
- [CodeQL Documentation](https://codeql.github.com/docs/)
- [Dependabot Configuration](https://docs.github.com/en/code-security/dependabot)
- [Trunk-Based Development](https://trunkbaseddevelopment.com/)
