# Upstream Workflow Recipe

How to ship schema/logic changes between `zorah-crm-core` (the shared core) and `NSA-crm` (this client fork). Recipe, not essay.

**Setup state** (verify once per machine):
```
git -C /Users/nicholassandu/NSA-crm remote -v
# upstream  /Users/nicholassandu/zorah-crm-core  (fetch)
# upstream  /Users/nicholassandu/zorah-crm-core  (push)
```
If `upstream` is missing: `git -C /Users/nicholassandu/NSA-crm remote add upstream /Users/nicholassandu/zorah-crm-core`.

---

## 1. Making an upstream change in core

Use this when adding a new field/enum/index to a shared model, adding a generic helper to a shared module, fixing a bug in shared code, or anything else from the "Goes in core" column of core's `CONTRIBUTING.md`.

```bash
# Edit in core
cd /Users/nicholassandu/zorah-crm-core/backend
# ... edit prisma/schema.prisma or src/...

# Sanity-check
npx prisma format
npx prisma validate
# Heads-up: the FIRST time you run `prisma format` after the fork was
# created, expect a 500-700 line whitespace-only diff (column alignment).
# That's a one-time tax — subsequent runs are no-ops. Commit it bundled
# with the semantic change; future schema commits will be clean.

# Generate migration WITHOUT applying (core is a library — never apply to its DB)
# If Prisma's shadow DB is unreachable (Supabase paused, etc.), use migrate diff:
git show HEAD:backend/prisma/schema.prisma > /tmp/core_schema_head.prisma
npx prisma migrate diff \
  --from-schema /tmp/core_schema_head.prisma \
  --to-schema   ./prisma/schema.prisma \
  --script > /tmp/diff.sql

# Verify the SQL is generic (no tenant/client-specific values)
cat /tmp/diff.sql

# Create migration directory using current UTC timestamp
TS=$(date -u +'%Y%m%d%H%M%S')
mkdir -p backend/prisma/migrations/${TS}_<short_name>
cp /tmp/diff.sql backend/prisma/migrations/${TS}_<short_name>/migration.sql

# Commit
cd /Users/nicholassandu/zorah-crm-core
git add backend/prisma/schema.prisma backend/prisma/migrations/${TS}_*
git commit -m "feat(<scope>): <description>"
```

**Why `migrate diff` not `migrate dev --create-only`:** the latter needs a live shadow DB to compare against, which fails when core's remote DB is unreachable. `migrate diff --from-schema --to-schema` works with nothing but the two files.

---

## 2. Pulling upstream into a client repo

Use this whenever core has new commits the client needs.

```bash
cd /Users/nicholassandu/NSA-crm
git fetch upstream
git log --oneline HEAD..upstream/master      # preview what's coming
git merge upstream/master                    # normal merge after the first time

# First-ever merge only — repos started as separately-bootstrapped forks:
# git merge upstream/master --allow-unrelated-histories
```

Resolve any conflicts (see §3), then:

```bash
# Apply any new migrations against the client's local DB
cd backend
npx prisma migrate status      # should show "Database schema is up to date" or list pending migrations
npx prisma migrate deploy      # applies pending migrations

# Verify the new column/table arrived
PGPASSWORD=postgres psql -h localhost -U postgres -d zorah \
  -c "SELECT column_name, udt_name FROM information_schema.columns WHERE table_name='<table>' AND column_name='<column>';"
```

---

## 3. Resolving common conflicts

### Package name renames (`backend/package.json`, `frontend/package.json`, etc.)

Each fork renames packages to `<fork>-backend` / `<fork>-frontend`. The first merge always conflicts on these.

```bash
git checkout --ours backend/package.json frontend/package.json mobile/package.json package.json
git checkout --ours backend/package-lock.json frontend/package-lock.json
git add backend/package.json frontend/package.json mobile/package.json package.json \
        backend/package-lock.json frontend/package-lock.json
```

After the first merge these stop conflicting because the histories share commits going forward.

### `prisma/schema.prisma`

If the client fork has its own additions (Security Module banner) and upstream added something to a shared model (e.g. `Contact.contactType`), git usually auto-merges cleanly because the additions are in different parts of the file.

If git produces conflict markers:
- For lines inside core model definitions (Contact, Tenant, …): take **upstream's** version. Client-specific back-references go in client-only commits.
- For lines inside the `// ============ Security Module ============` banner: take **ours**.

After resolving:
```bash
cd backend
npx prisma validate
git add prisma/schema.prisma
```

### Shared service files (modules/automotive/, modules/ai-services/, …)

Take **upstream's** version unless the client has intentional overrides. Client behavior overrides belong in `modules/security-*` or new files, not in patches to core files.

```bash
git checkout --theirs backend/src/modules/<file>
git add backend/src/modules/<file>
```

### Migration directories

Both sides may have generated new migration directories. They merge cleanly because directory names are timestamped — different timestamps, different paths, no conflict. If two migrations from the same minute do collide, rename one (append `_a`/`_b`) and continue.

---

## 4. First instance worked example (May 2026)

Core added `Contact.contactType` + `ContactType` enum to support verticals like NSA classifying people without a parallel table. Migration: `20260518135056_add_contact_type`.

NSA merged with `--allow-unrelated-histories` (one-time tax), resolved 6 package-name conflicts in favor of NSA's renames, kept upstream's schema and provisioning-guard additions, then applied the migration with `prisma migrate deploy`.

Next NSA-only commit added the `ContractorProfile` model with `contactId String @unique` FK to `Contact`, plus the `// Security Module (NSA fork)` back-references on `Tenant`, `User`, `Contact`, `Deal`, `Conversation`, `Quote`. Migration `20260518141316_add_security_module` applied against NSA's local Postgres only.

This recipe is what made that work in ~10 minutes including conflict resolution.

---

## 5. When to switch to GitHub remotes

While `upstream` is a local file path, only this machine can pull. Switch to GitHub when:

- A second developer joins
- CI needs to pull from core
- Production deploys need to fetch core

When that happens:
```bash
# In core
gh repo create zorah-crm-core --private --source=. --remote=origin --push

# In NSA
git -C /Users/nicholassandu/NSA-crm remote set-url upstream https://github.com/<org>/zorah-crm-core.git
git -C /Users/nicholassandu/NSA-crm fetch upstream
```

Rest of the recipe stays identical.
