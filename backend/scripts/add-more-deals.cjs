/**
 * Add More Sample Deals
 *
 * Run: node backend/scripts/add-more-deals.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('💼 Adding more sample deals...\n');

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

  // Find admin user
  const adminUser = await prisma.tenantUser.findFirst({
    where: { tenantId: tenant.id },
    include: { user: true },
  });
  const userId = adminUser.userId;

  // Get pipeline and stages
  const pipeline = await prisma.pipeline.findFirst({
    where: { tenantId: tenant.id, isDefault: true },
    include: { stages: { orderBy: { order: 'asc' } } },
  });

  console.log(`📋 Pipeline stages:`);
  pipeline.stages.forEach((s, i) => {
    console.log(`   ${i}: ${s.name} (${s.probability}%)`);
  });
  console.log('');

  // Get available vehicles (in stock)
  const vehicles = await prisma.vehicle.findMany({
    where: { tenantId: tenant.id, deletedAt: null, status: 'IN_STOCK' },
    include: { branch: true },
  });

  console.log(`🚗 Available vehicles: ${vehicles.length}`);
  vehicles.forEach((v, i) => {
    console.log(`   ${i}: ${v.year} ${v.make} ${v.model} @ ${v.branch.name}`);
  });
  console.log('');

  // Get contacts
  const contacts = await prisma.contact.findMany({
    where: { tenantId: tenant.id },
    take: 12,
  });

  console.log(`👥 Available contacts: ${contacts.length}\n`);

  // Create deals at various stages
  const dealConfigs = [
    { vehicleIdx: 0, contactIdx: 2, stageIdx: 4, desc: 'Negotiating on the OMODA, wants a better deal' },
    { vehicleIdx: 1, contactIdx: 3, stageIdx: 3, desc: 'Has a trade-in, waiting for appraisal' },
    { vehicleIdx: 2, contactIdx: 4, stageIdx: 5, desc: 'Finance approved by Wesbank, preparing paperwork' },
    { vehicleIdx: 3, contactIdx: 5, stageIdx: 1, desc: 'Scheduled for test drive tomorrow' },
    { vehicleIdx: 4, contactIdx: 6, stageIdx: 6, desc: 'Signing contracts today' },
    { vehicleIdx: 5, contactIdx: 7, stageIdx: 2, desc: 'Liked the Jaecoo, discussing options' },
  ];

  for (const config of dealConfigs) {
    const vehicle = vehicles[config.vehicleIdx];
    const contact = contacts[config.contactIdx];
    const stage = pipeline.stages[config.stageIdx];

    if (!vehicle || !contact || !stage) {
      console.log(`   ⚠️  Skipping - missing vehicle ${config.vehicleIdx}, contact ${config.contactIdx}, or stage ${config.stageIdx}`);
      continue;
    }

    // Check if deal already exists
    const existing = await prisma.deal.findFirst({
      where: {
        tenantId: tenant.id,
        contactId: contact.id,
        vehicleId: vehicle.id,
      },
    });

    if (existing) {
      console.log(`   ⏭️  Deal exists for ${contact.firstName} + ${vehicle.make} ${vehicle.model}`);
      continue;
    }

    const dealName = `${vehicle.year} ${vehicle.make} ${vehicle.model} - ${contact.firstName} ${contact.lastName}`;

    await prisma.deal.create({
      data: {
        tenantId: tenant.id,
        name: dealName,
        value: vehicle.listPrice,
        stageId: stage.id,
        pipelineId: pipeline.id,
        contactId: contact.id,
        vehicleId: vehicle.id,
        branchId: vehicle.branchId,
        ownerId: userId,
        createdBy: userId,
        stageEnteredAt: new Date(),
        probability: stage.probability,
        description: config.desc,
      },
    });

    // Reserve the vehicle if past Lead stage
    if (config.stageIdx > 0) {
      await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: { status: 'RESERVED' },
      });
    }

    console.log(`   ✅ ${dealName} → ${stage.name}`);
  }

  // Summary
  const dealCount = await prisma.deal.count({ where: { tenantId: tenant.id } });
  const reservedCount = await prisma.vehicle.count({ where: { tenantId: tenant.id, status: 'RESERVED' } });

  console.log(`\n📊 Total deals: ${dealCount}`);
  console.log(`📊 Reserved vehicles: ${reservedCount}`);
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
