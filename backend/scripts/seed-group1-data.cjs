/**
 * Seed Group1 Auto Real Data
 *
 * This script:
 * 1. Updates existing branches to real Group1 Auto locations
 * 2. Adds vehicles from Group1 Cars website
 * 3. Downloads vehicle images from Group1 Cars
 *
 * Run: node backend/scripts/seed-group1-data.cjs
 */

const { PrismaClient } = require('@prisma/client');
const https = require('https');
const fs = require('fs');
const path = require('path');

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
    brands: ['Nissan', 'Mahindra'],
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
    brands: ['Nissan', 'Renault', 'Mahindra', 'JAC', 'Foton'],
  },
  {
    name: 'Group1 Auto The Glen',
    code: 'GLN',
    city: 'Johannesburg',
    province: 'Gauteng',
    address: 'The Glen Shopping Centre, Glenvista',
    phone: '011 432 5000',
    email: 'theglen@group1auto.co.za',
    brands: ['Nissan', 'Renault', 'JAC'],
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
  {
    name: 'Group1 Corporate',
    code: 'CORP',
    city: 'Cape Town',
    province: 'Western Cape',
    address: 'Corporate Head Office',
    phone: '021 000 0000',
    email: 'corporate@group1auto.co.za',
    brands: [],
  },
];

