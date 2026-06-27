# NSA-crm Backend

Fastify + Prisma backend for the NSA Security Consultants CRM (forked
from `zorah-crm-core`).

## Demo-ready setup (NSA)

If you just want to run the demo on a fresh machine, this is the whole flow:

```bash
# in repo root
cd backend
cp .env.example .env                 # then edit: fill DATABASE_URL, DIRECT_URL,
                                     #            JWT_SECRET, ENCRYPTION_SECRET
npm install
createdb zorah                       # or psql -c "CREATE DATABASE zorah;"
npx prisma generate
npx prisma migrate deploy            # apply schema
npm run db:seed-demo                 # load the committed snapshot
npm run dev                          # backend on :4002

# in another terminal
cd ../frontend
cp .env.example .env                 # then edit: VITE_API_URL=http://localhost:4002
npm install
npm run dev                          # frontend on :5173
```

Then open <http://localhost:5173> and log in as
`joseph@zorah.ai` / `Dealer2026!Access`.

The `db:seed-demo` step restores `prisma/seed-data.sql` — a `pg_dump
--data-only` snapshot of the live NSA demo database, committed to the
repo. It populates the NSA tenant, Joseph's user, 20 contractors with
their assignments, 8 active jobs (including the engineered Thabo overlap
flagged as override), pipeline stages, and all related demo data. Safe
to re-run only on an empty database — drop & recreate `zorah` first if
you want to reset.

## Original generic-clone setup

Fresh-clone steps to get a local dev server running:

1. **Configure environment**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and fill in at minimum:

   - `DATABASE_URL` — Postgres connection string (transaction-pool mode).
     Local default: `postgresql://postgres:postgres@localhost:5432/zorah`
   - `DIRECT_URL` — Direct (non-pooled) Postgres connection. Used by
     `prisma migrate`. For local Postgres this is usually the same URL
     as `DATABASE_URL`.
   - `JWT_SECRET`, `ENCRYPTION_SECRET` — any strong random strings for dev.
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` —
     placeholder values are fine for local dev; the env validator only
     checks they exist.

   See `.env.example` for the full list and inline docs.

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Generate the Prisma client**

   ```bash
   npx prisma generate
   ```

4. **Apply migrations**

   ```bash
   npx prisma migrate deploy
   ```

   For a fresh local Postgres you may want `npx prisma migrate dev`
   instead, which also creates the database and runs the seed.

5. **Start the dev server**

   ```bash
   npm run dev
   ```

   The server listens on the port set by `PORT` in `.env` (default
   `4002`). Health check at `GET /ready` should return
   `{"status":"ready","checks":{"database":"ok","redis":"ok"}}`.

## Common scripts

| Command | What it does |
|---|---|
| `npm run dev` | Hot-reload dev server via `tsx watch` |
| `npm run build` | TypeScript compile to `dist/` |
| `npm run start` | Run the compiled build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest run (integration tests use Testcontainers Postgres — Docker required) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier write |

## Project layout

- `src/modules/<feature>/` — feature modules (routes, controller, service, schema)
- `src/modules/deal-stage/` — NSA-specific stage transition orchestrator (Phase 8.1)
- `src/modules/security-*/` — NSA-specific security verticals (Phase 8.x)
- `prisma/schema.prisma` — single Prisma schema for both inherited (zorah-crm-core)
  and NSA-fork models; the NSA additions are fenced by the
  `// ============ Security Module ============` banner

See `/CLAUDE.md` at the repo root for upstream-merge workflow and fork conventions.
