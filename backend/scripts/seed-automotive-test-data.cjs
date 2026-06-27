/**
 * Comprehensive Automotive Test Data Seeder
 *
 * Creates 100+ deals with realistic backdated data for testing reports
 *
 * Run: node backend/scripts/seed-automotive-test-data.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// South African first names
const FIRST_NAMES = [
  'Thabo', 'Lerato', 'Pieter', 'Nomvula', 'Johan', 'Ayanda', 'Marlene', 'Sipho',
  'Annelie', 'Kagiso', 'Werner', 'Thandiwe', 'Bongani', 'Michelle', 'Frikkie',
  'Ntombi', 'Andries', 'Palesa', 'Gerhard', 'Zanele', 'Kobus', 'Mpho', 'Riaan',
  'Lindiwe', 'Francois', 'Nontuthuzelo', 'Danie', 'Sibongile', 'Hennie', 'Keabetswe',
  'Willem', 'Thandeka', 'Petrus', 'Nokuthula', 'Marius', 'Dineo', 'Stephan', 'Bongi',
  'Andre', 'Precious', 'Charl', 'Nomusa', 'Jannie', 'Thandi', 'Cornel', 'Busisiwe',
  'Ernst', 'Kelebogile', 'Adriaan', 'Sindiswa'
];

const LAST_NAMES = [
  'Mokoena', 'Ndlovu', 'van der Merwe', 'Dlamini', 'Botha', 'Zulu', 'Fourie',
  'Mabaso', 'Pretorius', 'Molefe', 'Steyn', 'Nkosi', 'Venter', 'Mahlangu',
  'Nel', 'Khumalo', 'Coetzee', 'Sithole', 'Joubert', 'Mkhize', 'van Wyk',
  'Ngcobo', 'du Plessis', 'Zwane', 'Smit', 'Cele', 'Marais', 'Nzimande',
  'Jacobs', 'Radebe', 'Meyer', 'Mbeki', 'van Niekerk', 'Buthelezi', 'Booysen',
  'Motloung', 'de Beer', 'Shabalala', 'Louw', 'Tshabalala', 'Kruger', 'Maluleke',
  'Basson', 'Modise', 'Cilliers', 'Maseko', 'Grobler', 'Matlala', 'du Toit', 'Vilakazi'
];

const CITIES = [
  'Cape Town', 'Johannesburg', 'Stellenbosch', 'Midrand', 'George',
  'Kuils River', 'Edenvale', 'Somerset West', 'Paarl', 'Sandton',
  'Centurion', 'Pretoria', 'Durban', 'Port Elizabeth', 'Bloemfontein'
];

const EMAIL_DOMAINS = ['gmail.com', 'outlook.com', 'icloud.com', 'yahoo.com', 'vodamail.co.za', 'webmail.co.za', 'telkomsa.net'];

// Vehicle makes and models for variety
const VEHICLE_DATA = [
  { make: 'Toyota', model: 'Hilux', variants: ['2.4 GD-6 SRX', '2.8 GD-6 Legend', '2.4 GD-6 Raider'], minPrice: 450000, maxPrice: 750000 },
  { make: 'Toyota', model: 'Corolla', variants: ['1.8 XS', '2.0 XR', '1.8 Hybrid'], minPrice: 350000, maxPrice: 500000 },
  { make: 'Toyota', model: 'Fortuner', variants: ['2.4 GD-6', '2.8 GD-6 VX', '2.8 GD-6 Epic'], minPrice: 550000, maxPrice: 850000 },
  { make: 'Volkswagen', model: 'Polo', variants: ['1.0 TSI Life', '1.0 TSI Comfortline', 'GTI'], minPrice: 320000, maxPrice: 520000 },
  { make: 'Volkswagen', model: 'Tiguan', variants: ['1.4 TSI Life', '2.0 TSI Highline', 'R-Line'], minPrice: 500000, maxPrice: 800000 },
  { make: 'Ford', model: 'Ranger', variants: ['2.0 SiT XL', '2.0 BiT XLT', '3.0 V6 Wildtrak'], minPrice: 450000, maxPrice: 850000 },
  { make: 'Ford', model: 'Everest', variants: ['2.0 XLT', '3.0 V6 Limited', '2.0 Sport'], minPrice: 650000, maxPrice: 1100000 },
  { make: 'BMW', model: '3 Series', variants: ['318i', '320i M Sport', '330i'], minPrice: 550000, maxPrice: 900000 },
  { make: 'Mercedes-Benz', model: 'C-Class', variants: ['C180', 'C200 AMG Line', 'C300'], minPrice: 600000, maxPrice: 1000000 },
  { make: 'Hyundai', model: 'Tucson', variants: ['2.0 Premium', '2.0 Elite', '2.0 N Line'], minPrice: 450000, maxPrice: 650000 },
  { make: 'Nissan', model: 'Navara', variants: ['2.5 XE', '2.5 PRO-2X', '2.5 LE'], minPrice: 400000, maxPrice: 650000 },
  { make: 'Mazda', model: 'CX-5', variants: ['2.0 Active', '2.0 Dynamic', '2.5 Individual'], minPrice: 480000, maxPrice: 700000 },
  { make: 'Isuzu', model: 'D-Max', variants: ['1.9 LS', '3.0 X-Rider', '3.0 LSE'], minPrice: 420000, maxPrice: 680000 },
  { make: 'Audi', model: 'A4', variants: ['35 TFSI', '40 TFSI S Line', '45 TFSI'], minPrice: 550000, maxPrice: 850000 },
  { make: 'Kia', model: 'Sportage', variants: ['2.0 EX', '2.0 SX', 'GT-Line'], minPrice: 450000, maxPrice: 680000 },
];

const DEAL_NOTES = [
  'Customer is ready to proceed with financing',
  'Waiting for trade-in valuation',
  'Customer comparing with competitor offers',
  'Finance pre-approved, awaiting documents',
  'Test drive completed, very interested',
  'Negotiating on price',
  'Waiting for stock arrival',
  'Customer to return with spouse',
  'Corporate fleet inquiry',
  'Cash buyer, quick turnaround expected',
  'First-time buyer, needs guidance',
  'Repeat customer, loyal to brand',
  'Referred by existing customer',
  'Insurance claim replacement',
  'Business purchase for tax benefits',
];

// Helper functions
function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDate(daysBack) {
  const date = new Date();
  date.setDate(date.getDate() - randomInt(0, daysBack));
  date.setHours(randomInt(8, 18), randomInt(0, 59), 0, 0);
  return date;
}

function generatePhone() {
  const prefixes = ['27 82', '27 83', '27 84', '27 71', '27 72', '27 76', '27 79'];
  return `+${randomItem(prefixes)} ${randomInt(100, 999)} ${randomInt(1000, 9999)}`;
}

function generateEmail(firstName, lastName) {
  const domain = randomItem(EMAIL_DOMAINS);
  const styles = [
    `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/\s+/g, '')}@${domain}`,
    `${firstName.toLowerCase()}${lastName.charAt(0).toLowerCase()}@${domain}`,
    `${firstName.toLowerCase()}_${lastName.toLowerCase().replace(/\s+/g, '')}@${domain}`,
    `${firstName.charAt(0).toLowerCase()}${lastName.toLowerCase().replace(/\s+/g, '')}@${domain}`,
  ];
  return randomItem(styles);
}

async function main() {
  console.log('🚗 Seeding Comprehensive Automotive Test Data...\n');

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

  console.log(`📍 Tenant: ${tenant.name}\n`);

  // Find admin user
  const adminUser = await prisma.tenantUser.findFirst({
    where: { tenantId: tenant.id },
    include: { user: true },
  });

  if (!adminUser) {
    console.error('❌ No admin user found.');
    process.exit(1);
  }

  const userId = adminUser.userId;
  console.log(`👤 Using user: ${adminUser.user.email}\n`);

  // Get branches
  const branches = await prisma.branch.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  if (branches.length === 0) {
    console.error('❌ No branches found.');
    process.exit(1);
  }

  console.log(`🏢 Found ${branches.length} branches\n`);

  // Get or create automotive pipeline
  let pipeline = await prisma.pipeline.findFirst({
    where: { tenantId: tenant.id, isDefault: true },
    include: { stages: { orderBy: { order: 'asc' } } },
  });

  if (!pipeline) {
    console.log('📋 Creating automotive sales pipeline...\n');
    pipeline = await prisma.pipeline.create({
      data: {
        tenantId: tenant.id,
        name: 'Vehicle Sales',
        isDefault: true,
        stages: {
          create: [
            { name: 'New Lead', order: 0, color: '#94a3b8' },
            { name: 'Contacted', order: 1, color: '#60a5fa' },
            { name: 'Test Drive', order: 2, color: '#a78bfa' },
            { name: 'Negotiation', order: 3, color: '#f472b6' },
            { name: 'Finance', order: 4, color: '#fb923c' },
            { name: 'Won', order: 5, color: '#4ade80' },
            { name: 'Lost', order: 6, color: '#f87171' },
          ],
        },
      },
      include: { stages: { orderBy: { order: 'asc' } } },
    });
  }

  console.log(`📋 Pipeline: ${pipeline.name} (${pipeline.stages.length} stages)\n`);

  // Get existing vehicles
  const existingVehicles = await prisma.vehicle.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });
  console.log(`🚙 Found ${existingVehicles.length} existing vehicles\n`);

  // Create additional vehicles if needed
  const targetVehicles = 50;
  let vehiclesToCreate = Math.max(0, targetVehicles - existingVehicles.length);

  if (vehiclesToCreate > 0) {
    console.log(`🚙 Creating ${vehiclesToCreate} additional vehicles...\n`);

    for (let i = 0; i < vehiclesToCreate; i++) {
      const vehicleData = randomItem(VEHICLE_DATA);
      const variant = randomItem(vehicleData.variants);
      const year = randomInt(2020, 2024);
      const branch = randomItem(branches);
      const mileage = randomInt(5000, 80000);
      const price = randomInt(vehicleData.minPrice, vehicleData.maxPrice);
      const statusOptions = ['IN_STOCK', 'IN_STOCK', 'IN_STOCK', 'RESERVED', 'SOLD'];
      const status = randomItem(statusOptions);

      await prisma.vehicle.create({
        data: {
          tenantId: tenant.id,
          branchId: branch.id,
          stockNumber: `STK${String(10000 + i).slice(1)}`,
          make: vehicleData.make,
          model: vehicleData.model,
          variant: variant,
          year: year,
          mileage: mileage,
          mileageUnit: 'km',
          listPrice: price,
          costPrice: Math.round(price * 0.85),
          currency: 'ZAR',
          status: status,
          exteriorColor: randomItem(['White', 'Black', 'Silver', 'Grey', 'Blue', 'Red']),
          fuelType: randomItem(['PETROL', 'DIESEL']),
          transmission: randomItem(['AUTOMATIC', 'MANUAL']),
          createdBy: userId,
          createdAt: randomDate(180), // Vehicles added over last 6 months
        },
      });
    }
    console.log(`   ✅ Created ${vehiclesToCreate} vehicles\n`);
  }

  // Get all vehicles now
  const allVehicles = await prisma.vehicle.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  // Create contacts and deals
  const contactCount = 120;
  const dealCount = 150;

  console.log(`👥 Creating ${contactCount} contacts...\n`);

  const createdContacts = [];
  for (let i = 0; i < contactCount; i++) {
    const firstName = randomItem(FIRST_NAMES);
    const lastName = randomItem(LAST_NAMES);
    const email = generateEmail(firstName, lastName) + randomInt(1, 999);
    const city = randomItem(CITIES);

    const contact = await prisma.contact.create({
      data: {
        tenantId: tenant.id,
        firstName,
        lastName,
        email,
        phone: generatePhone(),
        city,
        lifecycleStage: randomItem(['lead', 'mql', 'sql', 'opportunity', 'customer']),
        source: randomItem(['Walk-in', 'Website', 'Referral', 'Phone Inquiry', 'Social Media']),
        ownerId: userId,
        createdBy: userId,
        createdAt: randomDate(365),
      },
    });
    createdContacts.push(contact);
  }
  console.log(`   ✅ Created ${contactCount} contacts\n`);

  // Create deals with backdated data
  console.log(`💰 Creating ${dealCount} deals with realistic distribution...\n`);

  const stages = pipeline.stages;
  // Find Won/Lost stages (may have different names)
  const wonStage = stages.find(s => s.name.toLowerCase().includes('won') || s.name.toLowerCase() === 'closed won' || s.name.toLowerCase() === 'sold');
  const lostStage = stages.find(s => s.name.toLowerCase().includes('lost') || s.name.toLowerCase() === 'closed lost');

  // Use last two stages as fallback for won/lost
  const finalWonStage = wonStage || stages[stages.length - 2];
  const finalLostStage = lostStage || stages[stages.length - 1];

  // Active stages are everything except the final two
  const activeStages = stages.filter(s => s.id !== finalWonStage?.id && s.id !== finalLostStage?.id);

  console.log(`   Won stage: ${finalWonStage?.name || 'N/A'}`);
  console.log(`   Lost stage: ${finalLostStage?.name || 'N/A'}`);
  console.log(`   Active stages: ${activeStages.map(s => s.name).join(', ')}\n`);

  let dealStats = {
    won: 0,
    lost: 0,
    active: 0,
    totalValue: 0,
  };

  for (let i = 0; i < dealCount; i++) {
    const contact = randomItem(createdContacts);
    const vehicle = randomItem(allVehicles);
    const branch = randomItem(branches);
    const createdDate = randomDate(365); // Deals over last year

    // Determine stage with realistic distribution
    // ~35% won, ~25% lost, ~40% active
    let stage;
    const rand = Math.random();
    if (rand < 0.35 && finalWonStage) {
      stage = finalWonStage;
      dealStats.won++;
    } else if (rand < 0.60 && finalLostStage) {
      stage = finalLostStage;
      dealStats.lost++;
    } else if (activeStages.length > 0) {
      stage = randomItem(activeStages);
      dealStats.active++;
    } else {
      stage = stages[0]; // Fallback to first stage
      dealStats.active++;
    }

    const value = vehicle.listPrice || randomInt(300000, 800000);
    dealStats.totalValue += value;

    // Set close date for won/lost deals
    let closeDate = null;
    if (stage === finalWonStage || stage === finalLostStage) {
      closeDate = new Date(createdDate);
      closeDate.setDate(closeDate.getDate() + randomInt(3, 45));
    }

    await prisma.deal.create({
      data: {
        tenantId: tenant.id,
        name: `${vehicle.year} ${vehicle.make} ${vehicle.model} - ${contact.firstName} ${contact.lastName}`,
        value,
        currency: 'ZAR',
        stageId: stage.id,
        pipelineId: pipeline.id,
        contactId: contact.id,
        ownerId: userId,
        createdBy: userId,
        branchId: branch.id,
        description: randomItem(DEAL_NOTES),
        expectedCloseDate: stage !== finalWonStage && stage !== finalLostStage
          ? new Date(Date.now() + randomInt(7, 60) * 24 * 60 * 60 * 1000)
          : null,
        actualCloseDate: closeDate,
        isWon: stage === finalWonStage ? true : null,
        isLost: stage === finalLostStage ? true : null,
        createdAt: createdDate,
      },
    });
  }

  console.log(`   ✅ Created ${dealCount} deals:`);
  console.log(`      - Won: ${dealStats.won}`);
  console.log(`      - Lost: ${dealStats.lost}`);
  console.log(`      - Active: ${dealStats.active}`);
  console.log(`      - Total Value: R${(dealStats.totalValue / 1000000).toFixed(2)}M\n`);

  // Create trade-ins
  const tradeInCount = 40;
  console.log(`🔄 Creating ${tradeInCount} trade-ins...\n`);

  let tradeInStats = { completed: 0, pending: 0, totalValue: 0 };

  for (let i = 0; i < tradeInCount; i++) {
    const contact = randomItem(createdContacts);
    const branch = randomItem(branches);
    const vehicleData = randomItem(VEHICLE_DATA);
    const year = randomInt(2015, 2022);
    const mileage = randomInt(30000, 150000);
    const marketValue = randomInt(150000, 500000);
    const offeredValue = Math.round(marketValue * randomItem([0.85, 0.88, 0.90, 0.92]));

    const statusOptions = ['PENDING', 'APPRAISED', 'APPROVED', 'COMPLETED', 'COMPLETED', 'COMPLETED'];
    const status = randomItem(statusOptions);

    if (status === 'COMPLETED') {
      tradeInStats.completed++;
      tradeInStats.totalValue += offeredValue;
    } else {
      tradeInStats.pending++;
    }

    await prisma.tradeIn.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        createdBy: userId,
        make: vehicleData.make,
        model: vehicleData.model,
        variant: randomItem(vehicleData.variants),
        year,
        mileage,
        mileageUnit: 'km',
        exteriorColor: randomItem(['White', 'Black', 'Silver', 'Grey', 'Blue']),
        fuelType: randomItem(['PETROL', 'DIESEL']),
        transmission: randomItem(['AUTOMATIC', 'MANUAL']),
        overallCondition: randomItem(['EXCELLENT', 'GOOD', 'FAIR']),
        marketValue,
        offeredValue,
        acceptedValue: status === 'COMPLETED' || status === 'APPROVED' ? offeredValue : null,
        status,
        currency: 'ZAR',
        tradeInContacts: {
          create: {
            contactId: contact.id,
            isPrimary: true,
          },
        },
        createdAt: randomDate(180),
      },
    });
  }

  console.log(`   ✅ Created ${tradeInCount} trade-ins:`);
  console.log(`      - Completed: ${tradeInStats.completed}`);
  console.log(`      - Pending: ${tradeInStats.pending}`);
  console.log(`      - Total Value: R${(tradeInStats.totalValue / 1000000).toFixed(2)}M\n`);

  // Create test drives
  const testDriveCount = 30;
  console.log(`🚗 Creating ${testDriveCount} test drives...\n`);

  for (let i = 0; i < testDriveCount; i++) {
    const vehicle = randomItem(allVehicles.filter(v => v.status === 'IN_STOCK'));
    if (!vehicle) continue;

    const branch = branches.find(b => b.id === vehicle.branchId) || randomItem(branches);
    const startTime = randomDate(30);
    const endTime = new Date(startTime);
    endTime.setMinutes(endTime.getMinutes() + randomItem([30, 45, 60]));

    const statusOptions = ['SCHEDULED', 'SCHEDULED', 'COMPLETED', 'COMPLETED', 'NO_SHOW', 'CANCELLED'];

    await prisma.testDrive.create({
      data: {
        tenantId: tenant.id,
        branchId: branch.id,
        vehicleId: vehicle.id,
        guestName: `${randomItem(FIRST_NAMES)} ${randomItem(LAST_NAMES)}`,
        guestEmail: generateEmail(randomItem(FIRST_NAMES), randomItem(LAST_NAMES)),
        guestPhone: generatePhone(),
        startTime,
        endTime,
        status: randomItem(statusOptions),
        guestNotes: randomItem(['First-time buyer', 'Returning customer', 'Fleet inquiry', 'Referred by friend', '']),
        createdBy: userId,
        createdAt: new Date(startTime.getTime() - randomInt(1, 7) * 24 * 60 * 60 * 1000),
      },
    });
  }

  console.log(`   ✅ Created ${testDriveCount} test drives\n`);

  console.log('==========================================');
  console.log('🎉 Test data seeding complete!\n');
  console.log('Summary:');
  console.log(`  - ${contactCount} contacts`);
  console.log(`  - ${allVehicles.length} vehicles`);
  console.log(`  - ${dealCount} deals`);
  console.log(`  - ${tradeInCount} trade-ins`);
  console.log(`  - ${testDriveCount} test drives`);
  console.log('==========================================\n');
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
