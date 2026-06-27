import { PrismaClient } from '@prisma/client';
import { normalizeEmail, normalizePhoneToE164 } from '../src/modules/contacts/normalization.utils.js';

const prisma = new PrismaClient();

interface BackfillStats {
  total: number;
  processed: number;
  skipped: number;
  errors: number;
}

/**
 * Backfill script to populate normalized fields for existing contacts
 *
 * Usage:
 *   npx tsx scripts/backfill-normalized-fields.ts           # Run backfill
 *   npx tsx scripts/backfill-normalized-fields.ts --dry-run # Preview changes without updating
 *
 * This script:
 * 1. Finds all contacts with identifiers but missing normalized fields
 * 2. Processes in batches of 100 to avoid memory issues
 * 3. Normalizes email, phone, and mobile fields
 * 4. Updates database with normalized values
 * 5. Logs progress and summary
 */
async function backfillNormalizedFields(dryRun: boolean = false): Promise<void> {
  console.log('🚀 Starting normalized fields backfill...');
  console.log(`Mode: ${dryRun ? 'DRY RUN (no changes will be made)' : 'LIVE UPDATE'}`);
  console.log('');

  const stats: BackfillStats = {
    total: 0,
    processed: 0,
    skipped: 0,
    errors: 0,
  };

  const BATCH_SIZE = 100;
  let offset = 0;
  let hasMore = true;

  try {
    while (hasMore) {
      // Query contacts that need normalization
      // Target contacts with identifiers but missing normalized fields
      const contacts = await prisma.contact.findMany({
        where: {
          deletedAt: null,
          OR: [
            // Email exists but not normalized
            { email: { not: null }, emailNormalized: null },
            // Phone exists but not normalized
            { phone: { not: null }, phoneNormalized: null },
            // Mobile exists but not normalized
            { mobile: { not: null }, mobileNormalized: null },
          ],
        },
        select: {
          id: true,
          email: true,
          phone: true,
          mobile: true,
          emailNormalized: true,
          phoneNormalized: true,
          mobileNormalized: true,
        },
        skip: offset,
        take: BATCH_SIZE,
      });

      if (contacts.length === 0) {
        hasMore = false;
        break;
      }

      stats.total += contacts.length;
      console.log(`📦 Processing batch: ${offset + 1} to ${offset + contacts.length}...`);

      // Process each contact
      for (const contact of contacts) {
        try {
          // Check if contact needs any updates
          const needsEmailUpdate = contact.email && !contact.emailNormalized;
          const needsPhoneUpdate = contact.phone && !contact.phoneNormalized;
          const needsMobileUpdate = contact.mobile && !contact.mobileNormalized;

          if (!needsEmailUpdate && !needsPhoneUpdate && !needsMobileUpdate) {
            stats.skipped++;
            continue;
          }

          // Normalize identifiers
          const emailNormalized = contact.email ? normalizeEmail(contact.email) : null;
          const phoneNormalized = contact.phone ? normalizePhoneToE164(contact.phone, 'US') : null;
          const mobileNormalized = contact.mobile ? normalizePhoneToE164(contact.mobile, 'US') : null;

          // Build update data (only update fields that are missing normalized values)
          const updateData: Record<string, string | null> = {};

          if (needsEmailUpdate) {
            updateData.emailNormalized = emailNormalized;
          }
          if (needsPhoneUpdate) {
            updateData.phoneNormalized = phoneNormalized;
          }
          if (needsMobileUpdate) {
            updateData.mobileNormalized = mobileNormalized;
          }

          // Update contact (skip if dry run)
          if (!dryRun && Object.keys(updateData).length > 0) {
            await prisma.contact.update({
              where: { id: contact.id },
              data: updateData,
            });
          }

          stats.processed++;

          // Log progress for significant items
          if (dryRun && stats.processed <= 5) {
            console.log(`  📝 Would update contact ${contact.id}:`);
            if (needsEmailUpdate) {
              console.log(`     Email: ${contact.email} -> ${emailNormalized}`);
            }
            if (needsPhoneUpdate) {
              console.log(`     Phone: ${contact.phone} -> ${phoneNormalized}`);
            }
            if (needsMobileUpdate) {
              console.log(`     Mobile: ${contact.mobile} -> ${mobileNormalized}`);
            }
          }
        } catch (error) {
          stats.errors++;
          console.error(`  ❌ Error processing contact ${contact.id}:`, error instanceof Error ? error.message : 'Unknown error');
          // Continue processing other contacts
        }
      }

      // Progress update
      console.log(`  ✅ Batch complete: ${stats.processed} processed, ${stats.errors} errors`);

      offset += BATCH_SIZE;
    }

    // Summary
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📊 BACKFILL SUMMARY');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Total contacts scanned: ${stats.total}`);
    console.log(`Successfully processed:  ${stats.processed}`);
    console.log(`Skipped (already normalized): ${stats.skipped}`);
    console.log(`Errors: ${stats.errors}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    if (dryRun) {
      console.log('');
      console.log('✨ DRY RUN COMPLETE - No changes were made');
      console.log('   Run without --dry-run flag to apply changes');
    } else {
      console.log('');
      console.log('✨ BACKFILL COMPLETE');
    }
  } catch (error) {
    console.error('');
    console.error('❌ Fatal error during backfill:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');

// Run backfill
backfillNormalizedFields(dryRun)
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Backfill failed:', error);
    process.exit(1);
  });
