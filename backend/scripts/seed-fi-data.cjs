/**
 * F&I Test Data Seed Script for Cape Town Branch
 *
 * Creates realistic F&I data including:
 * - Providers (insurance companies, warranty providers)
 * - Product categories
 * - F&I Products (warranties, GAP, maintenance plans, protection packages)
 * - Deal F&I Products (attached to existing deals with various statuses)
 * - Claims (on some sold products)
 *
 * Data is backdated (2025) and forward-dated (Feb 2026+) for testing reports.
 *
 * Usage: node scripts/seed-fi-data.js
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Enum values from Prisma schema
const FIProductType = {
  SERVICE_CONTRACT: 'SERVICE_CONTRACT',
  GAP: 'GAP',
  TYRE_WHEEL: 'TYRE_WHEEL',
  PAINT_FABRIC: 'PAINT_FABRIC',
  SCRATCH_DENT: 'SCRATCH_DENT',
  TRACKER: 'TRACKER',
  CREDIT_LIFE: 'CREDIT_LIFE',
  MECHANICAL_BREAKDOWN: 'MECHANICAL_BREAKDOWN',
  PREPAID_MAINTENANCE: 'PREPAID_MAINTENANCE',
  THEFT_PROTECTION: 'THEFT_PROTECTION',
  OTHER: 'OTHER'
};

const FIProductStatus = {
  QUOTED: 'QUOTED',
  SOLD: 'SOLD',
  FUNDED: 'FUNDED',
  ACTIVE: 'ACTIVE',
  CANCELLED: 'CANCELLED',
  CHARGEBACK: 'CHARGEBACK',
  EXPIRED: 'EXPIRED',
  CLAIMED: 'CLAIMED'
};

const FICommissionStatus = {
  PENDING: 'PENDING',
  EARNED: 'EARNED',
  PAID: 'PAID',
  CLAWED_BACK: 'CLAWED_BACK'
};

const FIClaimStatus = {
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  DENIED: 'DENIED',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED'
};

// Constants
const TENANT_ID = 'b24e25e8-5b59-42c5-987f-4e93473fb185';
const BRANCH_ID = '4a28fd83-4e8d-4a46-bd27-7a89e708e193'; // Cape Town
const CORPORATE_USER_ID = 'fff03908-a0d9-42a9-b107-c196a34b4b8b';
const BRANCH_MANAGER_ID = 'b2384a3f-28fd-4f89-823e-19106a22cf33';
const SINGLE_BRANCH_USER_ID = '242022af-b60e-46e6-9c31-f6d6f2e9b418';

// F&I Manager user IDs (we'll use existing users as F&I managers)
const FI_MANAGERS = [BRANCH_MANAGER_ID, SINGLE_BRANCH_USER_ID, CORPORATE_USER_ID];

async function main() {
  console.log('Starting F&I data seed for Cape Town branch...\n');

  // Get existing won deals for Cape Town branch to attach F&I products
  const deals = await prisma.deal.findMany({
    where: {
      tenantId: TENANT_ID,
      branchId: BRANCH_ID,
      isWon: true
    },
    take: 20,
    select: { id: true, name: true, value: true, contactId: true, createdAt: true }
  });

  console.log(`Found ${deals.length} won deals in Cape Town branch\n`);

  if (deals.length === 0) {
    console.log('No won deals found. Please seed deals first.');
    return;
  }

  // =========================================================================
  // 1. Create F&I Providers
  // =========================================================================
  console.log('Creating F&I Providers...');

  const providers = await Promise.all([
    prisma.fIProvider.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Motorite' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Motorite',
        code: 'MTR',
        contactName: 'James Whitfield',
        contactEmail: 'dealers@motorite.co.za',
        contactPhone: '011 458 7200',
        website: 'https://www.motorite.co.za',
        chargebackWindowDays: 90,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProvider.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Innovation Group' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Innovation Group',
        code: 'INN',
        contactName: 'Sarah Chen',
        contactEmail: 'partners@innovationgroup.co.za',
        contactPhone: '011 790 7000',
        website: 'https://www.innovationgroup.co.za',
        chargebackWindowDays: 60,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProvider.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Santam' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Santam',
        code: 'STM',
        contactName: 'Peter Moloi',
        contactEmail: 'commercial@santam.co.za',
        contactPhone: '0860 726 826',
        website: 'https://www.santam.co.za',
        chargebackWindowDays: 45,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProvider.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Regent Insurance' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Regent Insurance',
        code: 'REG',
        contactName: 'Linda Nkosi',
        contactEmail: 'motor@regent.co.za',
        contactPhone: '011 517 1700',
        website: 'https://www.regent.co.za',
        chargebackWindowDays: 90,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
  ]);

  console.log(`  Created ${providers.length} providers\n`);

  // =========================================================================
  // 2. Create F&I Product Categories
  // =========================================================================
  console.log('Creating F&I Product Categories...');

  const categories = await Promise.all([
    prisma.fIProductCategory.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Vehicle Service Contracts' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Vehicle Service Contracts',
        code: 'VSC',
        description: 'Extended warranty and mechanical breakdown cover',
        type: FIProductType.SERVICE_CONTRACT,
        sortOrder: 1,
        icon: 'Shield',
        color: '#3B82F6',
        isActive: true,
      }
    }),
    prisma.fIProductCategory.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'GAP Insurance' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'GAP Insurance',
        code: 'GAP',
        description: 'Guaranteed Asset Protection - covers shortfall between insurance payout and finance owing',
        type: FIProductType.GAP,
        sortOrder: 2,
        icon: 'ShieldCheck',
        color: '#10B981',
        isActive: true,
      }
    }),
    prisma.fIProductCategory.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Service & Maintenance Plans' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Service & Maintenance Plans',
        code: 'SMP',
        description: 'Prepaid service and maintenance packages',
        type: FIProductType.PREPAID_MAINTENANCE,
        sortOrder: 3,
        icon: 'Wrench',
        color: '#F59E0B',
        isActive: true,
      }
    }),
    prisma.fIProductCategory.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Protection Packages' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Protection Packages',
        code: 'PPK',
        description: 'Paint protection, fabric protection, rust proofing',
        type: FIProductType.PAINT_FABRIC,
        sortOrder: 4,
        icon: 'Sparkles',
        color: '#8B5CF6',
        isActive: true,
      }
    }),
    prisma.fIProductCategory.upsert({
      where: { tenantId_name: { tenantId: TENANT_ID, name: 'Credit Life Insurance' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        name: 'Credit Life Insurance',
        code: 'CLI',
        description: 'Insurance covering finance payments in case of death, disability, or retrenchment',
        type: FIProductType.CREDIT_LIFE,
        sortOrder: 5,
        icon: 'Heart',
        color: '#EC4899',
        isActive: true,
      }
    }),
  ]);

  console.log(`  Created ${categories.length} categories\n`);

  // Map categories by code for easy lookup
  const categoryMap = {};
  categories.forEach(c => { categoryMap[c.code] = c; });

  // Map providers by code
  const providerMap = {};
  providers.forEach(p => { providerMap[p.code] = p; });

  // =========================================================================
  // 3. Create F&I Products
  // =========================================================================
  console.log('Creating F&I Products...');

  const products = await Promise.all([
    // Vehicle Service Contracts (Warranties)
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'MTR-VSC-36-100' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['VSC'].id,
        providerId: providerMap['MTR'].id,
        name: 'Motorite Premium VSC 3yr/100,000km',
        code: 'MTR-VSC-36-100',
        description: 'Comprehensive mechanical breakdown cover for 3 years or 100,000km, whichever comes first',
        type: FIProductType.SERVICE_CONTRACT,
        pricingType: 'FIXED',
        retailPrice: 18500,
        minPrice: 15000,
        maxPrice: 22000,
        costPrice: 12000,
        taxable: true,
        vatInclusive: true,
        termMonthsOptions: [36],
        coverageKmOptions: [100000],
        maxVehicleAge: 5,
        maxVehicleMileage: 120000,
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 3500,
        sortOrder: 1,
        isActive: true,
        isFeatured: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'MTR-VSC-60-150' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['VSC'].id,
        providerId: providerMap['MTR'].id,
        name: 'Motorite Premium VSC 5yr/150,000km',
        code: 'MTR-VSC-60-150',
        description: 'Comprehensive mechanical breakdown cover for 5 years or 150,000km',
        type: FIProductType.SERVICE_CONTRACT,
        pricingType: 'FIXED',
        retailPrice: 28500,
        minPrice: 24000,
        maxPrice: 32000,
        costPrice: 18500,
        taxable: true,
        vatInclusive: true,
        termMonthsOptions: [60],
        coverageKmOptions: [150000],
        maxVehicleAge: 3,
        maxVehicleMileage: 80000,
        newVehiclesOnly: false,
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 5500,
        sortOrder: 2,
        isActive: true,
        isFeatured: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'INN-VSC-24-60' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['VSC'].id,
        providerId: providerMap['INN'].id,
        name: 'Innovation Powertrain 2yr/60,000km',
        code: 'INN-VSC-24-60',
        description: 'Powertrain-only warranty covering engine and transmission',
        type: FIProductType.MECHANICAL_BREAKDOWN,
        pricingType: 'FIXED',
        retailPrice: 8900,
        minPrice: 7500,
        maxPrice: 10500,
        costPrice: 5800,
        taxable: true,
        vatInclusive: true,
        termMonthsOptions: [24],
        coverageKmOptions: [60000],
        maxVehicleAge: 8,
        maxVehicleMileage: 180000,
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 1800,
        sortOrder: 3,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),

    // GAP Insurance
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'REG-GAP-STD' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['GAP'].id,
        providerId: providerMap['REG'].id,
        name: 'Regent GAP Standard',
        code: 'REG-GAP-STD',
        description: 'Covers up to 25% shortfall between insurance payout and finance balance',
        type: FIProductType.GAP,
        pricingType: 'FIXED',
        retailPrice: 4500,
        minPrice: 3800,
        maxPrice: 5500,
        costPrice: 2800,
        taxable: true,
        vatInclusive: true,
        termMonthsOptions: [72],
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 1200,
        sortOrder: 1,
        isActive: true,
        isFeatured: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'STM-GAP-PLUS' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['GAP'].id,
        providerId: providerMap['STM'].id,
        name: 'Santam GAP Plus',
        code: 'STM-GAP-PLUS',
        description: 'Enhanced GAP cover up to 35% shortfall plus excess waiver',
        type: FIProductType.GAP,
        pricingType: 'FIXED',
        retailPrice: 6800,
        minPrice: 5500,
        maxPrice: 8000,
        costPrice: 4200,
        taxable: true,
        vatInclusive: true,
        termMonthsOptions: [72],
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 1800,
        sortOrder: 2,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),

    // Service & Maintenance Plans
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'SMP-BASIC-36' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['SMP'].id,
        providerId: null,
        name: 'Service Plan Basic 3yr/45,000km',
        code: 'SMP-BASIC-36',
        description: '6 scheduled services included over 3 years',
        type: FIProductType.PREPAID_MAINTENANCE,
        pricingType: 'FIXED',
        retailPrice: 12500,
        minPrice: 10000,
        maxPrice: 15000,
        costPrice: 8500,
        taxable: true,
        vatInclusive: true,
        termMonthsOptions: [36],
        coverageKmOptions: [45000],
        newVehiclesOnly: true,
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 2200,
        sortOrder: 1,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'SMP-FULL-60' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['SMP'].id,
        providerId: null,
        name: 'Service Plan Full 5yr/75,000km',
        code: 'SMP-FULL-60',
        description: '10 scheduled services plus wear items over 5 years',
        type: FIProductType.PREPAID_MAINTENANCE,
        pricingType: 'FIXED',
        retailPrice: 24500,
        minPrice: 20000,
        maxPrice: 28000,
        costPrice: 16000,
        taxable: true,
        vatInclusive: true,
        termMonthsOptions: [60],
        coverageKmOptions: [75000],
        newVehiclesOnly: true,
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 4500,
        sortOrder: 2,
        isActive: true,
        isFeatured: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),

    // Protection Packages
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'PPK-DIAMOND' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['PPK'].id,
        providerId: null,
        name: 'Diamond Protection Package',
        code: 'PPK-DIAMOND',
        description: 'Premium paint sealant, fabric protection, leather treatment, and rust proofing',
        type: FIProductType.PAINT_FABRIC,
        pricingType: 'FIXED',
        retailPrice: 8500,
        minPrice: 7000,
        maxPrice: 10000,
        costPrice: 3500,
        taxable: true,
        vatInclusive: true,
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 3000,
        sortOrder: 1,
        isActive: true,
        isFeatured: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'PPK-SILVER' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['PPK'].id,
        providerId: null,
        name: 'Silver Protection Package',
        code: 'PPK-SILVER',
        description: 'Paint sealant and fabric protection',
        type: FIProductType.PAINT_FABRIC,
        pricingType: 'FIXED',
        retailPrice: 4500,
        minPrice: 3500,
        maxPrice: 5500,
        costPrice: 1800,
        taxable: true,
        vatInclusive: true,
        commissionable: true,
        commissionType: 'FLAT',
        commissionValue: 1500,
        sortOrder: 2,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),

    // Credit Life Insurance
    prisma.fIProduct.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: 'STM-CLI-COMP' } },
      update: {},
      create: {
        tenantId: TENANT_ID,
        categoryId: categoryMap['CLI'].id,
        providerId: providerMap['STM'].id,
        name: 'Santam Credit Life Comprehensive',
        code: 'STM-CLI-COMP',
        description: 'Death, permanent disability, temporary disability, and retrenchment cover',
        type: FIProductType.CREDIT_LIFE,
        pricingType: 'MANUAL',
        retailPrice: null,
        minPrice: null,
        maxPrice: null,
        costPrice: null,
        taxable: false,
        vatInclusive: true,
        commissionable: true,
        commissionType: 'PERCENTAGE',
        commissionValue: 20,
        sortOrder: 1,
        isActive: true,
        createdBy: CORPORATE_USER_ID,
      }
    }),
  ]);

  console.log(`  Created ${products.length} products\n`);

  // Map products by code
  const productMap = {};
  products.forEach(p => { productMap[p.code] = p; });

  // =========================================================================
  // 4. Create Deal F&I Products (Sold F&I on deals)
  // =========================================================================
  console.log('Creating Deal F&I Products...');

  const dealFIProducts = [];

  // Helper to create random dates
  function randomDate(start, end) {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  }

  // Create F&I products for deals
  for (let i = 0; i < deals.length; i++) {
    const deal = deals[i];
    const dealValue = parseFloat(deal.value);
    const fiManagerId = FI_MANAGERS[i % FI_MANAGERS.length];

    // Randomly select 1-4 products per deal
    const numProducts = Math.floor(Math.random() * 4) + 1;
    const selectedProducts = [];
    const productCodes = Object.keys(productMap);

    for (let j = 0; j < numProducts && j < productCodes.length; j++) {
      // Pick a random product that hasn't been selected
      const availableCodes = productCodes.filter(c => !selectedProducts.includes(c));
      if (availableCodes.length === 0) break;
      const code = availableCodes[Math.floor(Math.random() * availableCodes.length)];
      selectedProducts.push(code);
    }

    for (const code of selectedProducts) {
      const product = productMap[code];
      const category = categories.find(c => c.id === product.categoryId);
      const provider = product.providerId ? providers.find(p => p.id === product.providerId) : null;

      // Calculate pricing
      const sellPrice = product.retailPrice ? parseFloat(product.retailPrice) : Math.round(dealValue * 0.02);
      const costPrice = product.costPrice ? parseFloat(product.costPrice) : Math.round(sellPrice * 0.6);
      const grossProfit = sellPrice - costPrice;
      const vatAmount = Math.round(sellPrice * 0.15 / 1.15); // Extract VAT from VAT-inclusive price
      const commissionAmount = product.commissionValue ? parseFloat(product.commissionValue) : Math.round(grossProfit * 0.4);

      // Dates - spread across past and future
      const isBackdated = i < deals.length / 2;
      const baseDate = isBackdated
        ? randomDate(new Date('2025-06-01'), new Date('2025-12-31'))
        : randomDate(new Date('2026-01-15'), new Date('2026-03-15'));

      // Status distribution
      const statusRoll = Math.random();
      let status, soldAt, fundedAt, activatedAt, cancelledAt, cancelReason, chargebackAt, chargebackAmount, chargebackReason;
      let commissionStatus = 'PENDING';

      if (statusRoll < 0.6) {
        // 60% - Active products
        status = 'ACTIVE';
        soldAt = baseDate;
        fundedAt = new Date(baseDate.getTime() + 3 * 24 * 60 * 60 * 1000); // +3 days
        activatedAt = new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000); // +7 days
        commissionStatus = isBackdated ? 'PAID' : 'EARNED';
      } else if (statusRoll < 0.75) {
        // 15% - Sold but not yet active
        status = 'SOLD';
        soldAt = baseDate;
        commissionStatus = 'PENDING';
      } else if (statusRoll < 0.85) {
        // 10% - Funded
        status = 'FUNDED';
        soldAt = baseDate;
        fundedAt = new Date(baseDate.getTime() + 3 * 24 * 60 * 60 * 1000);
        commissionStatus = 'PENDING';
      } else if (statusRoll < 0.92) {
        // 7% - Cancelled
        status = 'CANCELLED';
        soldAt = baseDate;
        fundedAt = new Date(baseDate.getTime() + 3 * 24 * 60 * 60 * 1000);
        cancelledAt = new Date(baseDate.getTime() + 45 * 24 * 60 * 60 * 1000); // +45 days
        cancelReason = ['Customer requested cancellation', 'Vehicle returned', 'Refinanced elsewhere'][Math.floor(Math.random() * 3)];
        commissionStatus = 'PENDING';
      } else {
        // 8% - Charged back
        status = 'CHARGEBACK';
        soldAt = baseDate;
        fundedAt = new Date(baseDate.getTime() + 3 * 24 * 60 * 60 * 1000);
        activatedAt = new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000);
        chargebackAt = new Date(baseDate.getTime() + 60 * 24 * 60 * 60 * 1000); // +60 days
        chargebackAmount = commissionAmount;
        chargebackReason = ['Early cancellation within chargeback window', 'Product refunded', 'Claim fraud detected'][Math.floor(Math.random() * 3)];
        commissionStatus = 'CLAWED_BACK';
      }

      // Contract details
      const termMonths = product.termMonthsOptions?.[0] || 36;
      const coverageKm = product.coverageKmOptions?.[0] || null;
      const contractNumber = `CPT-${baseDate.getFullYear()}-${String(i + 1).padStart(4, '0')}-${code.substring(0, 3)}`;
      const policyNumber = provider ? `${provider.code}-${Math.floor(Math.random() * 900000) + 100000}` : null;

      dealFIProducts.push({
        tenantId: TENANT_ID,
        dealId: deal.id,
        fiProductId: product.id,
        branchId: BRANCH_ID,
        productName: product.name,
        productCode: product.code,
        productType: product.type,
        categoryName: category?.name || null,
        providerName: provider?.name || null,
        sellPrice,
        costPrice,
        grossProfit,
        vatAmount,
        termMonths,
        coverageKm,
        contractNumber,
        policyNumber,
        contractStartDate: activatedAt || soldAt,
        contractEndDate: activatedAt ? new Date(activatedAt.getTime() + termMonths * 30 * 24 * 60 * 60 * 1000) : null,
        status,
        quotedAt: new Date(baseDate.getTime() - 2 * 24 * 60 * 60 * 1000), // -2 days from sale
        soldAt,
        fundedAt,
        activatedAt,
        cancelledAt,
        cancelReason,
        cancelledBy: cancelledAt ? BRANCH_MANAGER_ID : null,
        refundAmount: cancelledAt ? Math.round(sellPrice * 0.8) : null,
        refundDate: cancelledAt ? new Date(cancelledAt.getTime() + 14 * 24 * 60 * 60 * 1000) : null,
        chargebackAt,
        chargebackAmount,
        chargebackReason,
        soldByUserId: fiManagerId,
        commissionAmount,
        commissionStatus,
        commissionPaidAt: commissionStatus === 'PAID' ? new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000) : null,
        commissionClawedAt: commissionStatus === 'CLAWED_BACK' ? chargebackAt : null,
        commissionClawedAmount: commissionStatus === 'CLAWED_BACK' ? commissionAmount : null,
        createdBy: fiManagerId,
      });
    }
  }

  // Insert all deal F&I products
  const createdDealFIProducts = [];
  for (const dfp of dealFIProducts) {
    try {
      const created = await prisma.dealFIProduct.create({ data: dfp });
      createdDealFIProducts.push(created);
    } catch (err) {
      console.log(`  Skipped duplicate: ${dfp.contractNumber}`);
    }
  }

  console.log(`  Created ${createdDealFIProducts.length} deal F&I products\n`);

  // =========================================================================
  // 5. Create Claims (on some active products)
  // =========================================================================
  console.log('Creating F&I Claims...');

  const activeDealFIProducts = createdDealFIProducts.filter(p => p.status === 'ACTIVE');
  const claims = [];

  // Create claims for ~30% of active products
  for (let i = 0; i < activeDealFIProducts.length; i++) {
    if (Math.random() > 0.3) continue;

    const dfp = activeDealFIProducts[i];
    const numClaims = Math.floor(Math.random() * 3) + 1; // 1-3 claims

    for (let j = 0; j < numClaims; j++) {
      const claimDate = new Date(dfp.activatedAt.getTime() + (30 + Math.random() * 300) * 24 * 60 * 60 * 1000);
      if (claimDate > new Date()) continue; // Don't create future claims

      const amount = Math.round((2000 + Math.random() * 15000) * 100) / 100;

      // Status distribution for claims
      const statusRoll = Math.random();
      let status, resolvedAt, resolvedBy, resolutionNotes, paidAmount, paidAt;

      if (statusRoll < 0.4) {
        // 40% - Paid claims
        status = 'PAID';
        resolvedAt = new Date(claimDate.getTime() + 14 * 24 * 60 * 60 * 1000);
        resolvedBy = BRANCH_MANAGER_ID;
        resolutionNotes = 'Claim approved and processed';
        paidAmount = amount;
        paidAt = new Date(resolvedAt.getTime() + 7 * 24 * 60 * 60 * 1000);
      } else if (statusRoll < 0.6) {
        // 20% - Approved, awaiting payment
        status = 'APPROVED';
        resolvedAt = new Date(claimDate.getTime() + 14 * 24 * 60 * 60 * 1000);
        resolvedBy = BRANCH_MANAGER_ID;
        resolutionNotes = 'Approved - awaiting payment processing';
        paidAmount = amount;
      } else if (statusRoll < 0.75) {
        // 15% - Denied
        status = 'DENIED';
        resolvedAt = new Date(claimDate.getTime() + 10 * 24 * 60 * 60 * 1000);
        resolvedBy = BRANCH_MANAGER_ID;
        resolutionNotes = ['Not covered under warranty terms', 'Pre-existing condition', 'Exceeded coverage limits'][Math.floor(Math.random() * 3)];
      } else if (statusRoll < 0.9) {
        // 15% - Under review
        status = 'UNDER_REVIEW';
        resolutionNotes = 'Awaiting assessment from provider';
      } else {
        // 10% - Submitted
        status = 'SUBMITTED';
      }

      const claimDescriptions = [
        'Air conditioning compressor failure',
        'Transmission fluid leak',
        'Power window motor replacement',
        'Alternator failure',
        'Starter motor replacement',
        'Water pump failure',
        'Fuel pump replacement',
        'Turbo charger repair',
        'Engine coolant leak',
        'Suspension component wear',
        'Electrical fault - dashboard',
        'ABS module replacement',
      ];

      claims.push({
        tenantId: TENANT_ID,
        dealFIProductId: dfp.id,
        claimNumber: `CLM-${claimDate.getFullYear()}${String(claimDate.getMonth() + 1).padStart(2, '0')}-${String(claims.length + 1).padStart(5, '0')}`,
        claimDate,
        description: claimDescriptions[Math.floor(Math.random() * claimDescriptions.length)],
        amount,
        status,
        resolvedAt,
        resolvedBy,
        resolutionNotes,
        paidAmount,
        paidAt,
        createdBy: SINGLE_BRANCH_USER_ID,
      });
    }
  }

  // Insert claims
  let createdClaimsCount = 0;
  for (const claim of claims) {
    try {
      await prisma.dealFIProductClaim.create({ data: claim });
      createdClaimsCount++;

      // Update the DealFIProduct claim summary
      await prisma.dealFIProduct.update({
        where: { id: claim.dealFIProductId },
        data: {
          claimCount: { increment: 1 },
          totalClaimAmount: { increment: claim.amount },
          lastClaimDate: claim.claimDate,
        }
      });
    } catch (err) {
      console.log(`  Skipped claim: ${err.message}`);
    }
  }

  console.log(`  Created ${createdClaimsCount} claims\n`);

  // =========================================================================
  // Summary
  // =========================================================================
  console.log('='.repeat(60));
  console.log('F&I Data Seed Complete!');
  console.log('='.repeat(60));
  console.log(`
  Providers:        ${providers.length}
  Categories:       ${categories.length}
  Products:         ${products.length}
  Deal F&I Items:   ${createdDealFIProducts.length}
  Claims:           ${createdClaimsCount}

  Branch: Cape Town (${BRANCH_ID})
  Date Range: June 2025 - March 2026
  `);
}

main()
  .catch((e) => {
    console.error('Error seeding F&I data:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
