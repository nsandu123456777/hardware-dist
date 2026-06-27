/**
 * Test Drive Seed Data Script
 *
 * Creates comprehensive test drive data including:
 * - Past completed test drives
 * - Past no-shows and cancellations
 * - Future scheduled test drives (for testing calendar)
 * - Test drives with sales rep assignment
 * - Test drives with SA license data
 * - Test drives with pre-drive survey data
 *
 * Run: node backend/scripts/seed-test-drives.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// SA first names and last names for realistic data
const FIRST_NAMES = [
  'Thabo', 'Lerato', 'Pieter', 'Nomvula', 'Johan', 'Ayanda', 'Marlene', 'Sipho',
  'Annelie', 'Kagiso', 'Werner', 'Thandiwe', 'Bongani', 'Michelle', 'Frikkie',
  'Ntombi', 'Andries', 'Palesa', 'Gerhard', 'Zanele', 'Kobus', 'Mpho', 'Riaan',
  'Lindiwe', 'Francois', 'Nontuthuzelo', 'Danie', 'Sibongile', 'Hennie', 'Keabetswe',
];

const LAST_NAMES = [
  'Mokoena', 'Ndlovu', 'van der Merwe', 'Dlamini', 'Botha', 'Zulu', 'Fourie',
  'Mabaso', 'Pretorius', 'Molefe', 'Steyn', 'Nkosi', 'Venter', 'Mahlangu',
  'Nel', 'Khumalo', 'Coetzee', 'Sithole', 'Joubert', 'Mkhize', 'van Wyk',
];

const EMAIL_DOMAINS = ['gmail.com', 'outlook.com', 'icloud.com', 'yahoo.com', 'vodamail.co.za'];

const GUEST_NOTES = [
  'First-time buyer, interested in financing options',
  'Returning customer, upgrading from previous model',
  'Fleet inquiry - potential bulk purchase',
  'Referred by friend, very interested',
  'Test driving for spouse',
  'Corporate buyer, tax benefit purchase',
  'Trade-in discussion needed',
  'Wants to compare with competitor',
  null,
  null,
];

const INTERNAL_NOTES = [
  'Hot lead - ready to buy this week',
  'Price sensitive, may need discount',
  'Has pre-approved finance',
  'Cash buyer',
  'Second visit',
  'VIP customer',
  null,
  null,
  null,
];

const OUTCOMES = [
  'Very positive - follow up tomorrow',
  'Interested but wants to think about it',
  'Loved the vehicle, ready to proceed',
  'Comparing with competitor, will return',
  'Spouse needs to test drive too',
  'Proceeding to negotiation',
  'Finance application submitted',
  null,
];

// SA License codes
const LICENSE_CODES = ['B', 'EB', 'C', 'C1', 'EC'];

// Pre-drive survey options
const PURCHASE_TIMELINES = ['browsing', 'within_week', 'within_month', 'within_3_months', 'not_sure'];
const FINANCING_PREFS = ['cash', 'finance', 'lease', 'undecided'];
const HOW_HEARD = ['Google', 'Facebook', 'Referral', 'Drove Past', 'Billboard', 'Radio', 'Website'];

// Helper functions
function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generatePhone() {
  const prefixes = ['27 82', '27 83', '27 84', '27 71', '27 72', '27 76'];
  return `+${randomItem(prefixes)} ${randomInt(100, 999)} ${randomInt(1000, 9999)}`;
}

function generateEmail(firstName, lastName) {
  const domain = randomItem(EMAIL_DOMAINS);
  return `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/\s+/g, '')}${randomInt(1, 999)}@${domain}`;
}

function generateLicenseNumber() {
  // SA ID-based license format
  const year = randomInt(70, 99);
  const month = String(randomInt(1, 12)).padStart(2, '0');
  const day = String(randomInt(1, 28)).padStart(2, '0');
  const sequence = String(randomInt(1000, 9999));
  const gender = randomInt(0, 1) ? randomInt(5000, 9999) : randomInt(0, 4999);
  return `${year}${month}${day}${gender}${randomInt(0, 9)}${randomInt(0, 9)}${randomInt(0, 9)}`;
}

function randomFutureDate(minDays, maxDays) {
  const date = new Date();
  date.setDate(date.getDate() + randomInt(minDays, maxDays));
  // Set to business hours
  const hours = randomInt(8, 17);
  const minutes = randomItem([0, 30]);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function randomPastDate(minDays, maxDays) {
  const date = new Date();
  date.setDate(date.getDate() - randomInt(minDays, maxDays));
  const hours = randomInt(8, 17);
  const minutes = randomItem([0, 30]);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function generateSurveyResponses() {
  if (Math.random() < 0.3) return null; // 30% have no survey

  return {
    purchaseTimeline: randomItem(PURCHASE_TIMELINES),
    financingPreference: randomItem(FINANCING_PREFS),
    hasTradeIn: Math.random() < 0.4,
    tradeInDetails: Math.random() < 0.3 ? {
      year: randomInt(2015, 2022),
      make: randomItem(['Toyota', 'VW', 'Ford', 'BMW', 'Hyundai']),
      model: randomItem(['Polo', 'Corolla', 'Ranger', '3 Series', 'Tucson']),
      mileage: randomInt(30000, 150000),
      condition: randomItem(['excellent', 'good', 'fair']),
    } : undefined,
    howDidYouHear: randomItem(HOW_HEARD),
    additionalNotes: Math.random() < 0.2 ? 'Looking for family vehicle' : undefined,
  };
}

async function main() {
  console.log('Test Drive Seed Data Script\n');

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
    console.error('No automotive tenant found.');
    process.exit(1);
  }

  console.log(`Tenant: ${tenant.name}\n`);

  // Find admin user
  const adminUser = await prisma.tenantUser.findFirst({
    where: { tenantId: tenant.id },
    include: { user: true },
  });

  if (!adminUser) {
    console.error('No admin user found.');
    process.exit(1);
  }

  const userId = adminUser.userId;
  console.log(`Using user: ${adminUser.user.email}\n`);

  // Get branches
  const branches = await prisma.branch.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  if (branches.length === 0) {
    console.error('No branches found.');
    process.exit(1);
  }

  console.log(`Found ${branches.length} branches\n`);

  // Get vehicles that are in stock
  const vehicles = await prisma.vehicle.findMany({
    where: {
      tenantId: tenant.id,
      deletedAt: null,
      status: 'IN_STOCK',
    },
    include: { branch: true },
  });

  if (vehicles.length === 0) {
    console.error('No vehicles found. Run seed-automotive-test-data.cjs first.');
    process.exit(1);
  }

  console.log(`Found ${vehicles.length} in-stock vehicles\n`);

  // Get sales reps (tenant users)
  const salesReps = await prisma.tenantUser.findMany({
    where: { tenantId: tenant.id },
    include: { user: true },
    take: 10,
  });

  console.log(`Found ${salesReps.length} potential sales reps\n`);

  // Clear existing test drives for clean seed
  const existingCount = await prisma.testDrive.count({
    where: { tenantId: tenant.id },
  });

  if (existingCount > 0) {
    console.log(`Deleting ${existingCount} existing test drives...`);
    await prisma.testDrive.deleteMany({
      where: { tenantId: tenant.id },
    });
    console.log('Done.\n');
  }

  // Create test drives
  const testDrives = [];
  let stats = {
    pastCompleted: 0,
    pastNoShow: 0,
    pastCancelled: 0,
    futureScheduled: 0,
    withSalesRep: 0,
    withLicense: 0,
    withSurvey: 0,
    viaPublicLink: 0,
  };

  // 1. Create past completed test drives (60 drives over last 60 days)
  console.log('Creating past completed test drives...');
  for (let i = 0; i < 60; i++) {
    const vehicle = randomItem(vehicles);
    const branch = vehicle.branch || randomItem(branches);
    const startTime = randomPastDate(1, 60);
    const duration = randomItem([30, 45, 60]);
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000);
    const firstName = randomItem(FIRST_NAMES);
    const lastName = randomItem(LAST_NAMES);
    const assignedRep = Math.random() < 0.7 ? randomItem(salesReps) : null;
    const hasLicense = Math.random() < 0.6;
    const surveyResponses = generateSurveyResponses();
    const viaPublicLink = Math.random() < 0.4;

    if (assignedRep) stats.withSalesRep++;
    if (hasLicense) stats.withLicense++;
    if (surveyResponses) stats.withSurvey++;
    if (viaPublicLink) stats.viaPublicLink++;

    testDrives.push({
      tenantId: tenant.id,
      branchId: branch.id,
      vehicleId: vehicle.id,
      status: 'COMPLETED',
      startTime,
      endTime,
      duration,
      timezone: 'Africa/Johannesburg',
      guestName: `${firstName} ${lastName}`,
      guestEmail: generateEmail(firstName, lastName),
      guestPhone: generatePhone(),
      guestNotes: randomItem(GUEST_NOTES),
      internalNotes: randomItem(INTERNAL_NOTES),
      outcome: randomItem(OUTCOMES),
      salesRepId: assignedRep?.userId || null,
      assignmentSource: assignedRep
        ? (viaPublicLink ? 'rep_link' : randomItem(['public_auto', 'staff_manual', 'inbox_sent']))
        : null,
      bookedViaPublicLink: viaPublicLink,
      licenseNumber: hasLicense ? generateLicenseNumber() : null,
      licenseCode: hasLicense ? randomItem(LICENSE_CODES) : null,
      licenseExpiry: hasLicense ? new Date(Date.now() + randomInt(365, 1825) * 24 * 60 * 60 * 1000) : null,
      indemnityAccepted: true,
      indemnityAcceptedAt: startTime,
      indemnityVersion: '1.0',
      surveyResponses: surveyResponses,
      createdBy: userId,
      createdAt: new Date(startTime.getTime() - randomInt(1, 7) * 24 * 60 * 60 * 1000),
    });
    stats.pastCompleted++;
  }

  // 2. Create past no-shows (15 drives)
  console.log('Creating past no-show test drives...');
  for (let i = 0; i < 15; i++) {
    const vehicle = randomItem(vehicles);
    const branch = vehicle.branch || randomItem(branches);
    const startTime = randomPastDate(1, 45);
    const duration = randomItem([30, 45, 60]);
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000);
    const firstName = randomItem(FIRST_NAMES);
    const lastName = randomItem(LAST_NAMES);

    testDrives.push({
      tenantId: tenant.id,
      branchId: branch.id,
      vehicleId: vehicle.id,
      status: 'NO_SHOW',
      startTime,
      endTime,
      duration,
      timezone: 'Africa/Johannesburg',
      guestName: `${firstName} ${lastName}`,
      guestEmail: generateEmail(firstName, lastName),
      guestPhone: generatePhone(),
      guestNotes: randomItem(GUEST_NOTES),
      internalNotes: 'Customer did not arrive',
      bookedViaPublicLink: Math.random() < 0.5,
      indemnityAccepted: true,
      indemnityAcceptedAt: startTime,
      indemnityVersion: '1.0',
      createdBy: userId,
      createdAt: new Date(startTime.getTime() - randomInt(1, 5) * 24 * 60 * 60 * 1000),
    });
    stats.pastNoShow++;
  }

  // 3. Create past cancellations (10 drives)
  console.log('Creating past cancelled test drives...');
  const cancelReasons = [
    'Customer requested cancellation',
    'Vehicle sold',
    'Customer found another vehicle',
    'Schedule conflict',
    'Weather conditions',
  ];
  for (let i = 0; i < 10; i++) {
    const vehicle = randomItem(vehicles);
    const branch = vehicle.branch || randomItem(branches);
    const startTime = randomPastDate(1, 30);
    const duration = randomItem([30, 45, 60]);
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000);
    const firstName = randomItem(FIRST_NAMES);
    const lastName = randomItem(LAST_NAMES);
    const createdAt = new Date(startTime.getTime() - randomInt(2, 7) * 24 * 60 * 60 * 1000);
    const cancelledAt = new Date(createdAt.getTime() + randomInt(1, 3) * 24 * 60 * 60 * 1000);

    testDrives.push({
      tenantId: tenant.id,
      branchId: branch.id,
      vehicleId: vehicle.id,
      status: 'CANCELLED',
      startTime,
      endTime,
      duration,
      timezone: 'Africa/Johannesburg',
      guestName: `${firstName} ${lastName}`,
      guestEmail: generateEmail(firstName, lastName),
      guestPhone: generatePhone(),
      bookedViaPublicLink: Math.random() < 0.3,
      cancelledAt,
      cancelledBy: Math.random() < 0.6 ? userId : null,
      cancellationReason: randomItem(cancelReasons),
      createdBy: userId,
      createdAt,
    });
    stats.pastCancelled++;
  }

  // 4. Create future scheduled test drives (25 drives over next 14 days)
  console.log('Creating future scheduled test drives...');
  for (let i = 0; i < 25; i++) {
    const vehicle = randomItem(vehicles);
    const branch = vehicle.branch || randomItem(branches);
    const startTime = randomFutureDate(1, 14);
    const duration = randomItem([30, 45, 60]);
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000);
    const firstName = randomItem(FIRST_NAMES);
    const lastName = randomItem(LAST_NAMES);
    const assignedRep = Math.random() < 0.8 ? randomItem(salesReps) : null;
    const hasLicense = Math.random() < 0.7;
    const surveyResponses = generateSurveyResponses();
    const viaPublicLink = Math.random() < 0.5;

    if (assignedRep) stats.withSalesRep++;
    if (hasLicense) stats.withLicense++;
    if (surveyResponses) stats.withSurvey++;
    if (viaPublicLink) stats.viaPublicLink++;

    testDrives.push({
      tenantId: tenant.id,
      branchId: branch.id,
      vehicleId: vehicle.id,
      status: 'SCHEDULED',
      startTime,
      endTime,
      duration,
      timezone: 'Africa/Johannesburg',
      guestName: `${firstName} ${lastName}`,
      guestEmail: generateEmail(firstName, lastName),
      guestPhone: generatePhone(),
      guestNotes: randomItem(GUEST_NOTES),
      internalNotes: randomItem(INTERNAL_NOTES),
      salesRepId: assignedRep?.userId || null,
      assignmentSource: assignedRep
        ? (viaPublicLink ? 'rep_link' : randomItem(['public_auto', 'staff_manual', 'inbox_sent']))
        : null,
      bookedViaPublicLink: viaPublicLink,
      licenseNumber: hasLicense ? generateLicenseNumber() : null,
      licenseCode: hasLicense ? randomItem(LICENSE_CODES) : null,
      licenseExpiry: hasLicense ? new Date(Date.now() + randomInt(365, 1825) * 24 * 60 * 60 * 1000) : null,
      indemnityAccepted: true,
      indemnityAcceptedAt: new Date(),
      indemnityVersion: '1.0',
      surveyResponses: surveyResponses,
      cancelToken: `cancel_${Math.random().toString(36).substring(2, 15)}`,
      rescheduleToken: `reschedule_${Math.random().toString(36).substring(2, 15)}`,
      createdBy: userId,
      createdAt: new Date(Date.now() - randomInt(0, 3) * 24 * 60 * 60 * 1000),
    });
    stats.futureScheduled++;
  }

  // Bulk insert all test drives
  console.log(`\nInserting ${testDrives.length} test drives...`);
  await prisma.testDrive.createMany({
    data: testDrives,
  });

  console.log('\n==========================================');
  console.log('Test Drive Seeding Complete!\n');
  console.log('Summary:');
  console.log(`  - Past Completed: ${stats.pastCompleted}`);
  console.log(`  - Past No-Shows: ${stats.pastNoShow}`);
  console.log(`  - Past Cancelled: ${stats.pastCancelled}`);
  console.log(`  - Future Scheduled: ${stats.futureScheduled}`);
  console.log(`  - Total: ${testDrives.length}\n`);
  console.log('Detailed Stats:');
  console.log(`  - With Sales Rep: ${stats.withSalesRep}`);
  console.log(`  - With License Data: ${stats.withLicense}`);
  console.log(`  - With Survey Data: ${stats.withSurvey}`);
  console.log(`  - Via Public Link: ${stats.viaPublicLink}`);
  console.log('==========================================\n');
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
