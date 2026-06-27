/**
 * Add Marketing & AI Permissions Migration Script
 *
 * This script adds the new permissions for:
 * - brands: Brand identity and AI marketing features
 * - campaigns: Email campaigns, templates, A/B testing
 * - promotions: Promotions management
 * - invoices: Invoice management
 * - conversations: Inbox conversations and folders
 *
 * Run with: node scripts/add-marketing-permissions.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// New permissions to add (matching /backend/src/constants/permissions.ts)
const NEW_PERMISSIONS = {
  Admin: {
    brands: ['read', 'create', 'update', 'delete'],
    campaigns: ['read', 'create', 'update', 'delete'],
    promotions: ['read', 'create', 'update', 'delete'],
    invoices: ['read', 'create', 'update', 'delete'],
    conversations: ['read', 'create', 'update', 'delete'],
  },

  Manager: {
    brands: ['read', 'create', 'update'],
    campaigns: ['read', 'create', 'update'],
    promotions: ['read', 'create', 'update'],
    invoices: ['read', 'create', 'update'],
    conversations: ['read', 'create', 'update'],
  },

  User: {
    brands: ['read'],
    campaigns: ['read'],
    promotions: ['read'],
    invoices: ['read'],
    conversations: ['read', 'create'],
  },
};

async function addMarketingPermissions() {
  console.log('Starting marketing permissions migration...\n');

  // Get all tenants
  const tenants = await prisma.tenant.findMany({
    select: { id: true, slug: true, name: true }
  });

  console.log(`Found ${tenants.length} tenant(s)\n`);

  let totalUpdated = 0;

  for (const tenant of tenants) {
    console.log(`\n=== Processing tenant: ${tenant.name} (${tenant.slug}) ===`);

    // Get all system roles for this tenant (except Owner who has wildcard)
    const roles = await prisma.role.findMany({
      where: {
        tenantId: tenant.id,
        name: { in: ['Admin', 'Manager', 'User'] }
      }
    });

    for (const role of roles) {
      const newPerms = NEW_PERMISSIONS[role.name];
      if (!newPerms) {
        console.log(`  Skipping ${role.name} - no new permissions defined`);
        continue;
      }

      const currentPerms = role.permissions || {};
      let updated = false;

      // Add each new permission if not already present
      for (const [resource, actions] of Object.entries(newPerms)) {
        if (!currentPerms[resource]) {
          currentPerms[resource] = actions;
          console.log(`  ${role.name}: Adding ${resource}: [${actions.join(', ')}]`);
          updated = true;
        } else {
          // Merge with existing, adding any missing actions
          const existingActions = new Set(currentPerms[resource]);
          const newActions = actions.filter(a => !existingActions.has(a));
          if (newActions.length > 0) {
            currentPerms[resource] = [...currentPerms[resource], ...newActions];
            console.log(`  ${role.name}: Merging ${resource}: added [${newActions.join(', ')}]`);
            updated = true;
          }
        }
      }

      if (updated) {
        await prisma.role.update({
          where: { id: role.id },
          data: { permissions: currentPerms }
        });
        console.log(`  ${role.name}: Updated ✓`);
        totalUpdated++;
      } else {
        console.log(`  ${role.name}: Already has all permissions ✓`);
      }
    }
  }

  console.log(`\n\nMigration completed! Updated ${totalUpdated} role(s).`);
}

async function main() {
  try {
    await addMarketingPermissions();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
