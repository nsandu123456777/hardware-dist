/**
 * Bootstrap seed — minimal data so login works.
 *
 * Creates: one Tenant ("NSA Security Consultants"), one Role (Owner with full perms),
 * one User (joseph@zorah.ai / Dealer2026!Access), one TenantUser linking them.
 *
 * Idempotent — re-running won't create duplicates.
 *
 * Run: node scripts/seed-bootstrap.cjs
 */

const bcrypt = require('bcrypt')
const { Pool } = require('pg')
require('dotenv').config()

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const TENANT_NAME = 'NSA Security Consultants'
const TENANT_SLUG = 'nsa-security'
const USER_EMAIL = 'joseph@zorah.ai'
const USER_PASSWORD = 'Dealer2026!Access'

async function main() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // 1. Tenant
    const tenantRes = await client.query(
      `INSERT INTO tenants (id, type, name, slug, is_active, settings, branding, feature_flags, created_at, updated_at)
       VALUES (gen_random_uuid(), 'client', $1, $2, true, '{}', '{}', '{}', NOW(), NOW())
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
       RETURNING id`,
      [TENANT_NAME, TENANT_SLUG]
    )
    const tenantId = tenantRes.rows[0].id
    console.log('tenant:', tenantId)

    // 2. Owner role — full permissions
    const roleRes = await client.query(
      `INSERT INTO roles (id, tenant_id, name, description, permissions, is_system, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, 'Owner', 'Full access', $2, false, NOW(), NOW())
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [tenantId, JSON.stringify({ '*': ['*'] })]
    )
    let roleId
    if (roleRes.rows.length) {
      roleId = roleRes.rows[0].id
    } else {
      const existing = await client.query(
        `SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Owner' LIMIT 1`,
        [tenantId]
      )
      roleId = existing.rows[0].id
    }
    console.log('role:', roleId)

    // 3. User
    const hash = await bcrypt.hash(USER_PASSWORD, 12)
    const userRes = await client.query(
      `INSERT INTO users (id, email, password_hash, first_name, last_name, is_active, preferences, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, 'Joseph', 'Owner', true, '{}', NOW(), NOW())
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = NOW()
       RETURNING id`,
      [USER_EMAIL, hash]
    )
    const userId = userRes.rows[0].id
    console.log('user:', userId)

    // 4. TenantUser
    await client.query(
      `INSERT INTO tenant_users (id, tenant_id, user_id, role_id, is_owner, is_corporate, settings, created_at)
       VALUES (gen_random_uuid(), $1, $2, $3, true, true, '{}', NOW())
       ON CONFLICT (tenant_id, user_id) DO NOTHING`,
      [tenantId, userId, roleId]
    )
    console.log('tenant_user: linked')

    await client.query('COMMIT')
    console.log('\nDONE')
    console.log('  email   :', USER_EMAIL)
    console.log('  password:', USER_PASSWORD)
    console.log('  tenant  :', TENANT_SLUG)
  } catch (e) {
    await client.query('ROLLBACK')
    console.error('ERR:', e.message)
    console.error(e)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

main()
