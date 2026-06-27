# Contributing to NSA-crm

This is a **client fork** of `zorah-crm-core`. The core repo (`/Users/nicholassandu/zorah-crm-core`, configured as the `upstream` remote) defines the rules — read `CONTRIBUTING.md` over there first.

Quick summary so you don't have to switch repos:

- **Shared changes go upstream first.** New fields on `Tenant`, `User`, `Contact`, `Deal`, `Quote`, `Conversation`, `Invoice`, generic helpers in `ai-services`/`storage`/`pdf`, bug fixes in shared modules — all of those land in `zorah-crm-core`, get committed there, and then we pull them in here via `git fetch upstream && git merge upstream/master`.
- **Inert relation back-references are exempt.** Adding `securityContractors SecurityContractor[]` or similar to `Tenant` is a navigation-only Prisma relation — it does not change the table schema, so it can live in this repo. These are marked with `// Security Module (NSA fork)` comments next to where they appear in shared models.
- **NSA-specific code lives in `modules/security-*` and `pages/security/`.** Vertical-only tables, services, routes, UI. The deletion sweep at the end of the demo build will remove unused inherited modules; everything under `security-*` is staying.

For the literal command recipe (including conflict resolution), see `.planning/UPSTREAM_WORKFLOW.md`.

---

## NSA-specific reminders

- **Don't call `/automotive/provisioning/setup` against the NSA tenant.** Core's provisioning service refuses to run unless `featureFlags.automotive.enabled === true`. NSA's flags don't have that key, so it would be rejected — but it would also be a confusing thing to attempt in the first place.
- **Tenant provisioning is `backend/scripts/provision-nsa-tenant.cjs`.** Idempotent. Run it after a fresh DB reset; it sets the branch, the Security Operations pipeline + stages, and the `tenant.settings.security` block.
- **Login**: `joseph@zorah.ai` / `Dealer2026!Access` — Owner role, full permissions. Seeded by `backend/scripts/seed-bootstrap.cjs`.
- **Local DB**: `postgresql://postgres:postgres@localhost:5432/zorah`. Migrations apply via `npx prisma migrate deploy` from `backend/`.

---

## Demo build context

The current goal is the two-workflow demo defined in `.planning/NSA_DEMO_BUILD.md`. Phase tracking and decisions are in there. If the file says we don't build something for the demo, we don't build it — production hardening comes after the deal is signed.

---

## Style and quality

Inherited from core: Prettier + ESLint pre-commit hooks via Husky + lint-staged. Don't `--no-verify` unless you have a stated reason. See `CLAUDE.md` for the codebase patterns (ESM with `.js` import extensions in backend, React Query + shadcn/ui in frontend, etc.).
