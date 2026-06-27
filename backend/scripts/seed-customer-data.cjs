/**
 * Customer Seed Data Script
 *
 * Converts existing contacts into realistic customers with:
 * - Won deals with vehicles
 * - Vehicle ownership (current vehicle linked)
 * - F&I products (active and expired)
 * - Trade-ins
 * - Insurance claims
 *
 * Run: node backend/scripts/seed-customer-data.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Configuration
const CONFIG = {
  tenantId: 'b24e25e8-5b59-42c5-987f-4e93473fb185',
  branchId: '4a28fd83-4e8d-4a46-bd27-7a89e708e193', // Cape Town
  userId: '0508191a-c26e-4f0f-b5bf-e9fa037e1b76',

  // Contacts to convert to customers
  contacts: [
    { id: '403b37b2-cc93-4981-8c29-394f3fed9dbe', name: 'Thabo Mokoena' },
    { id: '40b75bd3-1c05-4395-aa86-662770ad3c72', name: 'Ayanda Zulu' },
  ],

  // Vehicles to sell (IN_STOCK)
  vehicles: [
    { id: '1741924a-3f16-495a-8144-2d196edd712c', desc: '2023 VW Tiguan R-Line' },
    { id: '3f479006-c651-467f-adf9-a3d549863bcc', desc: '2025 Jaecoo J7 Glacier' },
  ],

  pipelineId: '265277fe-b060-4f4d-8c14-1d731dd8bf68',
  wonStageId: '4a8a9234-a554-455f-9905-368aacadfca0', // "Delivered" stage (isWon: true)
};

// Helper to generate SA registration number
function generateRegNo() {
  const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const prefix = ['CA', 'CAW', 'CY', 'CAA'][Math.floor(Math.random() * 4)];
  const nums = Math.floor(Math.random() * 99999).toString().padStart(5, '0');
  return `${prefix} ${nums.slice(0,3)}-${nums.slice(3)}`;
}

// Helper to generate VIN
function generateVIN() {
  const chars = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  let vin = '';
  for (let i = 0; i < 17; i++) {
    vin += chars[Math.floor(Math.random() * chars.length)];
  }
  return vin;
}

async function main() {
  console.log('='.repeat(60));
  console.log('  Customer Seed Data - Cape Town Branch');
  console.log('='.repeat(60));
  console.log();

  // Fetch F&I products and providers
  const fiProducts = await prisma.fIProduct.findMany({
    where: { tenantId: CONFIG.tenantId, deletedAt: null },
    include: { provider: true, category: true },
  });

  console.log(`Found ${fiProducts.length} F&I products\n`);

  // Define customer scenarios
  const customerScenarios = [
    {
      // Customer 1: Thabo Mokoena - Bought Tiguan 8 months ago
      contactId: CONFIG.contacts[0].id,
      contactName: CONFIG.contacts[0].name,
      vehicleId: CONFIG.vehicles[0].id,
      vehicleDesc: CONFIG.vehicles[0].desc,
      purchaseDate: new Date(Date.now() - 8 * 30 * 24 * 60 * 60 * 1000), // 8 months ago
      dealValue: 515259,
      hasTradeIn: true,
      tradeIn: {
        make: 'Toyota',
        model: 'Corolla',
        variant: '1.8 XS CVT',
        year: 2019,
        mileage: 78500,
        acceptedValue: 185000,
      },
      fiProducts: [
        // Active warranty (3 year)
        { type: 'SERVICE_CONTRACT', termMonths: 36, status: 'ACTIVE' },
        // Active GAP insurance
        { type: 'GAP', termMonths: 60, status: 'ACTIVE' },
        // Active paint protection
        { type: 'PAINT_FABRIC', termMonths: 60, status: 'ACTIVE' },
      ],
      claims: [
        // One claim filed for property damage (stone chip)
        {
          type: 'PROPERTY_DAMAGE',
          description: 'Stone chip damage on front bumper - customer reported chips from highway driving',
          estimatedAmount: 3500,
          status: 'APPROVED',
          claimDate: new Date(Date.now() - 2 * 30 * 24 * 60 * 60 * 1000), // 2 months ago
        },
      ],
    },
    {
      // Customer 2: Ayanda Zulu - Bought Jaecoo 14 months ago
      contactId: CONFIG.contacts[1].id,
      contactName: CONFIG.contacts[1].name,
      vehicleId: CONFIG.vehicles[1].id,
      vehicleDesc: CONFIG.vehicles[1].desc,
      purchaseDate: new Date(Date.now() - 14 * 30 * 24 * 60 * 60 * 1000), // 14 months ago
      dealValue: 529330,
      hasTradeIn: true,
      tradeIn: {
        make: 'Ford',
        model: 'EcoSport',
        variant: '1.5 TDCi Titanium',
        year: 2018,
        mileage: 92000,
        acceptedValue: 145000,
      },
      fiProducts: [
        // Active extended warranty (5 year)
        { type: 'SERVICE_CONTRACT', termMonths: 60, status: 'ACTIVE' },
        // Expired 1-year warranty (already expired)
        { type: 'MECHANICAL_BREAKDOWN', termMonths: 12, status: 'EXPIRED', expiredMonthsAgo: 2 },
        // Active credit life
        { type: 'CREDIT_LIFE', termMonths: 72, status: 'ACTIVE' },
      ],
      claims: [
        // Submitted claim waiting review
        {
          type: 'MECHANICAL',
          description: 'Power window motor failure on driver side - intermittent operation',
          estimatedAmount: 8500,
          status: 'UNDER_REVIEW',
          claimDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 1 week ago
        },
        // Older resolved claim
        {
          type: 'WARRANTY',
          description: 'Routine service completed at 15,000km - oil change, filters, inspection',
          estimatedAmount: 4200,
          status: 'PAID',
          claimDate: new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000), // 6 months ago
        },
      ],
    },
  ];

  for (const scenario of customerScenarios) {
    console.log('-'.repeat(60));
    console.log(`Processing: ${scenario.contactName}`);
    console.log(`  Vehicle: ${scenario.vehicleDesc}`);
    console.log('-'.repeat(60));

    // 1. Update the vehicle status to SOLD and add details
    const regNo = generateRegNo();
    const vin = generateVIN();

    console.log('  1. Updating vehicle to SOLD status...');
    await prisma.vehicle.update({
      where: { id: scenario.vehicleId },
      data: {
        status: 'SOLD',
        soldDate: scenario.purchaseDate,
        soldToContactId: scenario.contactId,
        registrationNo: regNo,
        vin: vin,
      },
    });
    console.log(`     - Status: SOLD`);
    console.log(`     - Reg: ${regNo}`);
    console.log(`     - VIN: ${vin}`);

    // 2. Create the won deal
    console.log('  2. Creating won deal...');
    const deal = await prisma.deal.create({
      data: {
        tenantId: CONFIG.tenantId,
        branchId: CONFIG.branchId,
        pipelineId: CONFIG.pipelineId,
        stageId: CONFIG.wonStageId,
        contactId: scenario.contactId,
        vehicleId: scenario.vehicleId,
        name: `${scenario.vehicleDesc} - ${scenario.contactName}`,
        value: scenario.dealValue,
        currency: 'ZAR',
        isWon: true,
        actualCloseDate: scenario.purchaseDate,
        expectedCloseDate: scenario.purchaseDate,
        stageEnteredAt: scenario.purchaseDate,
        description: 'Deal completed successfully with finance approved',
        ownerId: CONFIG.userId,
        createdBy: CONFIG.userId,
        createdAt: new Date(scenario.purchaseDate.getTime() - 14 * 24 * 60 * 60 * 1000), // Created 2 weeks before close
      },
    });
    console.log(`     - Deal ID: ${deal.id}`);
    console.log(`     - Value: R${scenario.dealValue.toLocaleString()}`);

    // 3. Create trade-in if applicable
    let tradeInId = null;
    if (scenario.hasTradeIn) {
      console.log('  3. Creating trade-in record...');
      const tradeIn = await prisma.tradeIn.create({
        data: {
          tenantId: CONFIG.tenantId,
          branchId: CONFIG.branchId,
          make: scenario.tradeIn.make,
          model: scenario.tradeIn.model,
          variant: scenario.tradeIn.variant,
          year: scenario.tradeIn.year,
          mileage: scenario.tradeIn.mileage,
          mileageUnit: 'km',
          exteriorColor: ['Silver', 'White', 'Grey'][Math.floor(Math.random() * 3)],
          fuelType: 'PETROL',
          transmission: 'AUTOMATIC',
          overallCondition: 'GOOD',
          hasServiceHistory: true,
          marketValue: Math.round(scenario.tradeIn.acceptedValue * 1.1),
          offeredValue: scenario.tradeIn.acceptedValue,
          acceptedValue: scenario.tradeIn.acceptedValue,
          status: 'COMPLETED',
          currency: 'ZAR',
          createdBy: CONFIG.userId,
          createdAt: scenario.purchaseDate,
          registrationNo: generateRegNo(),
        },
      });
      tradeInId = tradeIn.id;

      // Link trade-in to deal
      await prisma.dealTradeIn.create({
        data: {
          dealId: deal.id,
          tradeInId: tradeIn.id,
          isPrimary: true,
        },
      });
      console.log(`     - Trade-in: ${scenario.tradeIn.year} ${scenario.tradeIn.make} ${scenario.tradeIn.model}`);
      console.log(`     - Value: R${scenario.tradeIn.acceptedValue.toLocaleString()}`);
    }

    // 4. Create F&I products on deal
    console.log('  4. Adding F&I products...');
    for (const fiConfig of scenario.fiProducts) {
      // Find matching product
      const product = fiProducts.find(p => p.type === fiConfig.type);
      if (!product) {
        console.log(`     - Skipping: No product found for type ${fiConfig.type}`);
        continue;
      }

      const contractStartDate = scenario.purchaseDate;
      let contractEndDate = new Date(contractStartDate);
      contractEndDate.setMonth(contractEndDate.getMonth() + fiConfig.termMonths);

      // Handle expired products
      let status = 'ACTIVE';
      if (fiConfig.status === 'EXPIRED') {
        status = 'EXPIRED';
        contractEndDate = new Date(Date.now() - (fiConfig.expiredMonthsAgo || 1) * 30 * 24 * 60 * 60 * 1000);
      }

      const sellPrice = product.defaultSellPrice ? Number(product.defaultSellPrice) : 15000;
      const costPrice = product.defaultCostPrice ? Number(product.defaultCostPrice) : Math.round(sellPrice * 0.7);

      await prisma.dealFIProduct.create({
        data: {
          tenant: { connect: { id: CONFIG.tenantId } },
          deal: { connect: { id: deal.id } },
          product: { connect: { id: product.id } },
          branch: { connect: { id: CONFIG.branchId } },
          soldByUser: { connect: { id: CONFIG.userId } },
          createdByUser: { connect: { id: CONFIG.userId } },
          productName: product.name,
          productCode: product.code,
          productType: product.type,
          categoryName: product.category?.name || null,
          providerName: product.provider?.name || null,
          sellPrice: sellPrice,
          costPrice: costPrice,
          grossProfit: sellPrice - costPrice,
          vatAmount: Math.round(sellPrice * 0.15),
          termMonths: fiConfig.termMonths,
          contractStartDate: contractStartDate,
          contractEndDate: contractEndDate,
          status: status,
          quotedAt: scenario.purchaseDate,
          soldAt: scenario.purchaseDate,
          activatedAt: scenario.purchaseDate,
        },
      });
      console.log(`     - ${product.name} (${status}) - R${sellPrice.toLocaleString()}`);
    }

    // 5. Create claims
    if (scenario.claims && scenario.claims.length > 0) {
      console.log('  5. Creating claims...');

      // Get a DealFIProduct to link claims to (if available)
      const dealFIProducts = await prisma.dealFIProduct.findMany({
        where: { dealId: deal.id },
      });

      for (const claimConfig of scenario.claims) {
        // Find matching F&I product for claim
        const matchingDealProduct = dealFIProducts.find(dfp => {
          if (claimConfig.type === 'PAINT_AND_FABRIC') return dfp.productType === 'PAINT_FABRIC';
          if (claimConfig.type === 'MECHANICAL_BREAKDOWN') return dfp.productType === 'MECHANICAL_BREAKDOWN';
          if (claimConfig.type === 'SERVICE_CONTRACT') return dfp.productType === 'SERVICE_CONTRACT';
          return false;
        });

        const claimNumber = `CLM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

        await prisma.fIClaim.create({
          data: {
            tenantId: CONFIG.tenantId,
            branchId: CONFIG.branchId,
            contactId: scenario.contactId,
            dealFIProductId: matchingDealProduct?.id || null,
            claimNumber: claimNumber,
            claimType: claimConfig.type,
            claimDate: claimConfig.claimDate,
            description: claimConfig.description,
            estimatedAmount: claimConfig.estimatedAmount,
            approvedAmount: claimConfig.status === 'APPROVED' || claimConfig.status === 'PAID' ? claimConfig.estimatedAmount : null,
            status: claimConfig.status,
            currency: 'ZAR',
            createdBy: CONFIG.userId,
            createdAt: claimConfig.claimDate,
            paidAmount: claimConfig.status === 'PAID' ? claimConfig.estimatedAmount : null,
            paidAt: claimConfig.status === 'PAID' ? new Date(claimConfig.claimDate.getTime() + 14 * 24 * 60 * 60 * 1000) : null,
            resolvedAt: claimConfig.status === 'APPROVED' || claimConfig.status === 'PAID' ? new Date(claimConfig.claimDate.getTime() + 7 * 24 * 60 * 60 * 1000) : null,
          },
        });
        console.log(`     - ${claimNumber}: ${claimConfig.type} (${claimConfig.status}) - R${claimConfig.estimatedAmount.toLocaleString()}`);
      }
    }

    // 6. Update contact to customer status
    console.log('  6. Updating contact to customer status...');
    await prisma.contact.update({
      where: { id: scenario.contactId },
      data: {
        lifecycleStage: 'customer',
        customerSince: scenario.purchaseDate,
        currentVehicleId: scenario.vehicleId,
        lastActivityAt: new Date(),
      },
    });
    console.log(`     - Lifecycle: customer`);
    console.log(`     - Customer since: ${scenario.purchaseDate.toLocaleDateString()}`);
    console.log(`     - Current vehicle linked`);

    console.log();
    console.log(`  [SUCCESS] ${scenario.contactName} is now a customer!\n`);
  }

  // Summary
  console.log('='.repeat(60));
  console.log('  SUMMARY');
  console.log('='.repeat(60));
  console.log();
  console.log('Created:');
  console.log(`  - 2 customers with full purchase history`);
  console.log(`  - 2 won deals with vehicles`);
  console.log(`  - 2 trade-ins linked to deals`);
  console.log(`  - Multiple F&I products (active and expired)`);
  console.log(`  - 3 insurance claims (various statuses)`);
  console.log();
  console.log('Customers:');
  for (const scenario of customerScenarios) {
    console.log(`  - ${scenario.contactName}: ${scenario.vehicleDesc}`);
  }
  console.log();
  console.log('='.repeat(60));
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
