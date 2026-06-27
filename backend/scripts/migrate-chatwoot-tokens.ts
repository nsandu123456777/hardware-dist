#!/usr/bin/env npx tsx
/**
 * Migration Script: Encrypt Chatwoot Tokens
 *
 * This script migrates existing Chatwoot API access tokens and webhook secrets
 * from plaintext to encrypted format using AES-256-GCM.
 *
 * The script is idempotent - it detects already-encrypted values and skips them.
 *
 * Usage:
 *   npx tsx scripts/migrate-chatwoot-tokens.ts [--dry-run]
 *
 * Options:
 *   --dry-run    Show what would be changed without making changes
 *
 * Prerequisites:
 *   - ENCRYPTION_SECRET environment variable must be set (min 32 chars)
 *   - DATABASE_URL environment variable must be set
 */

import { PrismaClient } from '@prisma/client';
import { encrypt, isEncrypted } from '../src/utils/encryption.js';

const prisma = new PrismaClient();

interface MigrationStats {
  total: number;
  alreadyEncrypted: number;
  migrated: number;
  errors: number;
}

async function migrateTokens(dryRun: boolean): Promise<MigrationStats> {
  const stats: MigrationStats = {
    total: 0,
    alreadyEncrypted: 0,
    migrated: 0,
    errors: 0,
  };

  console.log('🔒 Chatwoot Token Encryption Migration');
  console.log('======================================');
  console.log(`Mode: ${dryRun ? 'DRY RUN (no changes)' : 'LIVE (will modify database)'}`);
  console.log('');

  // Verify encryption is configured
  if (!process.env.ENCRYPTION_SECRET) {
    console.error('❌ ENCRYPTION_SECRET environment variable is not set');
    console.error('   Please set this before running the migration.');
    process.exit(1);
  }

  if (process.env.ENCRYPTION_SECRET.length < 32) {
    console.error('❌ ENCRYPTION_SECRET must be at least 32 characters');
    process.exit(1);
  }

  console.log('✅ Encryption configuration verified');
  console.log('');

  // Fetch all Chatwoot connections
  const connections = await prisma.chatwootConnection.findMany({
    select: {
      id: true,
      tenantId: true,
      name: true,
      apiAccessToken: true,
      webhookSecret: true,
    },
  });

  stats.total = connections.length;
  console.log(`Found ${connections.length} Chatwoot connection(s) to check`);
  console.log('');

  for (const connection of connections) {
    console.log(`Processing connection: ${connection.name} (${connection.id})`);
    console.log(`  Tenant: ${connection.tenantId}`);

    let needsUpdate = false;
    const updates: { apiAccessToken?: string; webhookSecret?: string } = {};

    // Check apiAccessToken
    if (connection.apiAccessToken) {
      if (isEncrypted(connection.apiAccessToken)) {
        console.log('  ✓ apiAccessToken: Already encrypted');
        stats.alreadyEncrypted++;
      } else {
        console.log('  → apiAccessToken: Needs encryption');
        if (!dryRun) {
          try {
            updates.apiAccessToken = encrypt(connection.apiAccessToken);
            needsUpdate = true;
          } catch (err) {
            console.log(`  ❌ Failed to encrypt apiAccessToken: ${err}`);
            stats.errors++;
          }
        } else {
          needsUpdate = true;
        }
      }
    } else {
      console.log('  - apiAccessToken: Empty (skipping)');
    }

    // Check webhookSecret
    if (connection.webhookSecret) {
      if (isEncrypted(connection.webhookSecret)) {
        console.log('  ✓ webhookSecret: Already encrypted');
        stats.alreadyEncrypted++;
      } else {
        console.log('  → webhookSecret: Needs encryption');
        if (!dryRun) {
          try {
            updates.webhookSecret = encrypt(connection.webhookSecret);
            needsUpdate = true;
          } catch (err) {
            console.log(`  ❌ Failed to encrypt webhookSecret: ${err}`);
            stats.errors++;
          }
        } else {
          needsUpdate = true;
        }
      }
    } else {
      console.log('  - webhookSecret: Empty (skipping)');
    }

    // Apply updates
    if (needsUpdate) {
      if (dryRun) {
        console.log('  [DRY RUN] Would update this connection');
        stats.migrated++;
      } else if (Object.keys(updates).length > 0) {
        try {
          await prisma.chatwootConnection.update({
            where: { id: connection.id },
            data: updates,
          });
          console.log('  ✅ Updated successfully');
          stats.migrated++;
        } catch (err) {
          console.log(`  ❌ Failed to update: ${err}`);
          stats.errors++;
        }
      }
    }

    console.log('');
  }

  return stats;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');

  try {
    const stats = await migrateTokens(dryRun);

    console.log('======================================');
    console.log('Migration Summary');
    console.log('======================================');
    console.log(`Total connections checked: ${stats.total}`);
    console.log(`Already encrypted (tokens): ${stats.alreadyEncrypted}`);
    console.log(`${dryRun ? 'Would migrate' : 'Migrated'}: ${stats.migrated}`);
    console.log(`Errors: ${stats.errors}`);
    console.log('');

    if (dryRun && stats.migrated > 0) {
      console.log('⚠️  Run without --dry-run to apply changes');
    } else if (!dryRun && stats.migrated > 0) {
      console.log('✅ Migration completed successfully');
    } else if (stats.migrated === 0 && stats.errors === 0) {
      console.log('✅ No migration needed - all tokens are already encrypted');
    }

    process.exit(stats.errors > 0 ? 1 : 0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
