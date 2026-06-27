/**
 * Fix Test User Branch Assignments
 *
 * Reassigns test users to the new Group1 branches (single branch per user)
 * after the branch data migration.
 *
 * Run: node backend/scripts/fix-test-user-branches.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🔧 Fixing Test User Branch Assignments...\n');

  // Find the automotive tenant
  const tenant = await prisma.tenant.findFirst({
    where: {
      featureFlags: {
        path: ['automotive', 'enabled'],
        equals: true,
      },
    },
  });

  if (!tenant) {
    console.error('❌ No automotive tenant found.');
    process.exit(1);
  }

  console.log(`📍 Found automotive tenant: ${tenant.name}\n`);

  // Get available branches
  const branches = await prisma.branch.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
    orderBy: { name: 'asc' },
  });

  console.log('📋 Available branches:');
  const branchByCode = new Map();
  for (const branch of branches) {
    console.log(`   ${branch.code.padEnd(5)} - ${branch.name}`);
    branchByCode.set(branch.code, branch);
  }
  console.log('');

  // Get all tenant users (test users)
  const tenantUsers = await prisma.tenantUser.findMany({
    where: { tenantId: tenant.id },
    include: { user: true },
  });

  // Get the admin user for assignedBy
  const adminUser = tenantUsers.find((tu) => tu.isOwner);
  if (!adminUser) {
    console.error('❌ No admin user found.');
    process.exit(1);
  }

  // Define branch assignments for test users
  // Format: { email_pattern: { branchCode, role, isCorporate } }
  const assignments = {
    'corporate.user@sigma.test': { branchCode: null, role: null, isCorporate: true },
    'branch.manager@sigma.test': { branchCode: 'CPT', role: 'MANAGER', isCorporate: false },
    'single.branch@sigma.test': { branchCode: 'MDR', role: 'SALES_REP', isCorporate: false },
    'multi.branch@sigma.test': { branchCode: 'GLN', role: 'SALES_REP', isCorporate: false }, // Now single branch
    'no.branch@sigma.test': { branchCode: null, role: null, isCorporate: false }, // No assignment
  };

  console.log('👥 Processing test users...\n');

  for (const tu of tenantUsers) {
    const email = tu.user.email;
    const config = assignments[email];

    if (!config) {
      console.log(`   ⏭️  Skipping ${email} (not a test user)`);
      continue;
    }

    console.log(`   Processing: ${email}`);

    // First, remove any existing branch assignments for this user in this tenant
    const existingAssignments = await prisma.branchStaff.findMany({
      where: {
        userId: tu.userId,
        branch: { tenantId: tenant.id },
      },
    });

    if (existingAssignments.length > 0) {
      await prisma.branchStaff.deleteMany({
        where: {
          userId: tu.userId,
          branch: { tenantId: tenant.id },
        },
      });
      console.log(`      🗑️  Removed ${existingAssignments.length} old branch assignment(s)`);
    }

    // Update isCorporate flag on TenantUser
    if (tu.isCorporate !== config.isCorporate) {
      await prisma.tenantUser.update({
        where: { id: tu.id },
        data: { isCorporate: config.isCorporate },
      });
      console.log(`      ✏️  Set isCorporate = ${config.isCorporate}`);
    }

    // Create new branch assignment if specified
    if (config.branchCode) {
      const branch = branchByCode.get(config.branchCode);
      if (!branch) {
        console.log(`      ⚠️  Branch ${config.branchCode} not found, skipping assignment`);
        continue;
      }

      await prisma.branchStaff.create({
        data: {
          branchId: branch.id,
          userId: tu.userId,
          isPrimary: true, // Single branch is always primary
          branchRole: config.role,
          assignedBy: adminUser.userId,
        },
      });
      console.log(`      ✅ Assigned to ${branch.name} as ${config.role}`);
    } else if (config.isCorporate) {
      console.log(`      ✅ Corporate user (no branch assignment needed)`);
    } else {
      console.log(`      ⚠️  No branch assigned (testing unassigned state)`);
    }
  }

  // Final summary
  console.log('\n📊 Final Summary:\n');

  const finalUsers = await prisma.tenantUser.findMany({
    where: { tenantId: tenant.id },
    include: { user: true },
  });

  for (const tu of finalUsers) {
    const branchStaff = await prisma.branchStaff.findMany({
      where: {
        userId: tu.userId,
        branch: { tenantId: tenant.id, deletedAt: null },
      },
      include: { branch: true },
    });

    const branchList = branchStaff.length > 0
      ? branchStaff.map((bs) => `${bs.branch.name} (${bs.branchRole})`).join(', ')
      : tu.isCorporate
        ? 'CORPORATE (all branches)'
        : 'None';

    console.log(`   ${tu.user.email.padEnd(35)} → ${branchList}`);
  }

  console.log('\n✅ Done!');
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