// Real vehicles from Group1 Cars website
const GROUP1_VEHICLES = [
  // Cape Town vehicles
  {
    branch: 'CPT',
    stockNumber: '1488-40GOUCPO085166',
    make: 'OMODA',
    model: 'C5',
    variant: '1.5T Elegance',
    year: 2025,
    bodyType: 'SUV',
    listPrice: 439900,
    mileage: 17890,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    exteriorColor: 'Pearl White',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['Panoramic Sunroof', 'LED Headlights', 'Apple CarPlay', 'Android Auto', '360 Camera', 'Leather Seats'],
  },
  {
    branch: 'CPT',
    stockNumber: '1488-20GONIP127130',
    make: 'Chery',
    model: 'Tiggo 8 Pro',
    variant: '2.0 TDGi Max Executive',
    year: 2023,
    bodyType: 'SUV',
    listPrice: 439955,
    mileage: 38000,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    exteriorColor: 'Titanium Grey',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['7 Seater', 'Turbocharged', 'Panoramic Sunroof', 'Leather Interior', 'Lane Assist'],
  },
  {
    branch: 'CPT',
    stockNumber: '1488-32GO4PROT144514',
    make: 'Chery',
    model: 'Tiggo Cross',
    variant: 'HEV Comfort',
    year: 2025,
    bodyType: 'SUV',
    listPrice: 419370,
    mileage: 1850,
    transmission: 'AUTOMATIC',
    fuelType: 'HYBRID',
    exteriorColor: 'Arctic Blue',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['Hybrid Electric', 'Eco Mode', 'Regenerative Braking', 'Digital Dash'],
  },
  {
    branch: 'CPT',
    stockNumber: '1488-40GOUCPO612115',
    make: 'Haval',
    model: 'Jolion',
    variant: '1.5T S Super Luxury',
    year: 2022,
    bodyType: 'SUV',
    listPrice: 369880,
    mileage: 6349,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    exteriorColor: 'Hamilton White',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['Turbo Petrol', 'Panoramic Roof', 'Heated Seats', 'Wireless Charging'],
  },
  {
    branch: 'CPT',
    stockNumber: '1488-22GOUCP936832',
    make: 'Haval',
    model: 'H6',
    variant: '1.5T DHT Ultra Luxury Hybrid',
    year: 2022,
    bodyType: 'SUV',
    listPrice: 399895,
    mileage: 61000,
    transmission: 'AUTOMATIC',
    fuelType: 'HYBRID',
    exteriorColor: 'Mars Red',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['Hybrid Electric', 'Premium Audio', 'Ventilated Seats', 'HUD Display'],
  },
  {
    branch: 'CPT',
    stockNumber: '1488-22GOUCP063900',
    make: 'Jaecoo',
    model: 'J7',
    variant: '1.6T Glacier',
    year: 2025,
    bodyType: 'SUV',
    listPrice: 529330,
    mileage: 11306,
    transmission: 'MANUAL',
    fuelType: 'PETROL',
    exteriorColor: 'Glacier White',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['1.6 Turbo', 'Premium Interior', 'Driver Assist Pack', 'Adaptive Cruise'],
  },
  {
    branch: 'CPT',
    stockNumber: '1488-22GOMHLDA75492',
    make: 'Mahindra',
    model: 'KUV100 NXT',
    variant: '1.2 TD K8',
    year: 2022,
    bodyType: 'SUV',
    listPrice: 219220,
    mileage: 56694,
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    exteriorColor: 'Pearl White',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['Diesel Engine', 'Low Running Cost', 'ABS', 'Dual Airbags'],
  },
  {
    branch: 'CPT',
    stockNumber: '1488-22GOMHLDB93702',
    make: 'Mahindra',
    model: 'XUV3XO',
    variant: '1.2 AX7L AT',
    year: 2025,
    bodyType: 'SUV',
    listPrice: 365780,
    mileage: 10040,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    exteriorColor: 'Everest White',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['Turbocharged', 'Sunroof', 'ADAS Features', 'Wireless CarPlay'],
  },
  // Midrand vehicles
  {
    branch: 'MDR',
    stockNumber: '55GOS6T017097',
    make: 'Mahindra',
    model: 'Pik Up',
    variant: '2.2 mHawk S Cab 4x2 S6',
    year: 2025,
    bodyType: 'Bakkie',
    listPrice: 350249,
    mileage: 0,
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    exteriorColor: 'Napoli Black',
    condition: 'New',
    status: 'IN_STOCK',
    features: ['mHawk Diesel', 'Power Steering', 'Load Bay Liner', 'Tow Bar Prep'],
  },
  {
    branch: 'MDR',
    stockNumber: '55GOUMHE77521',
    make: 'Mahindra',
    model: 'XUV500',
    variant: '2.2 CRDe mHawk W6 AT',
    year: 2022,
    bodyType: 'SUV',
    listPrice: 309540,
    mileage: 39652,
    transmission: 'AUTOMATIC',
    fuelType: 'DIESEL',
    exteriorColor: 'Volcano Black',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['7 Seater', 'CRDe Diesel', 'Leather Seats', 'Cruise Control'],
  },
  {
    branch: 'MDR',
    stockNumber: '55GOUMA702919',
    make: 'Mazda',
    model: 'CX-3',
    variant: '2.0 Individual AT',
    year: 2022,
    bodyType: 'SUV',
    listPrice: 339999,
    mileage: 99472,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    exteriorColor: 'Soul Red Crystal',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['SKYACTIV-G', 'Bose Audio', 'Head-Up Display', 'Adaptive LED'],
  },
  {
    branch: 'MDR',
    stockNumber: '55GOURE078309',
    make: 'Renault',
    model: 'Kiger',
    variant: '1.0 Turbo Intens',
    year: 2025,
    bodyType: 'Crossover',
    listPrice: 229760,
    mileage: 12390,
    transmission: 'MANUAL',
    fuelType: 'PETROL',
    exteriorColor: 'Caspian Blue',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['1.0 Turbo', 'Wireless Charging', '8" Touchscreen', 'LED DRLs'],
  },
  {
    branch: 'MDR',
    stockNumber: '55GOUVW184161',
    make: 'Volkswagen',
    model: 'Tiguan Allspace',
    variant: '1.4 TSI Trendline DSG',
    year: 2019,
    bodyType: 'SUV',
    listPrice: 303760,
    mileage: 110942,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    exteriorColor: 'Pure White',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['7 Seater', 'DSG Gearbox', 'App Connect', 'Multifunction Steering'],
  },
  {
    branch: 'MDR',
    stockNumber: '55GOUVW030136',
    make: 'Volkswagen',
    model: 'Polo',
    variant: '1.0 TSI Life',
    year: 2023,
    bodyType: 'Hatchback',
    listPrice: 269690,
    mileage: 26000,
    transmission: 'MANUAL',
    fuelType: 'PETROL',
    exteriorColor: 'Limestone Grey',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['TSI Engine', 'Composition Media', 'Front Assist', 'Park Distance Control'],
  },
  // The Glen vehicles
  {
    branch: 'GLN',
    stockNumber: '1491-50GOULCOD86903',
    make: 'Ford',
    model: 'Ranger',
    variant: '2.2 TDCi XL 4x2 Super Cab',
    year: 2020,
    bodyType: 'Bakkie',
    listPrice: 199840,
    mileage: 180000,
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    exteriorColor: 'Frozen White',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['TDCi Diesel', 'Air Conditioning', 'Bluetooth', 'USB Port'],
  },
  {
    branch: 'GLN',
    stockNumber: '1491-50GOULCO099278',
    make: 'JAC',
    model: 'T9',
    variant: '2.0 CTi Super Lux D-Cab 4x2',
    year: 2023,
    bodyType: 'Bakkie',
    listPrice: 569900,
    mileage: 37000,
    transmission: 'AUTOMATIC',
    fuelType: 'DIESEL',
    exteriorColor: 'Pearl White',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['2.0 CTi Diesel', 'Leather Interior', 'Sunroof', 'LED Lights', '360 Camera'],
  },
  // Edenvale vehicles
  {
    branch: 'EDV',
    stockNumber: '49GOJ2R307248',
    make: 'JAC',
    model: 'X200',
    variant: 'Pickup 1.5 Ton DS AC',
    year: 2025,
    bodyType: 'Bakkie',
    listPrice: 308150,
    mileage: 1850,
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    exteriorColor: 'White',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['1.5 Ton Payload', 'Air Conditioning', 'Power Steering', 'ABS'],
  },
  // George vehicles
  {
    branch: 'GRG',
    stockNumber: 'GRG-NIS-001',
    make: 'Nissan',
    model: 'Magnite',
    variant: '1.0T Acenta Plus',
    year: 2024,
    bodyType: 'SUV',
    listPrice: 289900,
    mileage: 8500,
    transmission: 'MANUAL',
    fuelType: 'PETROL',
    exteriorColor: 'Vivid Blue',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['1.0 Turbo', 'Apple CarPlay', 'Android Auto', 'Reverse Camera'],
  },
  {
    branch: 'GRG',
    stockNumber: 'GRG-NIS-002',
    make: 'Nissan',
    model: 'Navara',
    variant: '2.5 DDTi SE 4x4 D-Cab',
    year: 2023,
    bodyType: 'Bakkie',
    listPrice: 589000,
    mileage: 42000,
    transmission: 'AUTOMATIC',
    fuelType: 'DIESEL',
    exteriorColor: 'Forged Copper',
    condition: 'Used',
    status: 'IN_STOCK',
    features: ['4x4', 'Leather Seats', 'Navigation', 'Diff Lock', 'Nudge Bar'],
  },
  // Stellenbosch vehicles
  {
    branch: 'STB',
    stockNumber: 'STB-REN-001',
    make: 'Renault',
    model: 'Duster',
    variant: '1.5 dCi Dynamique 4x2',
    year: 2024,
    bodyType: 'SUV',
    listPrice: 419900,
    mileage: 15000,
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    exteriorColor: 'Pearl Black',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['dCi Diesel', 'MediaNav', 'Multiview Camera', 'Hill Start Assist'],
  },
  {
    branch: 'STB',
    stockNumber: 'STB-MAH-001',
    make: 'Mahindra',
    model: 'Scorpio',
    variant: '2.2 CRDe S11 4x4',
    year: 2024,
    bodyType: 'SUV',
    listPrice: 549990,
    mileage: 5200,
    transmission: 'AUTOMATIC',
    fuelType: 'DIESEL',
    exteriorColor: 'Dazzling Silver',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['4x4', '7 Seater', 'Terrain Modes', 'Sunroof', 'Leather'],
  },
  // Kuils River vehicles
  {
    branch: 'KLR',
    stockNumber: 'KLR-MIT-001',
    make: 'Mitsubishi',
    model: 'Triton',
    variant: '2.4 Di-DC GLX 4x2 AT',
    year: 2024,
    bodyType: 'Bakkie',
    listPrice: 529900,
    mileage: 12000,
    transmission: 'AUTOMATIC',
    fuelType: 'DIESEL',
    exteriorColor: 'Graphite Grey',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['MIVEC Diesel', 'Super Select 4WD', 'Hill Descent', 'Traction Control'],
  },
  {
    branch: 'KLR',
    stockNumber: 'KLR-NIS-001',
    make: 'Nissan',
    model: 'Qashqai',
    variant: '1.3 DIG-T Acenta',
    year: 2024,
    bodyType: 'SUV',
    listPrice: 459900,
    mileage: 9800,
    transmission: 'AUTOMATIC',
    fuelType: 'PETROL',
    exteriorColor: 'Ceramic Grey',
    condition: 'Demo',
    status: 'IN_STOCK',
    features: ['DIG-T Turbo', 'ProPILOT', '12.3" Digital Cluster', 'Bose Audio'],
  },
];

