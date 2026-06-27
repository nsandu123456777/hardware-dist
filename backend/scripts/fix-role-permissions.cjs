/**
 * Fix Role Permissions Migration Script
 *
 * Problem: Existing tenant roles in the database were created before
 * the DEFAULT_ROLE_PERMISSIONS were updated to include settings:read
 * for Manager and User roles. This causes custom fields fetch to fail
 * with 403/500 errors.
 *
 * Solution: Update existing roles to include the missing permissions
 * by merging with the current DEFAULT_ROLE_PERMISSIONS.
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Current default permissions (synced with /backend/src/constants/permissions.ts)
const DEFAULT_ROLE_PERMISSIONS = {
  Owner: { '*': ['*'] },

  Admin: {
    contacts: ['read', 'create', 'update', 'delete', 'import', 'export'],
    companies: ['read', 'create', 'update', 'delete', 'import', 'export'],
    deals: ['read', 'create', 'update', 'delete', 'export'],
    activities: ['read', 'create', 'update', 'delete'],
    products: ['read', 'create', 'update', 'delete'],
    quotes: ['read', 'create', 'update', 'delete'],
    sequences: ['read', 'create', 'update', 'delete'],
    automations: ['read', 'create', 'update', 'delete'],
    knowledge: ['read', 'create', 'update', 'delete'],
    agents: ['read', 'create', 'update', 'delete'],
    calls: ['read', 'create', 'update', 'delete'],
    inbox: ['read', 'create', 'update', 'delete'],
    reports: ['read'],
    data: ['read', 'create', 'update', 'delete'],
    users: ['read', 'create', 'update', 'delete', 'invite'],
    roles: ['read', 'create', 'update', 'delete'],
    settings: ['read', 'update'],
    api: ['read', 'manage'],
    branches: ['read', 'create', 'update', 'delete'],
    branchStaff: ['read', 'create', 'update', 'delete'],
  },

  Manager: {
    contacts: ['read', 'create', 'update', 'delete', 'export'],
    companies: ['read', 'create', 'update', 'delete'],
    deals: ['read', 'create', 'update', 'delete'],
    activities: ['read', 'create', 'update', 'delete'],
    products: ['read'],
    quotes: ['read', 'create', 'update'],
    sequences: ['read', 'create', 'update'],
    automations: ['read'],
    knowledge: ['read', 'create'],
    agents: ['read'],
    calls: ['read', 'create', 'update'],
    inbox: ['read', 'create', 'update'],
    reports: ['read'],
    data: ['read', 'create', 'update'],
    users: ['read'],
    settings: ['read'],
    branches: ['read', 'create', 'update'],
    branchStaff: ['read', 'create', 'update', 'delete'],
  },

  User: {
    contacts: ['read', 'create', 'update'],
    companies: ['read', 'create', 'update'],
    deals: ['read', 'create', 'update'],
    activities: ['read', 'create', 'update', 'delete'],
    products: ['read'],
    quotes: ['read', 'create', 'update'],
    sequences: ['read'],
    calls: ['read', 'create'],
    inbox: ['read', 'create'],
    reports: ['read'],
    data: ['read', 'create', 'update'],
    branches: ['read'],
    branchStaff: ['read'],
    settings: ['read'], // Added: Required for custom fields
  },
};

async function fixRolePermissions() {
  console.log('Starting role permissions fix...\n');

  // Get all tenants
  const tenants = await prisma.tenant.findMany({
    select: { id: true, slug: true, name: true }
  });

  console.log(`Found ${tenants.length} tenant(s)\n`);

  for (const tenant of tenants) {
    console.log(`\n=== Processing tenant: ${tenant.name} (${tenant.slug}) ===`);

    // Get all system roles for this tenant
    const roles = await prisma.role.findMany({
      where: {
        tenantId: tenant.id,
        name: { in: ['Owner', 'Admin', 'Manager', 'User'] }
      }
    });

    for (const role of roles) {
      const defaultPerms = DEFAULT_ROLE_PERMISSIONS[role.name];
      if (!defaultPerms) {
        console.log(`  Skipping ${role.name} - no default permissions defined`);
        continue;
      }

      const currentPerms = role.permissions || {};

      // Check if settings permission exists
      const hasSettings = currentPerms.settings && Array.isArray(currentPerms.settings);
      const hasSettingsRead = hasSettings && currentPerms.settings.includes('read');

      if (hasSettingsRead) {
        console.log(`  ${role.name}: Already has settings:read ✓`);
        continue;
      }

      // Merge: keep existing permissions but add missing defaults
      const updatedPerms = { ...currentPerms };

      // Add settings permission if missing
      if (defaultPerms.settings) {
        if (!updatedPerms.settings) {
          updatedPerms.settings = defaultPerms.settings;
          console.log(`  ${role.name}: Adding settings: [${defaultPerms.settings.join(', ')}]`);
        } else {
          // Merge with existing
          const merged = [...new Set([...updatedPerms.settings, ...defaultPerms.settings])];
          updatedPerms.settings = merged;
          console.log(`  ${role.name}: Merging settings: [${merged.join(', ')}]`);
        }
      }

      // Update the role
      await prisma.role.update({
        where: { id: role.id },
        data: { permissions: updatedPerms }
      });

      console.log(`  ${role.name}: Updated ✓`);
    }
  }

  console.log('\n\nRole permissions fix completed!');
}

async function main() {
  try {
    await fixRolePermissions();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
