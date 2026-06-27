/**
 * Migrate Parts Permissions
 *
 * This script adds granular parts permissions to existing roles.
 * It follows the principle of least privilege:
 *
 * | Action   | Purpose                              | Admin | Manager | User |
 * |----------|--------------------------------------|-------|---------|------|
 * | read     | View parts catalog                   |   ✓   |    ✓    |  ✓   |
 * | sell     | Create counter sales                 |   ✓   |    ✓    |  ✓   |
 * | create   | Add new parts to inventory           |   ✓   |    ✓    |      |
 * | update   | Edit part details                    |   ✓   |    ✓    |      |
 * | adjust   | Adjust stock levels                  |   ✓   |    ✓    |      |
 * | delete   | Remove parts from system             |   ✓   |         |      |
 * | transfer | Inter-branch transfers               |   ✓   |    ✓    |      |
 * | void     | Void/refund sales                    |   ✓   |    ✓    |      |
 *
 * Run with: node scripts/migrate-parts-permissions.cjs
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const PARTS_PERMISSIONS = {
  Admin: ['read', 'sell', 'create', 'update', 'adjust', 'delete', 'transfer', 'void'],
  Manager: ['read', 'sell', 'create', 'update', 'adjust', 'transfer', 'void'],
  User: ['read', 'sell'],
};

const VEHICLES_PERMISSIONS = {
  Admin: ['read', 'create', 'update', 'delete'],
  Manager: ['read', 'create', 'update'],
  User: ['read'],
};

async function migratePartsPermissions() {
  console.log('Starting parts permissions migration...\n');

  // Get all tenants
  const tenants = await prisma.tenant.findMany({
    select: { id: true, slug: true, name: true },
  });

  console.log(`Found ${tenants.length} tenant(s)\n`);

  let totalUpdated = 0;

  for (const tenant of tenants) {
    console.log(`\n=== Processing tenant: ${tenant.name} (${tenant.slug}) ===`);

    // Get system roles for this tenant (excluding Owner which has wildcard)
    const roles = await prisma.role.findMany({
      where: {
        tenantId: tenant.id,
        name: { in: ['Admin', 'Manager', 'User'] },
      },
    });

    for (const role of roles) {
      const partsPerms = PARTS_PERMISSIONS[role.name];
      const vehiclesPerms = VEHICLES_PERMISSIONS[role.name];

      if (!partsPerms) {
        console.log(`  Skipping ${role.name} - no parts permissions defined`);
        continue;
      }

      const currentPerms = (role.permissions || {});
      const currentParts = currentPerms.parts || [];
      const currentVehicles = currentPerms.vehicles || [];

      // Check if already has parts permissions
      const hasPartsPerms = currentParts.length > 0;
      const hasVehiclesPerms = currentVehicles.length > 0;

      if (hasPartsPerms && hasVehiclesPerms) {
        console.log(`  ${role.name}: Already has parts and vehicles permissions ✓`);
        continue;
      }

      // Merge permissions
      const updatedPerms = { ...currentPerms };

      if (!hasPartsPerms) {
        updatedPerms.parts = partsPerms;
        console.log(`  ${role.name}: Adding parts: [${partsPerms.join(', ')}]`);
      }

      if (!hasVehiclesPerms && vehiclesPerms) {
        updatedPerms.vehicles = vehiclesPerms;
        console.log(`  ${role.name}: Adding vehicles: [${vehiclesPerms.join(', ')}]`);
      }

      // Update the role
      await prisma.role.update({
        where: { id: role.id },
        data: { permissions: updatedPerms },
      });

      totalUpdated++;
      console.log(`  ${role.name}: Updated ✓`);
    }
  }

  console.log(`\n\nMigration completed! Updated ${totalUpdated} role(s).`);
}

async function verifyPermissions() {
  console.log('\n\n=== Verifying permissions ===\n');

  const roles = await prisma.role.findMany({
    where: { name: { in: ['Admin', 'Manager', 'User'] } },
    select: {
      name: true,
      permissions: true,
      tenant: { select: { name: true } },
    },
    take: 10,
  });

  for (const role of roles) {
    const perms = role.permissions || {};
    console.log(`${role.tenant.name} - ${role.name}:`);
    console.log(`  parts: [${(perms.parts || []).join(', ')}]`);
    console.log(`  vehicles: [${(perms.vehicles || []).join(', ')}]`);
  }
}

async function main() {
  try {
    await migratePartsPermissions();
    await verifyPermissions();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
