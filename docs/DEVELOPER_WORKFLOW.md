# Developer Workflow Guide

A practical guide for developers working on Zorah CRM.

---

## Quick Start

### Before You Start Working

```bash
# Make sure you're on latest main
git checkout main
git pull origin main

# Create a feature branch
git checkout -b feature/your-feature-name
```

### Before You Push

```bash
# Frontend checks
cd frontend
npm run format      # Fix formatting
npm run lint:fix    # Fix lint issues
npm run build       # Verify build works

# Backend checks
cd ../backend
npm run typecheck   # Check TypeScript
npm run build       # Verify build works
```

### Push and Create PR

```bash
git add .
git commit -m "feat: description of your changes"
git push origin feature/your-feature-name
# Then open a PR on GitHub
```

---

## Branch Rules

### You MUST Use Pull Requests

Direct pushes to `main` are blocked. All changes must go through a PR.

### Your PR Must Pass CI

Before you can merge, these checks must pass:

| Check | What It Does | How to Fix Locally |
|-------|--------------|-------------------|
| **Backend Lint** | TypeScript compilation | `cd backend && npm run typecheck` |
| **Backend Build** | Production build | `cd backend && npm run build` |
| **Backend Tests** | Unit + integration tests | `cd backend && npm run test` |
| **Frontend Lint** | ESLint rules | `cd frontend && npm run lint:fix` |
| **Frontend Format** | Prettier formatting | `cd frontend && npm run format` |
| **Frontend Build** | Vite production build | `cd frontend && npm run build` |
| **Frontend Tests** | Unit + component tests | `cd frontend && npm run test` |

### Your PR Needs Approval

One team member must approve your PR before you can merge.

---

## Daily Commands

### Starting Work

```bash
# Always start from latest main
git checkout main
git pull origin main
git checkout -b feature/what-im-working-on
```

### During Development

```bash
# Check your work compiles
cd frontend && npm run typecheck
cd backend && npm run typecheck

# Run tests for what you changed
npm run test -- --watch
```

### Before Committing

```bash
# Frontend
cd frontend
npm run format          # Auto-fix formatting
npm run lint:fix        # Auto-fix lint issues
npm run build           # Verify build works

# Backend
cd ../backend
npm run lint            # Check for issues
npm run typecheck       # Verify types
npm run build           # Verify build works
```

### Creating a PR

```bash
git add .
git commit -m "feat: add vehicle search filter"
git push origin feature/vehicle-search
```

Then go to GitHub and click "Create Pull Request".

---

## Commit Message Format

Use this format for commit messages:

```
<type>: <description>

[optional body]
```

### Types

| Type | When to Use |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `refactor` | Code change that doesn't fix bug or add feature |
| `style` | Formatting, missing semicolons, etc |
| `docs` | Documentation only |
| `test` | Adding tests |
| `chore` | Maintenance tasks |

### Examples

```bash
git commit -m "feat: add test drive SMS notifications"
git commit -m "fix: correct timezone in booking calendar"
git commit -m "refactor: extract quote PDF generator"
git commit -m "style: format inbox components"
```

---

## When CI Fails

### "Lint check failed"

```bash
# Frontend
cd frontend
npm run lint:fix    # Auto-fix what's possible
npm run lint        # See remaining issues

# Backend
cd backend
npm run lint        # See issues (no auto-fix yet)
```

### "Format check failed"

```bash
cd frontend
npm run format      # Auto-fix all formatting
```

### "TypeScript check failed"

```bash
# See the errors
npm run typecheck

# Common fixes:
# - Add missing types
# - Fix import paths
# - Handle null/undefined cases
```

### "Build failed"

```bash
npm run build       # See the error
# Usually same as TypeScript errors
```

### "Tests failed"

```bash
npm run test        # Run all tests
npm run test -- --watch  # Run in watch mode for debugging
```

---

## Security Checks

### npm audit

CI runs `npm audit` to check for vulnerable dependencies. This is **advisory only** - it won't block your PR, but you should review the output.

To check locally:

```bash
cd frontend && npm audit
cd backend && npm audit
```

To fix (if safe):

```bash
npm audit fix
```

---

## Code Review Checklist

When reviewing PRs, check:

- [ ] Code compiles without errors
- [ ] Tests pass
- [ ] No console.log statements (use console.warn/error if needed)
- [ ] TypeScript types are correct (no `any` unless necessary)
- [ ] Security: input validation, tenant isolation
- [ ] No hardcoded secrets or API keys

---

## Troubleshooting

### "npm ci failed" in CI

Your `package-lock.json` is out of sync with `package.json`.

```bash
rm package-lock.json
npm install
git add package-lock.json
git commit --amend --no-edit
git push --force
```

### "Branch is out of date"

Your branch is behind `main`. Update it:

```bash
git checkout main
git pull origin main
git checkout your-branch
git merge main
# Fix any conflicts
git push
```

Or use GitHub's "Update branch" button on the PR.

### "Required status checks are expected"

CI hasn't run yet, or is still running. Wait for it to complete.

### Can't push to main

That's intentional! Create a branch and PR instead:

```bash
git checkout -b fix/my-changes
git push origin fix/my-changes
# Create PR on GitHub
```

---

## Getting Help

- Check the [CI/CD Documentation](./CI_CD_DETERMINISTIC_SYSTEMS.md) for pipeline details
- Check [CLAUDE.md](../CLAUDE.md) for code patterns and conventions
- Ask in the team chat if stuck
