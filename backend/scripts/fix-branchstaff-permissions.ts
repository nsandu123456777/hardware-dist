/**
 * Fix branchStaff permissions on Admin/Manager roles
 *
 * Run with: npx tsx scripts/fix-branchstaff-permissions.ts
 */

import { prisma } from '../src/config/database.js'

async function fix() {
  const roles = await prisma.role.findMany({
    where: { name: { in: ['Admin', 'Manager'] } }
  })

  console.log('Found', roles.length, 'Admin/Manager roles to check')

  for (const role of roles) {
    const perms = (role.permissions || {}) as Record<string, string[]>
    if (!perms.branchStaff || !perms.branchStaff.includes('create')) {
      perms.branchStaff = ['read', 'create', 'update', 'delete']
      await prisma.role.update({
        where: { id: role.id },
        data: { permissions: perms }
      })
      console.log('Fixed role:', role.name, '- id:', role.id)
    } else {
      console.log('Role already has branchStaff:', role.name, '- id:', role.id)
    }
  }
  console.log('\nDone! Try adding staff again.')
  process.exit(0)
}

fix().catch(console.error)