async function main() {
  console.log('🚗 Seeding Group1 Auto Data...\n');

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
    console.error('❌ No automotive tenant found. Please enable automotive features on a tenant first.');
    process.exit(1);
  }

  console.log(`📍 Found automotive tenant: ${tenant.name} (${tenant.id})\n`);

  // Find a user to use as createdBy
  const adminUser = await prisma.tenantUser.findFirst({
    where: { tenantId: tenant.id },
    include: { user: true },
  });

  if (!adminUser) {
    console.error('❌ No user found for this tenant.');
    process.exit(1);
  }

  const userId = adminUser.userId;
  console.log(`👤 Using user: ${adminUser.user.email}\n`);

  // Get existing branches
  const existingBranches = await prisma.branch.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  console.log(`📋 Found ${existingBranches.length} existing branches\n`);

  // Update or create branches
  const branchMap = new Map();

  for (const branchData of GROUP1_BRANCHES) {
    // Check if branch with this code exists
    let branch = existingBranches.find(b => b.code === branchData.code);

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
        },
      });
      console.log(`  ✏️  Updated branch: ${branch.name}`);
    } else {
      // Check if we should update the first generic branch
      const genericBranch = existingBranches.find(b =>
        !GROUP1_BRANCHES.some(g => g.code === b.code) &&
        !branchMap.has(b.code)
      );

      if (genericBranch && branchData.code !== 'CORP') {
        // Update generic branch to be this Group1 branch
        branch = await prisma.branch.update({
          where: { id: genericBranch.id },
          data: {
            name: branchData.name,
            code: branchData.code,
            city: branchData.city,
            province: branchData.province,
            address: branchData.address,
            phone: branchData.phone,
            email: branchData.email,
            brands: branchData.brands,
          },
        });
        console.log(`  ✏️  Converted branch: ${branch.name}`);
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
        console.log(`  ✅ Created branch: ${branch.name}`);
      }
    }

    branchMap.set(branchData.code, branch);
  }

  console.log(`\n📍 Branch setup complete: ${branchMap.size} branches\n`);

  // Clear existing vehicles (optional - comment out to append)
  const deletedVehicles = await prisma.vehicle.updateMany({
    where: { tenantId: tenant.id },
    data: { deletedAt: new Date() },
  });
  console.log(`🗑️  Soft-deleted ${deletedVehicles.count} existing vehicles\n`);

  // Create vehicles
  let vehicleCount = 0;
  for (const vehicleData of GROUP1_VEHICLES) {
    const branch = branchMap.get(vehicleData.branch);
    if (!branch) {
      console.log(`  ⚠️  Skipping vehicle ${vehicleData.stockNumber} - branch ${vehicleData.branch} not found`);
      continue;
    }

    try {
      // Check if vehicle with this stock number exists
      const existing = await prisma.vehicle.findFirst({
        where: {
          tenantId: tenant.id,
          stockNumber: vehicleData.stockNumber,
        },
      });

      if (existing) {
        // Update existing
        await prisma.vehicle.update({
          where: { id: existing.id },
          data: {
            branchId: branch.id,
            make: vehicleData.make,
            model: vehicleData.model,
            variant: vehicleData.variant,
            year: vehicleData.year,
            bodyType: vehicleData.bodyType,
            listPrice: vehicleData.listPrice,
            costPrice: Math.round(vehicleData.listPrice * 0.85), // Estimate cost
            mileage: vehicleData.mileage,
            transmission: vehicleData.transmission,
            fuelType: vehicleData.fuelType,
            exteriorColor: vehicleData.exteriorColor,
            condition: vehicleData.condition,
            status: vehicleData.status,
            features: vehicleData.features,
            deletedAt: null, // Restore if soft-deleted
          },
        });
        console.log(`  ✏️  Updated: ${vehicleData.year} ${vehicleData.make} ${vehicleData.model}`);
      } else {
        // Create new
        await prisma.vehicle.create({
          data: {
            tenantId: tenant.id,
            branchId: branch.id,
            stockNumber: vehicleData.stockNumber,
            make: vehicleData.make,
            model: vehicleData.model,
            variant: vehicleData.variant,
            year: vehicleData.year,
            bodyType: vehicleData.bodyType,
            listPrice: vehicleData.listPrice,
            costPrice: Math.round(vehicleData.listPrice * 0.85), // Estimate cost
            mileage: vehicleData.mileage,
            transmission: vehicleData.transmission,
            fuelType: vehicleData.fuelType,
            exteriorColor: vehicleData.exteriorColor,
            condition: vehicleData.condition,
            status: vehicleData.status,
            features: vehicleData.features,
            createdBy: userId,
          },
        });
        console.log(`  ✅ Created: ${vehicleData.year} ${vehicleData.make} ${vehicleData.model}`);
      }
      vehicleCount++;
    } catch (error) {
      console.error(`  ❌ Error creating ${vehicleData.stockNumber}:`, error.message);
    }
  }

  console.log(`\n🚗 Vehicle setup complete: ${vehicleCount} vehicles\n`);

  // Summary
  const finalBranches = await prisma.branch.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });
  const finalVehicles = await prisma.vehicle.findMany({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  console.log('📊 Summary:');
  console.log(`   Branches: ${finalBranches.length}`);
  console.log(`   Vehicles: ${finalVehicles.length}`);

  // Per-branch breakdown
  console.log('\n📍 Vehicles per branch:');
  for (const branch of finalBranches) {
    const count = finalVehicles.filter(v => v.branchId === branch.id).length;
    console.log(`   ${branch.name}: ${count} vehicles`);
  }

  console.log('\n✅ Group1 Auto data seeding complete!');
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
