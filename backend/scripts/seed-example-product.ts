/**
 * Seed script to create an example dynamic pricing product
 * Run with: npx tsx scripts/seed-example-product.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Find the user and their tenant through TenantUser relation
  const user = await prisma.user.findFirst({
    where: { email: 'joecronje@me.com' },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      tenantUsers: {
        select: { tenantId: true },
        take: 1
      }
    }
  });

  if (!user) {
    console.error('User joecronje@me.com not found');
    process.exit(1);
  }

  if (!user.tenantUsers.length) {
    console.error('User has no associated tenant');
    process.exit(1);
  }

  const tenantId = user.tenantUsers[0].tenantId;

  console.log('Found user:', user.firstName, user.lastName, '- Tenant:', tenantId);

  // Check if example product already exists
  const existingProduct = await prisma.product.findFirst({
    where: {
      tenantId: tenantId,
      sku: 'DEMO-SECURITY-001'
    }
  });

  if (existingProduct) {
    console.log('Example product already exists:', existingProduct.name);
    console.log('Deleting existing product to recreate...');
    await prisma.productVariable.deleteMany({
      where: { productId: existingProduct.id }
    });
    await prisma.product.delete({
      where: { id: existingProduct.id }
    });
  }

  // Create the example product with dynamic pricing
  const product = await prisma.product.create({
    data: {
      tenantId: tenantId,
      name: 'Security Guard Service',
      sku: 'DEMO-SECURITY-001',
      description: 'Professional armed/unarmed security guard services with flexible pricing based on risk level, number of guards, and additional options.',
      category: 'services',
      billingType: 'recurring',
      basePrice: 250, // R250 per hour base rate
      cost: 150, // R150 cost per hour
      taxRate: 15,
      currency: 'ZAR',
      primaryUnit: 'hour',
      perUnit: 'guard',
      minimumQuantity: 4,
      maximumQuantity: 24,
      quantityStep: 1,
      minimumTotal: 1000, // Minimum R1000 per booking
      maximumTotal: 100000, // Maximum R100,000 per booking
      isActive: true,
      createdBy: user.id,
      variables: {
        create: [
          {
            name: 'guards',
            label: 'Number of Guards',
            description: 'How many security guards are required for this shift?',
            variableType: 'number',
            impactType: 'modifier',
            isRequired: true,
            defaultValue: 1,
            impactValue: null, // Uses input value directly as multiplier
            cost: null,
            isQuantityMultiplier: true,
            validationRules: { min: 1, max: 10, step: 1 },
            displayOrder: 1,
            helpText: 'Each additional guard multiplies the effective hours',
            placeholder: 'Enter number of guards'
          },
          {
            name: 'risk_level',
            label: 'Risk Level',
            description: 'Site risk assessment determines guard training requirements and equipment',
            variableType: 'select',
            impactType: 'modifier',
            isRequired: true,
            defaultValue: 'low',
            options: [
              { value: 'low', label: 'Low Risk (Standard)', impactValue: 1.0, cost: 0 },
              { value: 'medium', label: 'Medium Risk (+25%)', impactValue: 1.25, cost: 20 },
              { value: 'high', label: 'High Risk (+50%)', impactValue: 1.5, cost: 40 }
            ],
            displayOrder: 2,
            helpText: 'Higher risk sites require more experienced guards'
          },
          {
            name: 'armed',
            label: 'Armed Guards',
            description: 'Armed guards carry licensed firearms and have advanced training',
            variableType: 'boolean',
            impactType: 'addon',
            isRequired: false,
            defaultValue: false,
            impactValue: 150, // R150 flat fee for armed service
            cost: 80, // R80 cost for armed certification/insurance
            displayOrder: 3,
            helpText: 'Adds R150 for armed guard certification and equipment'
          },
          {
            name: 'equipment',
            label: 'Include Equipment',
            description: 'Radios, torches, and standard security equipment',
            variableType: 'boolean',
            impactType: 'addon',
            isRequired: false,
            defaultValue: false,
            impactValue: 300, // R300 flat fee for equipment
            cost: 100, // R100 equipment cost
            displayOrder: 4,
            helpText: 'Includes 2-way radios, torches, first aid kit',
            conditions: {} // Always visible
          },
          {
            name: 'vehicle',
            label: 'Patrol Vehicle',
            description: 'Mobile patrol vehicle for large sites',
            variableType: 'boolean',
            impactType: 'addon',
            isRequired: false,
            defaultValue: false,
            impactValue: 500, // R500 flat fee
            cost: 200, // R200 vehicle cost
            displayOrder: 5,
            helpText: 'Marked patrol vehicle with driver',
            conditions: {
              showIf: {
                variableName: 'guards',
                equals: 2 // Only show if 2+ guards
              }
            }
          },
          {
            name: 'loyalty_discount',
            label: 'Loyalty Discount',
            description: 'Discount for returning customers',
            variableType: 'select',
            impactType: 'discount',
            isRequired: false,
            defaultValue: 'none',
            options: [
              { value: 'none', label: 'No Discount', impactValue: 0 },
              { value: 'bronze', label: 'Bronze (5% off)', impactValue: 5 },
              { value: 'silver', label: 'Silver (10% off)', impactValue: 10 },
              { value: 'gold', label: 'Gold (15% off)', impactValue: 15 }
            ],
            displayOrder: 6,
            helpText: 'Select customer loyalty tier'
          },
          {
            name: 'admin_fee',
            label: 'Administrative Fee',
            description: 'Processing, scheduling, and coordination fee',
            variableType: 'number',
            impactType: 'percentage',
            isRequired: false,
            defaultValue: 5,
            impactValue: 1, // 1x the input value as percentage
            appliesTo: 'subtotal',
            validationRules: { min: 0, max: 15, step: 1 },
            displayOrder: 7,
            helpText: 'Percentage fee for administrative overhead'
          }
        ]
      }
    },
    include: {
      variables: true
    }
  });

  console.log('\n✅ Created example product:', product.name);
  console.log('   ID:', product.id);
  console.log('   SKU:', product.sku);
  console.log('   Base Price: R', product.basePrice);
  console.log('   Variables:', product.variables.length);

  console.log('\n📋 Variables created:');
  for (const v of product.variables) {
    console.log(`   - ${v.label} (${v.variableType}, ${v.impactType})`);
  }

  console.log('\n🧮 Example calculation:');
  console.log('   8 hours × 3 guards × Medium Risk (1.25) + Equipment + 10% discount + 5% admin');
  console.log('   = (R250 × 1.25 × 24) + R300 - 10% + 5%');
  console.log('   ≈ R7,500 + R300 = R7,800 - R780 = R7,020 + R351 = R7,371 + tax');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
