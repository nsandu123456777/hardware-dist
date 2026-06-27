/**
 * Backfill financial metrics for all existing contacts
 *
 * Usage:
 *   npx tsx scripts/backfill-contact-financials.ts [--tenant=TENANT_ID] [--dry-run]
 *
 * Options:
 *   --tenant=TENANT_ID  Only process contacts for a specific tenant
 *   --dry-run           Don't actually update, just show what would be updated
 *   --force             Update all contacts, even those with recent metrics
 */

import { PrismaClient } from '@prisma/client';
import { contactFinancialService } from '../src/modules/contacts/contact-financial.service.js';

const prisma = new PrismaClient();

async function backfill(tenantId?: string, dryRun = false, force = false) {
  console.log(`Starting backfill... ${dryRun ? '(DRY RUN)' : ''}`);
  console.log(`Force mode: ${force}`);

  const where: Record<string, unknown> = {
    deletedAt: null,
  };

  if (tenantId) {
    where.tenantId = tenantId;
    console.log(`Filtering by tenant: ${tenantId}`);
  }

  // Only contacts without metrics computed yet (unless force mode)
  if (!force) {
    where.OR = [
      { financialMetricsUpdatedAt: null },
      // Or metrics older than 7 days
      { financialMetricsUpdatedAt: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    ];
  }

  const contacts = await prisma.contact.findMany({
    where,
    select: { id: true, tenantId: true, firstName: true, lastName: true },
  });

  console.log(`Found ${contacts.length} contacts to update`);

  if (contacts.length === 0) {
    console.log('No contacts need updating. Use --force to update all contacts.');
    return;
  }

  let updated = 0;
  let errors = 0;

  for (const contact of contacts) {
    try {
      if (!dryRun) {
        await contactFinancialService.updateCachedMetrics(contact.id, contact.tenantId);
      }
      updated++;
      if (updated % 100 === 0) {
        console.log(`Progress: ${updated}/${contacts.length}`);
      }
    } catch (error) {
      errors++;
      console.error(`Failed to update ${contact.firstName} ${contact.lastName}: ${error}`);
    }
  }

  console.log(`\nBackfill complete:`);
  console.log(`  Updated: ${updated}`);
  console.log(`  Errors: ${errors}`);
}

// Parse args
const args = process.argv.slice(2);
const tenantArg = args.find(a => a.startsWith('--tenant='));
const tenantId = tenantArg?.split('=')[1];
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');

backfill(tenantId, dryRun, force)
  .then(() => {
    console.log('Done.');
    process.exit(0);
  })
  .catch((e) => {
    console.error('Fatal error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
