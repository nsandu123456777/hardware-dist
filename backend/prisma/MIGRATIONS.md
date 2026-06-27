# Prisma Migrations Guide

## Overview

This project uses Prisma for database schema management with PostgreSQL (Supabase).

## Migration Structure

```
prisma/
├── schema.prisma           # Source of truth for database schema
├── migrations/
│   ├── 0_init/             # Baseline migration (full schema snapshot)
│   ├── YYYYMMDD_name/      # Incremental migrations
│   └── migration_lock.toml # Provider lock file
└── migrations_archive/     # Historical migrations (reference only)
```

## Migration History

### Baseline Consolidation (2026-01-30)

The migration history was consolidated from 73 incremental migrations into a single `0_init` baseline. This was necessary to resolve shadow database validation issues caused by migration drift.

**What happened:**
1. Original migrations (20251226 - 20260130) were archived to `migrations_archive/`
2. A new `0_init/migration.sql` was generated from the current database state
3. The `_prisma_migrations` table was updated to reflect the new baseline

**Why this was done:**
- Shadow database validation was failing due to historical migration issues
- Some migrations referenced tables/columns that no longer existed
- Consolidation provides a clean starting point for future migrations

## Creating New Migrations

### Standard Workflow

```bash
# 1. Make changes to schema.prisma

# 2. Create migration
npx prisma migrate dev --name descriptive_name

# 3. Review generated SQL in migrations/YYYYMMDD_descriptive_name/migration.sql

# 4. Commit both schema.prisma and the migration folder
```

### Naming Conventions

Use descriptive names with prefixes:
- `add_` - Adding new tables/columns
- `update_` - Modifying existing structures
- `remove_` - Removing tables/columns
- `fix_` - Fixing issues

Examples:
- `20260201_add_user_preferences`
- `20260202_update_contact_indexes`
- `20260203_fix_missing_fk_constraints`

## Deployment

### Production Deployment

```bash
# Apply pending migrations (non-interactive)
npx prisma migrate deploy
```

### New Environment Setup

```bash
# 1. Set DATABASE_URL in .env

# 2. Apply all migrations
npx prisma migrate deploy

# 3. Generate Prisma client
npx prisma generate
```

## Troubleshooting

### Schema Drift

Check for drift between schema.prisma and database:

```bash
npx prisma migrate diff \
  --from-schema-datamodel prisma/schema.prisma \
  --to-schema-datasource prisma/schema.prisma
```

If drift is detected, create a migration to fix it.

### Shadow Database Issues

If shadow database validation fails:

1. Check migration SQL for errors
2. Ensure all referenced tables/columns exist
3. Consider creating a new baseline if issues are severe

### Relation Changes After db pull

`prisma db pull` only pulls physical columns, not Prisma relations. If you run `db pull`, you may need to manually re-add:

- `@relation` directives
- Back-references (e.g., `posts Post[]` on User model)
- Implicit many-to-many relations

## Archived Migrations

The `migrations_archive/` folder contains historical migrations for reference. These are NOT executed by Prisma and exist only for documentation purposes.

**Do not:**
- Move files from archive back to migrations/
- Delete the archive (useful for understanding schema evolution)

**Do:**
- Reference archive when understanding historical changes
- Keep archive in version control

## Commands Reference

| Command | Purpose |
|---------|---------|
| `npx prisma migrate dev` | Create and apply migration (dev) |
| `npx prisma migrate deploy` | Apply pending migrations (prod) |
| `npx prisma migrate status` | Check migration status |
| `npx prisma migrate diff` | Compare schema to database |
| `npx prisma db pull` | Pull schema from database |
| `npx prisma db push` | Push schema to database (no migration) |
| `npx prisma validate` | Validate schema.prisma |
| `npx prisma generate` | Regenerate Prisma client |

## Important Notes

1. **Never edit applied migrations** - Create a new migration instead
2. **Always commit migrations** - Schema and migrations should be in sync in git
3. **Test migrations locally** - Use `migrate dev` before deploying
4. **Back up before major changes** - Especially for production databases
