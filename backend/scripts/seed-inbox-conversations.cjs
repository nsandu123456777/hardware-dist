/**
 * Seed Inbox Conversations for joseph@zorah.ai
 *
 * Creates 5 realistic conversation threads with multiple messages:
 * - WhatsApp: Test drive inquiry
 * - Facebook: Vehicle availability
 * - Instagram: Trade-in question
 * - SMS: Finance follow-up
 * - WhatsApp: After-sales service
 *
 * Run: node backend/scripts/seed-inbox-conversations.cjs
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Configuration
const CONFIG = {
  tenantId: 'b24e25e8-5b59-42c5-987f-4e93473fb185',
  userId: 'fff03908-a0d9-42a9-b107-c196a34b4b8b', // joseph@zorah.ai

  branches: {
    midrand: '8be49422-b853-4f60-86d8-eb80a51dbca1',
    capeTown: '4a28fd83-4e8d-4a46-bd27-7a89e708e193',
    stellenbosch: '5c64b21a-9f56-4eab-a141-481c8be8ca36',
  },
};

// Time helpers
function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000);
}

async function main() {
  console.log('='.repeat(60));
  console.log('  Seed Inbox Conversations for joseph@zorah.ai');
  console.log('='.repeat(60));
  console.log();

  // Get some real contacts to link
  const contacts = await prisma.contact.findMany({
    where: { tenantId: CONFIG.tenantId, deletedAt: null },
    take: 5,
    select: { id: true, firstName: true, lastName: true, email: true, phone: true },
  });

  if (contacts.length < 5) {
    console.log('Not enough contacts found, will create conversations without contact links');
  }

  // Define conversation scenarios with message threads
  const conversationScenarios = [
    // ============================================================
    // CONVERSATION 1: WhatsApp - Test Drive Inquiry (Hot Lead)
    // ============================================================
    {
      channel: 'whatsapp',
      status: 'open',
      subject: 'Test drive - Toyota Hilux',
      senderName: 'Thabo Mkhize',
      senderPhone: '+27 82 345 6789',
      senderEmail: 'thabo.mkhize@gmail.com',
      branchId: CONFIG.branches.midrand,
      assignedTo: CONFIG.userId,
      contactId: contacts[0]?.id || null,
      messages: [
        {
          direction: 'inbound',
          content: 'Hi, I saw your Hilux Legend on your website. Is it still available?',
          createdAt: hoursAgo(4),
        },
        {
          direction: 'outbound',
          content: 'Good afternoon! Yes, the 2022 Toyota Hilux 2.8 GD-6 Legend is still available. It has 45,000km and is priced at R656,535. Would you like to schedule a test drive?',
          createdAt: hoursAgo(3.5),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: 'Yes please! Can I come in on Saturday morning?',
          createdAt: hoursAgo(3),
        },
        {
          direction: 'outbound',
          content: 'Saturday works perfectly. We open at 8am. Can I book you in for 9am? Please bring your driver\'s license. Ask for me at reception - Joseph.',
          createdAt: hoursAgo(2.5),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: '9am is perfect. See you then! Thanks',
          createdAt: hoursAgo(2),
        },
      ],
    },

    // ============================================================
    // CONVERSATION 2: Facebook - Vehicle Availability (New)
    // ============================================================
    {
      channel: 'facebook',
      status: 'open',
      subject: 'Isuzu D-Max inquiry',
      senderName: 'Nomvula Ndlovu',
      senderPhone: '+27 73 456 7890',
      senderEmail: null,
      branchId: CONFIG.branches.capeTown,
      assignedTo: null, // Unassigned
      contactId: contacts[1]?.id || null,
      messages: [
        {
          direction: 'inbound',
          content: 'Hello! Do you have any Isuzu D-Max bakkies in stock? Looking for something under R550k',
          createdAt: minutesAgo(45),
        },
        {
          direction: 'inbound',
          content: 'Preferably the X-Rider model if you have it',
          createdAt: minutesAgo(44),
        },
      ],
    },

    // ============================================================
    // CONVERSATION 3: Instagram - Trade-in Question
    // ============================================================
    {
      channel: 'instagram',
      status: 'open',
      subject: 'Trade-in value question',
      senderName: 'Pieter Botha',
      senderPhone: '+27 83 567 8901',
      senderEmail: 'pieter.botha@outlook.com',
      branchId: CONFIG.branches.stellenbosch,
      assignedTo: CONFIG.userId,
      contactId: contacts[2]?.id || null,
      messages: [
        {
          direction: 'inbound',
          content: 'Hi there, I have a 2019 VW Polo 1.0 TSI that I want to trade in. What would you offer?',
          createdAt: daysAgo(1),
        },
        {
          direction: 'outbound',
          content: 'Hi Pieter! Thanks for reaching out. To give you an accurate valuation, could you tell me:\n\n1. Current mileage?\n2. Service history (full/partial)?\n3. Any accident damage?\n4. What colour is it?',
          createdAt: hoursAgo(20),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: '67,000km, full service history at VW, no accidents, white. Looking to upgrade to an SUV - what do you have in the R400-450k range?',
          createdAt: hoursAgo(18),
        },
        {
          direction: 'outbound',
          content: 'Great, that sounds like a well-maintained vehicle. Based on current market, I\'d estimate R165-175k for your Polo.\n\nFor SUVs in your range, we have:\n- 2024 Renault Duster 1.5 dCi - R419,900\n- 2023 Hyundai Creta 1.5 Executive - R435,000\n\nWould you like to view either of these?',
          createdAt: hoursAgo(16),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: 'The Duster sounds interesting. Can I bring the Polo in for inspection this week?',
          createdAt: hoursAgo(12),
        },
      ],
    },

    // ============================================================
    // CONVERSATION 4: SMS - Finance Follow-up (Closed)
    // ============================================================
    {
      channel: 'sms',
      status: 'closed',
      subject: 'Finance application update',
      senderName: 'Lerato Mokwena',
      senderPhone: '+27 71 678 9012',
      senderEmail: 'lerato.m@gmail.com',
      branchId: CONFIG.branches.midrand,
      assignedTo: CONFIG.userId,
      contactId: contacts[3]?.id || null,
      messages: [
        {
          direction: 'outbound',
          content: 'Hi Lerato, great news! Your finance application has been approved. Monthly payment R8,450 over 72 months. Please call us to finalize. - Group1 Auto',
          createdAt: daysAgo(3),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: 'Thats amazing news! When can I collect the car?',
          createdAt: daysAgo(3),
        },
        {
          direction: 'outbound',
          content: 'We can have everything ready by Friday. Just bring your ID, proof of residence, and 3 months bank statements. See you then!',
          createdAt: daysAgo(3),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: 'Perfect, see you Friday!',
          createdAt: daysAgo(3),
        },
      ],
    },

    // ============================================================
    // CONVERSATION 5: WhatsApp - After-sales Service
    // ============================================================
    {
      channel: 'whatsapp',
      status: 'open',
      subject: 'Service booking',
      senderName: 'Johan van Wyk',
      senderPhone: '+27 82 789 0123',
      senderEmail: 'johan.vanwyk@vodamail.co.za',
      branchId: CONFIG.branches.capeTown,
      assignedTo: CONFIG.userId,
      contactId: contacts[4]?.id || null,
      messages: [
        {
          direction: 'inbound',
          content: 'Morning! My Hilux is due for its 60,000km service. Can I book it in for next week?',
          createdAt: hoursAgo(6),
        },
        {
          direction: 'outbound',
          content: 'Good morning Johan! Yes, we can fit you in. Wednesday or Thursday work best - which day suits you?',
          createdAt: hoursAgo(5),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: 'Wednesday please. How much will the service cost?',
          createdAt: hoursAgo(4.5),
        },
        {
          direction: 'outbound',
          content: 'The 60,000km major service is R4,850 including VAT. This covers oil, filters, brake inspection, and full vehicle check. Takes about 3-4 hours. Drop off at 8am?',
          createdAt: hoursAgo(4),
          sentBy: CONFIG.userId,
        },
        {
          direction: 'inbound',
          content: '8am works. Do you have a shuttle service to my office in the CBD?',
          createdAt: hoursAgo(3),
        },
      ],
    },
  ];

  let createdCount = 0;

  for (const scenario of conversationScenarios) {
    console.log('-'.repeat(60));
    console.log(`Creating: ${scenario.subject}`);
    console.log(`  Channel: ${scenario.channel} | Status: ${scenario.status}`);
    console.log('-'.repeat(60));

    try {
      // Get the last message timestamp for lastMessageAt
      const lastMessage = scenario.messages[scenario.messages.length - 1];
      const unreadCount = scenario.messages.filter(m => m.direction === 'inbound' && !m.sentBy).length;

      // Create the conversation
      const conversation = await prisma.conversation.create({
        data: {
          tenantId: CONFIG.tenantId,
          channel: scenario.channel,
          status: scenario.status,
          subject: scenario.subject,
          senderName: scenario.senderName,
          senderPhone: scenario.senderPhone,
          senderEmail: scenario.senderEmail,
          branchId: scenario.branchId,
          assignedTo: scenario.assignedTo,
          contactId: scenario.contactId,
          lastMessageAt: lastMessage.createdAt,
          unreadCount: scenario.status === 'open' ? Math.min(unreadCount, 2) : 0,
          createdAt: scenario.messages[0].createdAt,
          updatedAt: lastMessage.createdAt,
        },
      });

      console.log(`  Conversation ID: ${conversation.id}`);
      console.log(`  From: ${scenario.senderName} (${scenario.senderPhone})`);

      // Create messages
      for (const msg of scenario.messages) {
        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            direction: msg.direction,
            channel: scenario.channel,
            content: msg.content,
            sentBy: msg.sentBy || null,
            createdAt: msg.createdAt,
          },
        });
      }

      console.log(`  Messages: ${scenario.messages.length}`);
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
  console.log(`Created ${createdCount} conversations with message threads`);
  console.log();
  console.log('Breakdown by channel:');
  console.log('  - WhatsApp: 2 (test drive, service booking)');
  console.log('  - Facebook: 1 (vehicle inquiry)');
  console.log('  - Instagram: 1 (trade-in)');
  console.log('  - SMS: 1 (finance follow-up)');
  console.log();
  console.log('Breakdown by status:');
  console.log('  - open: 4');
  console.log('  - closed: 1');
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
