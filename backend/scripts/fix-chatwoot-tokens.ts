/**
 * Fix Chatwoot Access Tokens
 *
 * Regenerates access tokens for tenants that have invalid/expired tokens.
 * This is needed for tenants provisioned before the password fix.
 *
 * Usage:
 *   npx tsx scripts/fix-chatwoot-tokens.ts
 */

import 'dotenv/config';
import { prisma } from '../src/config/index.js';
import { chatwootPlatformService } from '../src/modules/chatwoot/chatwoot.platform.service.js';

async function fixChatwootTokens(): Promise<void> {
  console.log('=== Fixing Chatwoot Access Tokens ===\n');

  // Check if Chatwoot is configured
  if (!chatwootPlatformService.isConfigured()) {
    console.error('ERROR: Chatwoot is not configured.');
    process.exit(1);
  }

  const connections = await prisma.chatwootConnection.findMany({
    include: {
      tenant: {
        include: {
          tenantUsers: {
            where: { isOwner: true },
            include: {
              user: {
                select: {
                  email: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
            take: 1,
          },
        },
      },
    },
  });

  console.log(`Found ${connections.length} Chatwoot connections\n`);

  let fixed = 0;
  let failed = 0;
  let skipped = 0;

  for (const connection of connections) {
    const tenant = connection.tenant;
    const ownerTenantUser = tenant.tenantUsers[0];

    if (!ownerTenantUser) {
      console.log(`[SKIP] Tenant "${tenant.name}" - No owner user found`);
      skipped++;
      continue;
    }

    const owner = ownerTenantUser.user;

    console.log(`Processing: ${tenant.name}`);
    console.log(`  Account ID: ${connection.accountId}`);
    console.log(`  Owner: ${owner.email}`);

    try {
      // Test current token by trying to list inboxes
      const testUrl = `${connection.baseUrl}/api/v1/accounts/${connection.accountId}/inboxes`;
      const testResponse = await fetch(testUrl, {
        headers: { 'api_access_token': connection.apiAccessToken },
      });

      if (testResponse.ok) {
        console.log(`  [OK] Token is valid, skipping`);
        skipped++;
        continue;
      }

      console.log(`  Token invalid (${testResponse.status}), regenerating...`);

      // Create new account user (this will return existing user if already exists)
      const ownerName = `${owner.firstName || ''} ${owner.lastName || ''}`.trim() || owner.email;
      const accountUser = await chatwootPlatformService.createAccountUser(
        connection.accountId,
        owner.email,
        ownerName,
        'administrator'
      );

      // Update the connection with new token
      await prisma.chatwootConnection.update({
        where: { id: connection.id },
        data: {
          apiAccessToken: accountUser.access_token,
          status: 'active',
          lastError: null,
          errorCount: 0,
          updatedAt: new Date(),
        },
      });

      console.log(`  [FIXED] Token regenerated successfully`);
      fixed++;
    } catch (error: any) {
      console.log(`  [FAILED] ${error.message}`);

      // Update connection status to reflect error
      await prisma.chatwootConnection.update({
        where: { id: connection.id },
        data: {
          status: 'error',
          lastError: error.message,
          errorCount: { increment: 1 },
        },
      });

      failed++;
    }

    console.log('');
  }

  console.log('=== Summary ===');
  console.log(`Fixed: ${fixed}`);
  console.log(`Skipped (valid): ${skipped}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total: ${connections.length}`);
}

fixChatwootTokens()
  .then(() => {
    prisma.$disconnect();
    process.exit(0);
  })
  .catch((err) => {
    console.error('Fatal error:', err);
    prisma.$disconnect();
    process.exit(1);
  });
