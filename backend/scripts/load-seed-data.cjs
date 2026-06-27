/**
 * Load the demo data snapshot into the database referenced by DATABASE_URL.
 *
 * Intended for fresh-machine setup of the NSA demo:
 *   1. createdb $DB
 *   2. npx prisma migrate deploy
 *   3. node scripts/load-seed-data.cjs   ← this
 *   4. npm run dev → login as joseph@zorah.ai / Dealer2026!Access
 *
 * Reads prisma/seed-data.sql (a `pg_dump --data-only` snapshot of the live
 * NSA demo database, committed to the repo). Restores via the system `psql`
 * binary so COPY statements work — the JS pg driver can't speak the libpq
 * COPY protocol.
 *
 * DESTRUCTIVE WARNING: if the target tables already contain rows, COPY will
 * fail on primary-key conflicts. This script is for an empty database after
 * `prisma migrate deploy`. To re-seed an existing one, drop the database
 * and recreate first.
 */

const { spawnSync } = require('child_process')
const path = require('path')
require('dotenv').config()

const dbUrl = process.env.DATABASE_URL
if (!dbUrl) {
  console.error('Refusing to run: DATABASE_URL is not set. Copy .env.example to .env and fill it in.')
  process.exit(1)
}

const sqlFile = path.join(__dirname, '..', 'prisma', 'seed-data.sql')
console.log(`Loading demo data into ${dbUrl.replace(/:[^:@]+@/, ':***@')}`)
console.log(`Source: ${sqlFile}`)

const result = spawnSync(
  'psql',
  [dbUrl, '-v', 'ON_ERROR_STOP=1', '-q', '-f', sqlFile],
  { stdio: 'inherit' }
)

if (result.status !== 0) {
  console.error('\nLoad failed. Common causes:')
  console.error('  - target DB is not empty (drop & recreate, then re-run migrate + load)')
  console.error('  - migrations have not been applied (run `npx prisma migrate deploy` first)')
  console.error('  - `psql` binary not on PATH')
  process.exit(result.status ?? 1)
}

console.log('\nDemo data loaded. Login at http://localhost:5173 with joseph@zorah.ai / Dealer2026!Access')
