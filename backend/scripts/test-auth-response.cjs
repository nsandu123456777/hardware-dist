/**
 * Test Auth Response for Branch Users
 *
 * Run: node backend/scripts/test-auth-response.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('=== AUTH RESPONSE SIMULATION ===\n');

  // Find automotive tenant
  const tenant = await prisma.tenant.findFirst({
    where: {
      featureFlags: {
        path: ['automotive', 'enabled'],
        equals: true,
      },
    },
  });

  // Get test users
  const testEmails = [
    'single.branch@sigma.test',
    'branch.manager@sigma.test',
    'corporate.user@sigma.test',
    'joseph@zorah.ai',
  ];

  for (const email of testEmails) {
    const user = await prisma.user.findFirst({
      where: { email },
    });

    if (!user) {
      console.log(`User ${email} not found\n`);
      continue;
    }

    // Get tenant membership
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { userId: user.id, tenantId: tenant.id },
      include: { role: true },
    });

    if (!tenantUser) {
      console.log(`User ${email} not in tenant\n`);
      continue;
    }

    // Load branch assignments (this is what auth.service.ts does)
    const branchAssignments = await prisma.branchStaff.findMany({
      where: {
        userId: user.id,
        branch: { tenantId: tenant.id, deletedAt: null },
      },
      select: {
        branchId: true,
        isPrimary: true,
        branch: { select: { name: true } },
      },
    });

    // Build branch info
    const branchIds = branchAssignments.map((a) => a.branchId);
    const primaryAssignment = branchAssignments.find((a) => a.isPrimary);
    const primaryBranchId = primaryAssignment ? primaryAssignment.branchId : null;

    console.log(`User: ${email}`);
    console.log(`  isOwner: ${tenantUser.isOwner}`);
    console.log(`  isCorporate: ${tenantUser.isCorporate}`);
    console.log(`  branchIds: [${branchIds.length} branch(es)]`);
    console.log(`  primaryBranchId: ${primaryBranchId || 'null'}`);
    if (branchAssignments.length > 0) {
      console.log(`  branches:`);
      for (const a of branchAssignments) {
        console.log(`    - ${a.branch.name} ${a.isPrimary ? '(PRIMARY)' : ''}`);
      }
    }

    // Determine what sidebar would show
    const automotiveEnabled = true;
    const shouldShowBranchContext =
      automotiveEnabled && !tenantUser.isCorporate && !tenantUser.isOwner && primaryBranchId;

    console.log(`  ---`);
    console.log(`  shouldShowBranchContext: ${shouldShowBranchContext}`);
    if (shouldShowBranchContext) {
      console.log(`  Sidebar shows: "${primaryAssignment.branch.name}"`);
    } else {
      console.log(`  Sidebar shows: "${tenant.name}" (workspace)`);
    }
    console.log('');
  }

  console.log('Done!');
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
