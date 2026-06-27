/**
 * Seed Sample Contacts and Deals for Group1 Auto
 *
 * Run: node backend/scripts/seed-contacts-deals.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Sample South African contacts
const SAMPLE_CONTACTS = [
  { firstName: 'Thabo', lastName: 'Mokoena', email: 'thabo.mokoena@gmail.com', phone: '+27 82 345 6789', city: 'Cape Town' },
  { firstName: 'Lerato', lastName: 'Ndlovu', email: 'lerato.ndlovu@outlook.com', phone: '+27 83 456 7890', city: 'Johannesburg' },
  { firstName: 'Pieter', lastName: 'van der Merwe', email: 'pieter.vdm@telkomsa.net', phone: '+27 72 567 8901', city: 'Stellenbosch' },
  { firstName: 'Nomvula', lastName: 'Dlamini', email: 'nomvula.d@gmail.com', phone: '+27 84 678 9012', city: 'Midrand' },
  { firstName: 'Johan', lastName: 'Botha', email: 'johan.botha@icloud.com', phone: '+27 71 789 0123', city: 'George' },
  { firstName: 'Ayanda', lastName: 'Zulu', email: 'ayanda.zulu@yahoo.com', phone: '+27 76 890 1234', city: 'Cape Town' },
  { firstName: 'Marlene', lastName: 'Fourie', email: 'marlene.fourie@gmail.com', phone: '+27 82 901 2345', city: 'Kuils River' },
  { firstName: 'Sipho', lastName: 'Mabaso', email: 'sipho.mabaso@vodamail.co.za', phone: '+27 83 012 3456', city: 'Johannesburg' },
  { firstName: 'Annelie', lastName: 'Pretorius', email: 'annelie.p@outlook.com', phone: '+27 72 123 4567', city: 'Midrand' },
  { firstName: 'Kagiso', lastName: 'Molefe', email: 'kagiso.m@gmail.com', phone: '+27 84 234 5678', city: 'Edenvale' },
  { firstName: 'Werner', lastName: 'Steyn', email: 'werner.steyn@webmail.co.za', phone: '+27 71 345 6789', city: 'Cape Town' },
  { firstName: 'Thandiwe', lastName: 'Nkosi', email: 'thandiwe.nkosi@gmail.com', phone: '+27 76 456 7890', city: 'George' },
];

// City to branch code mapping
const CITY_BRANCH_MAP = {
  'Cape Town': 'CPT',
  'Johannesburg': 'GLN',
  'Stellenbosch': 'STB',
  'Midrand': 'MDR',
  'George': 'GRG',
  'Kuils River': 'KLR',
  'Edenvale': 'EDV',
};

async function main() {
  console.log('👥 Seeding Sample Contacts and Deals...\n');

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

  // Find admin user
  const adminUser = await prisma.tenantUser.findFirst({
    where: { tenantId: tenant.id },
    include: { user: true },
  });
  const userId = adminUser.userId;

  // Get branches
  const branches = await prisma.branch.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });
  const branchByCode = new Map(branches.map(b => [b.code, b]));

  // Get automotive pipeline
  const pipeline = await prisma.pipeline.findFirst({
    where: { tenantId: tenant.id, isDefault: true },
    include: { stages: { orderBy: { order: 'asc' } } },
  });

  if (!pipeline) {
    console.error('❌ No default pipeline found.');
    process.exit(1);
  }

  console.log(`📋 Using pipeline: ${pipeline.name} (${pipeline.stages.length} stages)\n`);

  // Get vehicles for deals
  const vehicles = await prisma.vehicle.findMany({
    where: { tenantId: tenant.id, deletedAt: null, status: 'IN_STOCK' },
    take: 8,
  });

  console.log('👥 Creating contacts...\n');

  const createdContacts = [];
  for (const contactData of SAMPLE_CONTACTS) {
    // Check if contact already exists
    const existing = await prisma.contact.findFirst({
      where: { tenantId: tenant.id, email: contactData.email },
    });

    if (existing) {
      console.log(`   ⏭️  Skipping: ${contactData.firstName} ${contactData.lastName} (exists)`);
      createdContacts.push(existing);
      continue;
    }

    const branchCode = CITY_BRANCH_MAP[contactData.city] || 'CPT';
    const branch = branchByCode.get(branchCode);

    const contact = await prisma.contact.create({
      data: {
        tenantId: tenant.id,
        firstName: contactData.firstName,
        lastName: contactData.lastName,
        email: contactData.email,
        phone: contactData.phone,
        city: contactData.city,
        country: 'South Africa',
        source: 'Website',
        primaryBranchId: branch?.id,
        createdBy: userId,
        ownerId: userId,
      },
    });
    createdContacts.push(contact);
    console.log(`   ✅ Created: ${contact.firstName} ${contact.lastName} (${contactData.city})`);
  }

  // Create some sample deals
  console.log('\n💼 Creating deals...\n');

  const dealData = [
    { contactIndex: 0, vehicleIndex: 0, stageIndex: 2, notes: 'Interested in the OMODA C5, came in for test drive' },
    { contactIndex: 1, vehicleIndex: 8, stageIndex: 1, notes: 'Looking for a bakkie for business' },
    { contactIndex: 3, vehicleIndex: 9, stageIndex: 3, notes: 'Trading in old Fortuner, needs finance approval' },
    { contactIndex: 4, vehicleIndex: 17, stageIndex: 4, notes: 'Cash buyer, ready to sign' },
    { contactIndex: 5, vehicleIndex: 1, stageIndex: 0, notes: 'New lead from website enquiry' },
    { contactIndex: 7, vehicleIndex: 15, stageIndex: 5, notes: 'Finance approved, scheduling delivery' },
  ];

  for (const deal of dealData) {
    const contact = createdContacts[deal.contactIndex];
    const vehicle = vehicles[deal.vehicleIndex];
    const stage = pipeline.stages[Math.min(deal.stageIndex, pipeline.stages.length - 1)];

    if (!contact || !vehicle || !stage) {
      console.log(`   ⚠️  Skipping deal - missing data`);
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
      console.log(`   ⏭️  Skipping deal for ${contact.firstName} (exists)`);
      continue;
    }

    const dealName = `${vehicle.year} ${vehicle.make} ${vehicle.model} - ${contact.firstName} ${contact.lastName}`;

    const createdDeal = await prisma.deal.create({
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
        description: deal.notes,
      },
    });

    // If deal is past "Lead" stage, reserve the vehicle
    if (deal.stageIndex > 0) {
      await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: { status: 'RESERVED' },
      });
    }

    console.log(`   ✅ Created: ${dealName} (${stage.name})`);
  }

  // Summary
  console.log('\n📊 Summary:\n');

  const contactCount = await prisma.contact.count({
    where: { tenantId: tenant.id },
  });
  const dealCount = await prisma.deal.count({
    where: { tenantId: tenant.id },
  });
  const reservedCount = await prisma.vehicle.count({
    where: { tenantId: tenant.id, status: 'RESERVED' },
  });

  console.log(`   Contacts: ${contactCount}`);
  console.log(`   Deals: ${dealCount}`);
  console.log(`   Reserved Vehicles: ${reservedCount}`);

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
