/**
 * Fix Branches and Redistribute Vehicles
 *
 * Run: node backend/scripts/fix-branches-and-vehicles.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Real Group1 Auto branches
const GROUP1_BRANCHES = [
  {
    name: 'Group1 Auto Cape Town',
    code: 'CPT',
    city: 'Cape Town',
    province: 'Western Cape',
    address: 'N1 City Mall, Goodwood',
    phone: '021 595 5000',
    email: 'capetown@group1auto.co.za',
    brands: ['Nissan', 'Renault', 'Mahindra', 'Chery', 'OMODA', 'JAECOO'],
  },
  {
    name: 'Group1 Auto Kuils River',
    code: 'KLR',
    city: 'Kuils River',
    province: 'Western Cape',
    address: 'Van Riebeeck Road, Kuils River',
    phone: '021 903 5000',
    email: 'kuilsriver@group1auto.co.za',
    brands: ['Nissan', 'Renault', 'Mitsubishi'],
  },
  {
    name: 'Group1 Auto Stellenbosch',
    code: 'STB',
    city: 'Stellenbosch',
    province: 'Western Cape',
    address: 'Dorp Street, Stellenbosch',
    phone: '021 883 3000',
    email: 'stellenbosch@group1auto.co.za',
    brands: ['Nissan', 'Mahindra', 'Renault'],
  },
  {
    name: 'Group1 Auto George',
    code: 'GRG',
    city: 'George',
    province: 'Western Cape',
    address: 'York Street, George',
    phone: '044 874 5000',
    email: 'george@group1auto.co.za',
    brands: ['Nissan', 'Renault', 'Mahindra'],
  },
  {
    name: 'Group1 Auto Midrand',
    code: 'MDR',
    city: 'Midrand',
    province: 'Gauteng',
    address: 'New Road, Midrand',
    phone: '011 318 5000',
    email: 'midrand@group1auto.co.za',
    brands: ['Nissan', 'Renault', 'Mahindra', 'JAC', 'Foton', 'Volkswagen', 'Mazda'],
  },
  {
    name: 'Group1 Auto The Glen',
    code: 'GLN',
    city: 'Johannesburg',
    province: 'Gauteng',
    address: 'The Glen Shopping Centre, Glenvista',
    phone: '011 432 5000',
    email: 'theglen@group1auto.co.za',
    brands: ['Nissan', 'Renault', 'JAC', 'Ford'],
  },
  {
    name: 'Group1 Auto Edenvale',
    code: 'EDV',
    city: 'Edenvale',
    province: 'Gauteng',
    address: 'Van Riebeeck Avenue, Edenvale',
    phone: '011 452 5000',
    email: 'edenvale@group1auto.co.za',
    brands: ['Nissan', 'JAC', 'BAIC'],
  },
];

// Vehicle to branch mapping based on stock numbers
const VEHICLE_BRANCH_MAP = {
  // Cape Town vehicles (1488-*)
  '1488-40GOUCPO085166': 'CPT',
  '1488-20GONIP127130': 'CPT',
  '1488-32GO4PROT144514': 'CPT',
  '1488-40GOUCPO612115': 'CPT',
  '1488-22GOUCP936832': 'CPT',
  '1488-22GOUCP063900': 'CPT',
  '1488-22GOMHLDA75492': 'CPT',
  '1488-22GOMHLDB93702': 'CPT',
  // Midrand vehicles (55GO*)
  '55GOS6T017097': 'MDR',
  '55GOUMHE77521': 'MDR',
  '55GOUMA702919': 'MDR',
  '55GOURE078309': 'MDR',
  '55GOUVW184161': 'MDR',
  '55GOUVW030136': 'MDR',
  // The Glen vehicles (1491-*)
  '1491-50GOULCOD86903': 'GLN',
  '1491-50GOULCO099278': 'GLN',
  // Edenvale vehicles (49GO*)
  '49GOJ2R307248': 'EDV',
  // George vehicles
  'GRG-NIS-001': 'GRG',
  'GRG-NIS-002': 'GRG',
  // Stellenbosch vehicles
  'STB-REN-001': 'STB',
  'STB-MAH-001': 'STB',
  // Kuils River vehicles
  'KLR-MIT-001': 'KLR',
  'KLR-NIS-001': 'KLR',
};

async function main() {
  console.log('🔧 Fixing Branches and Redistributing Vehicles...\n');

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

  // Find a user for createdBy
  const adminUser = await prisma.tenantUser.findFirst({
    where: { tenantId: tenant.id },
    include: { user: true },
  });
  const userId = adminUser.userId;

  // Get all existing branches
  const existingBranches = await prisma.branch.findMany({
    where: { tenantId: tenant.id },
    orderBy: { createdAt: 'asc' },
  });

  console.log('📋 Current branches:');
  for (const b of existingBranches) {
    console.log(`   ${b.code.padEnd(8)} | ${b.name}`);
  }
  console.log('');

  // Create a map of existing branches by code
  const existingByCode = new Map(existingBranches.map(b => [b.code, b]));
  const branchMap = new Map();

  // First, create all the Group1 branches that don't exist
  console.log('✨ Creating/Updating Group1 Auto branches...\n');

  for (const branchData of GROUP1_BRANCHES) {
    let branch = existingByCode.get(branchData.code);

    if (branch) {
      // Update existing branch
      branch = await prisma.branch.update({
        where: { id: branch.id },
        data: {
          name: branchData.name,
          city: branchData.city,
          province: branchData.province,
          address: branchData.address,
          phone: branchData.phone,
          email: branchData.email,
          brands: branchData.brands,
          deletedAt: null, // Restore if deleted
        },
      });
      console.log(`   ✏️  Updated: ${branch.name} (${branch.code})`);
    } else {
      // Create new branch
      branch = await prisma.branch.create({
        data: {
          tenantId: tenant.id,
          name: branchData.name,
          code: branchData.code,
          city: branchData.city,
          province: branchData.province,
          address: branchData.address,
          phone: branchData.phone,
          email: branchData.email,
          brands: branchData.brands,
          createdBy: userId,
        },
      });
      console.log(`   ✅ Created: ${branch.name} (${branch.code})`);
    }
    branchMap.set(branchData.code, branch);
  }

  // Soft-delete non-Group1 branches (except CORP)
  console.log('\n🗑️  Cleaning up old branches...');
  const group1Codes = GROUP1_BRANCHES.map(b => b.code);
  for (const branch of existingBranches) {
    if (!group1Codes.includes(branch.code) && branch.code !== 'CORP') {
      // Move any vehicles from this branch to Cape Town first
      const cptBranch = branchMap.get('CPT');
      if (cptBranch) {
        await prisma.vehicle.updateMany({
          where: { branchId: branch.id },
          data: { branchId: cptBranch.id },
        });
      }
      // Now soft-delete the branch
      await prisma.branch.update({
        where: { id: branch.id },
        data: { deletedAt: new Date() },
      });
      console.log(`   🗑️  Soft-deleted: ${branch.name} (${branch.code})`);
    }
  }

  // Assign current user to all branches (if not already assigned)
  console.log('\n👤 Ensuring user has access to all branches...');
  for (const [code, branch] of branchMap) {
    const existing = await prisma.branchStaff.findUnique({
      where: {
        branchId_userId: {
          branchId: branch.id,
          userId: userId,
        },
      },
    });
    if (!existing) {
      await prisma.branchStaff.create({
        data: {
          branchId: branch.id,
          userId: userId,
          isPrimary: code === 'CPT', // Cape Town as primary
          branchRole: 'MANAGER',
          assignedBy: userId,
        },
      });
      console.log(`   ✅ Assigned to: ${branch.name}`);
    }
  }

  // Now redistribute vehicles to correct branches
  console.log('\n🚗 Redistributing vehicles across branches...\n');

  const vehicles = await prisma.vehicle.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  let movedCount = 0;
  for (const vehicle of vehicles) {
    const targetBranchCode = VEHICLE_BRANCH_MAP[vehicle.stockNumber];
    if (targetBranchCode) {
      const targetBranch = branchMap.get(targetBranchCode);
      if (targetBranch && vehicle.branchId !== targetBranch.id) {
        await prisma.vehicle.update({
          where: { id: vehicle.id },
          data: { branchId: targetBranch.id },
        });
        console.log(`   📍 ${vehicle.year} ${vehicle.make} ${vehicle.model} → ${targetBranch.name}`);
        movedCount++;
      }
    }
  }
  console.log(`\n   Moved ${movedCount} vehicles`);

  // Final summary
  console.log('\n📊 Final Summary:\n');

  const finalBranches = await prisma.branch.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
    orderBy: { name: 'asc' },
  });

  let totalVehicles = 0;
  for (const branch of finalBranches) {
    const vehicleCount = await prisma.vehicle.count({
      where: { branchId: branch.id, deletedAt: null },
    });
    console.log(`   ${branch.name.padEnd(30)} ${vehicleCount} vehicles`);
    totalVehicles += vehicleCount;
  }
  console.log(`   ${'─'.repeat(45)}`);
  console.log(`   ${'TOTAL'.padEnd(30)} ${totalVehicles} vehicles`);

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
