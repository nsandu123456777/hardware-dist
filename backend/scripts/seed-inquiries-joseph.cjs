/**
 * Seed Inquiry Data for joseph@zorah.ai
 *
 * Creates 5 realistic inquiry threads from different sources:
 * - Instagram: Test drive request for Toyota Hilux
 * - Facebook: Finance inquiry for Isuzu D-Max
 * - Email: Trade-in valuation request
 * - Instagram: General SUV interest
 * - Facebook: Specific vehicle availability
 *
 * Run: node backend/scripts/seed-inquiries-joseph.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Configuration - from actual database
const CONFIG = {
  tenantId: 'b24e25e8-5b59-42c5-987f-4e93473fb185',
  userId: 'fff03908-a0d9-42a9-b107-c196a34b4b8b', // joseph@zorah.ai

  // Branches
  branches: {
    midrand: '8be49422-b853-4f60-86d8-eb80a51dbca1',
    capeTown: '4a28fd83-4e8d-4a46-bd27-7a89e708e193',
    kuilsRiver: '24ba4c0c-54b9-449a-aa19-c60608273851',
    stellenbosch: '5c64b21a-9f56-4eab-a141-481c8be8ca36',
    george: '66b43a1b-21a6-44d4-bb40-989dc0fc5e92',
  },

  // Real vehicles from the tenant
  vehicles: {
    hilux: {
      id: '0db3d260-c94a-470b-8028-968cd057bda6',
      make: 'Toyota',
      model: 'Hilux',
      variant: '2.8 GD-6 Legend',
      year: 2022,
      price: 656535,
    },
    dmax: {
      id: '2988866e-bfd2-4950-9f18-ed9ff922775f',
      make: 'Isuzu',
      model: 'D-Max',
      variant: '3.0 X-Rider',
      year: 2023,
      price: 549151,
    },
    corolla: {
      id: '308ade3b-f49d-46e3-aaca-0cf076d21379',
      make: 'Toyota',
      model: 'Corolla',
      variant: '2.0 XR',
      year: 2023,
      price: 403592,
    },
    scorpio: {
      id: '36ad6d64-3252-4909-adf2-aa071f9e8555',
      make: 'Mahindra',
      model: 'Scorpio',
      variant: '2.2 CRDe S11 4x4',
      year: 2024,
      price: 549990,
    },
    duster: {
      id: '301f4c4f-49b5-461a-866e-10488606fd30',
      make: 'Renault',
      model: 'Duster',
      variant: '1.5 dCi Dynamique 4x2',
      year: 2024,
      price: 419900,
    },
  },
};

// South African first and last names for realistic data
const SA_NAMES = {
  first: ['Sipho', 'Thandi', 'Pieter', 'Lerato', 'Johan', 'Nomvula', 'Bongani', 'Zanele', 'Francois', 'Ayanda'],
  last: ['Nkosi', 'Van der Berg', 'Dlamini', 'Botha', 'Mokoena', 'Pretorius', 'Zulu', 'Swanepoel', 'Mthembu', 'Du Plessis'],
};

// Generate SA phone number
function generatePhone() {
  const prefixes = ['082', '083', '084', '072', '073', '074', '060', '061', '062'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(Math.random() * 9000000) + 1000000;
  return `+27 ${prefix.slice(1)} ${num.toString().slice(0, 3)} ${num.toString().slice(3)}`;
}

// Generate email from name
function generateEmail(firstName, lastName) {
  const domains = ['gmail.com', 'outlook.com', 'yahoo.com', 'icloud.com', 'vodamail.co.za'];
  const domain = domains[Math.floor(Math.random() * domains.length)];
  return `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/ /g, '')}@${domain}`;
}

// Days ago helper
function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

// Hours ago helper
function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function main() {
  console.log('='.repeat(60));
  console.log('  Seed Inquiries for joseph@zorah.ai');
  console.log('='.repeat(60));
  console.log();

  // Define 5 realistic inquiry scenarios
  const inquiryScenarios = [
    // ============================================================
    // INQUIRY 1: Facebook - Test Drive Request for Toyota Hilux
    // ============================================================
    {
      contactName: 'Sipho Nkosi',
      contactEmail: 'sipho.nkosi@gmail.com',
      contactPhone: '+27 82 451 3892',
      branchId: CONFIG.branches.midrand,
      vehicle: CONFIG.vehicles.hilux,
      source: 'facebook_leads',
      channel: 'social',
      intent: 'purchase_inquiry',
      urgency: 'high',
      sentiment: 'positive',
      status: 'assigned',
      createdAt: daysAgo(2),
      subject: 'Test drive request - Hilux Legend',
      message: `Hi there!

I saw the Hilux 2.8 Legend in your latest post - that thing looks absolutely beast! I've been looking at bakkies for a while now and this one really caught my eye.

Is it possible to book a test drive for this Saturday? I'm based in Centurion so Midrand works perfectly for me.

Also, what's your best cash price? I've got a trade-in (2019 Ford Ranger 2.2) if that helps.

Thanks!
Sipho`,
      assignedAt: hoursAgo(36),
    },

    // ============================================================
    // INQUIRY 2: Facebook - Finance Inquiry for Isuzu D-Max
    // ============================================================
    {
      contactName: 'Lerato Mokoena',
      contactEmail: 'lerato.mokoena@outlook.com',
      contactPhone: '+27 73 892 4561',
      branchId: CONFIG.branches.kuilsRiver,
      vehicle: CONFIG.vehicles.dmax,
      source: 'facebook_leads',
      channel: 'social',
      intent: 'purchase_inquiry',
      urgency: 'medium',
      sentiment: 'positive',
      status: 'in_progress',
      createdAt: daysAgo(4),
      subject: 'Finance options for Isuzu D-Max',
      message: `Good day

I'm interested in the 2023 Isuzu D-Max X-Rider you have advertised on your Facebook page.

I would like to know:
1. What finance options do you offer?
2. What deposit would I need?
3. What would the monthly installment be over 72 months?

I'm a teacher so I have a stable income but not a massive deposit saved up. Do you work with any banks that are teacher-friendly?

My husband and I need something reliable for our family trips to visit relatives in the Eastern Cape.

Kind regards,
Lerato`,
      assignedAt: daysAgo(3),
    },

    // ============================================================
    // INQUIRY 3: Email - Trade-in Valuation Request
    // ============================================================
    {
      contactName: 'Pieter van der Berg',
      contactEmail: 'pieter.vdberg@vodamail.co.za',
      contactPhone: '+27 83 567 2341',
      branchId: CONFIG.branches.stellenbosch,
      vehicle: null, // General inquiry
      source: 'email',
      channel: 'email',
      intent: 'trade_in_inquiry',
      urgency: 'low',
      sentiment: 'neutral',
      status: 'new',
      createdAt: hoursAgo(8),
      subject: 'Trade-in valuation - 2020 VW Polo',
      message: `Goeie dag,

Ek wil graag 'n waardebepaling kry vir my 2020 Volkswagen Polo 1.0 TSI Comfortline.

Details:
- 2020 model
- 67,000 km
- Full service history at VW dealership
- White colour
- No accidents
- Leather seats
- Sunroof

I'm looking to upgrade to something bigger, maybe a Duster or similar SUV. What do you have available in the R400k - R450k range?

Ek kan enige tyd inkom vir 'n inspeksie.

Groete,
Pieter van der Berg`,
      assignedAt: null,
    },

    // ============================================================
    // INQUIRY 4: WhatsApp - General SUV Interest
    // ============================================================
    {
      contactName: 'Zanele Dlamini',
      contactEmail: 'zanele.dlamini@icloud.com',
      contactPhone: '+27 61 234 8976',
      branchId: CONFIG.branches.george,
      vehicle: CONFIG.vehicles.scorpio,
      source: 'whatsapp',
      channel: 'social',
      intent: 'general_inquiry',
      urgency: 'medium',
      sentiment: 'positive',
      status: 'responded',
      createdAt: daysAgo(6),
      subject: 'SUV recommendations for family',
      message: `Hey!

I'm looking for a reliable SUV for my growing family (2 kids under 5 + a German Shepherd). We do a lot of gravel roads visiting my parents on their farm near Oudtshoorn.

Requirements:
- Must be good on gravel/dirt roads
- Space for kids + dog
- Good safety ratings
- Budget around R500-550k

I saw you have the Mahindra Scorpio - is it any good? I've heard mixed reviews online but your ad made it look really capable.

What would you recommend?

Thanks!
Zanele`,
      assignedAt: daysAgo(5),
      resolvedAt: daysAgo(4),
      resolutionOutcome: 'Sent detailed comparison of Scorpio vs alternatives. Customer scheduled viewing for next week.',
    },

    // ============================================================
    // INQUIRY 5: AutoTrader - Specific Vehicle Availability
    // ============================================================
    {
      contactName: 'Francois Swanepoel',
      contactEmail: 'francois.swanepoel@gmail.com',
      contactPhone: '+27 72 891 4532',
      branchId: CONFIG.branches.capeTown,
      vehicle: CONFIG.vehicles.corolla,
      source: 'autotrader',
      channel: 'web',
      intent: 'purchase_inquiry',
      urgency: 'high',
      sentiment: 'positive',
      status: 'classified',
      createdAt: hoursAgo(4),
      subject: 'Is the Toyota Corolla still available?',
      message: `Hi!

Is the 2023 Toyota Corolla 2.0 XR still available? I saw it on AutoTrader.

I'm ready to buy TODAY if the price is right. I've been approved for finance up to R450k through Wesbank.

Can someone call me ASAP? I'm comparing with another dealer in Bellville and need to make a decision today.

My number: 072 891 4532

Thanks,
Francois`,
      assignedAt: null,
    },
  ];

  let createdCount = 0;

  for (const scenario of inquiryScenarios) {
    console.log('-'.repeat(60));
    console.log(`Creating: ${scenario.subject}`);
    console.log(`  Source: ${scenario.source} | Intent: ${scenario.intent}`);
    console.log('-'.repeat(60));

    try {
      const inquiryData = {
        tenantId: CONFIG.tenantId,
        branchId: scenario.branchId,

        // Source & Channel
        source: scenario.source,
        sourceId: scenario.source === 'instagram' ? `ig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` :
                  scenario.source === 'facebook' ? `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` : null,
        channel: scenario.channel,

        // Contact Info
        contactName: scenario.contactName,
        contactEmail: scenario.contactEmail,
        contactPhone: scenario.contactPhone,

        // Message Content
        subject: scenario.subject,
        message: scenario.message,

        // Classification
        intent: scenario.intent,
        intentConfidence: 0.92,
        urgency: scenario.urgency,
        sentiment: scenario.sentiment,
        classificationModel: 'gpt-4o-mini',
        classificationReasoning: scenario.intent === 'test_drive'
          ? 'Customer explicitly requests test drive booking'
          : scenario.intent === 'purchase'
          ? 'Customer shows strong purchase intent with financing questions'
          : scenario.intent === 'trade_in'
          ? 'Primary focus is on getting trade-in valuation'
          : 'Customer seeking information and recommendations',

        // Vehicle Interest
        vehicleId: scenario.vehicle?.id || null,
        vehicleInterest: scenario.vehicle ? {
          make: scenario.vehicle.make,
          model: scenario.vehicle.model,
          variant: scenario.vehicle.variant,
          year: scenario.vehicle.year,
          priceRange: { min: scenario.vehicle.price * 0.9, max: scenario.vehicle.price * 1.1 },
        } : null,

        // Status & Assignment
        status: scenario.status,
        assignedTo: scenario.assignedAt ? CONFIG.userId : null,
        assignedAt: scenario.assignedAt || null,

        // Resolution (if applicable)
        resolvedAt: scenario.resolvedAt || null,
        resolutionOutcome: scenario.resolutionOutcome || null,

        // Timestamps
        createdAt: scenario.createdAt,
        updatedAt: scenario.assignedAt || scenario.createdAt,
      };

      const inquiry = await prisma.marketingHubInquiry.create({
        data: inquiryData,
      });

      console.log(`  Created: ${inquiry.id}`);
      console.log(`  Contact: ${scenario.contactName} (${scenario.contactEmail})`);
      console.log(`  Status: ${scenario.status}`);
      if (scenario.vehicle) {
        console.log(`  Vehicle: ${scenario.vehicle.year} ${scenario.vehicle.make} ${scenario.vehicle.model}`);
      }
      console.log();
      createdCount++;
    } catch (error) {
      console.error(`  ERROR: ${error.message}`);
      console.log();
    }
  }

  // Summary
  console.log('='.repeat(60));
  console.log('  SUMMARY');
  console.log('='.repeat(60));
  console.log();
  console.log(`Created ${createdCount} inquiries for joseph@zorah.ai`);
  console.log();
  console.log('Breakdown by source:');
  console.log('  - Facebook Leads: 2 (test drive, finance inquiry)');
  console.log('  - Email: 1 (trade-in valuation)');
  console.log('  - WhatsApp: 1 (SUV inquiry)');
  console.log('  - AutoTrader: 1 (vehicle availability)');
  console.log();
  console.log('Breakdown by status:');
  console.log('  - new: 1');
  console.log('  - classified: 1');
  console.log('  - assigned: 1');
  console.log('  - in_progress: 1');
  console.log('  - responded: 1');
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
