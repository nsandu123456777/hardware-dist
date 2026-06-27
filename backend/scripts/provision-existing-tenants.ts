/**
 * Provision Existing Tenants Script
 *
 * Creates Chatwoot accounts for tenants that don't have one yet.
 *
 * Usage:
 *   npx tsx scripts/provision-existing-tenants.ts           # Provision all
 *   npx tsx scripts/provision-existing-tenants.ts --tenant TENANT_ID  # Provision one
 *   npx tsx scripts/provision-existing-tenants.ts --dry-run # Preview only
 */

import 'dotenv/config';
import { prisma } from '../src/config/index.js';
import { tenantProvisioningService } from '../src/modules/tenants/tenant.provisioning.service.js';
import { chatwootPlatformService } from '../src/modules/chatwoot/chatwoot.platform.service.js';

interface ProvisionResult {
  tenantId: string;
  tenantName: string;
  success: boolean;
  chatwootAccountId?: number;
  error?: string;
}

async function provisionAllTenants(dryRun: boolean): Promise<void> {
  console.log('=== Provisioning Existing Tenants ===\n');

  // Check if Chatwoot is configured
  if (!chatwootPlatformService.isConfigured()) {
    console.error('ERROR: Chatwoot is not configured.');
    console.error('Please set CHATWOOT_BASE_URL and CHATWOOT_PLATFORM_API_KEY in .env');
    process.exit(1);
  }

  // Test connection
  const connectionTest = await chatwootPlatformService.testConnection();
  if (!connectionTest.success) {
    console.error(`ERROR: Cannot connect to Chatwoot: ${connectionTest.error}`);
    process.exit(1);
  }
  console.log('Chatwoot connection verified.\n');

  // Get all tenants
  const allTenants = await prisma.tenant.findMany({
    include: {
      chatwootConnections: {
        select: { id: true },
      },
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
    orderBy: { createdAt: 'asc' },
  });

  // Filter to tenants without Chatwoot
  const tenantsNeedingProvisioning = allTenants.filter(
    (t) => t.chatwootConnections.length === 0
  );

  console.log(`Total tenants: ${allTenants.length}`);
  console.log(`Already provisioned: ${allTenants.length - tenantsNeedingProvisioning.length}`);
  console.log(`Need provisioning: ${tenantsNeedingProvisioning.length}\n`);

  if (tenantsNeedingProvisioning.length === 0) {
    console.log('All tenants are already provisioned!');
    return;
  }

  if (dryRun) {
    console.log('=== DRY RUN - No changes will be made ===\n');
    for (const tenant of tenantsNeedingProvisioning) {
      const owner = tenant.tenantUsers[0];
      console.log(`Would provision: ${tenant.name} (${tenant.id})`);
      if (owner) {
        console.log(`  Owner: ${owner.user.email}`);
      } else {
        console.log(`  WARNING: No owner found`);
      }
    }
    console.log('\nRun without --dry-run to provision these tenants.');
    return;
  }

  const results: ProvisionResult[] = [];

  for (const tenant of tenantsNeedingProvisioning) {
    const owner = tenant.tenantUsers[0];

    console.log(`Processing: ${tenant.name} (${tenant.id})`);

    if (!owner) {
      console.log(`  SKIP: No owner user found`);
      results.push({
        tenantId: tenant.id,
        tenantName: tenant.name,
        success: false,
        error: 'No owner user found',
      });
      continue;
    }

    console.log(`  Owner: ${owner.user.email}`);

    try {
      const result = await tenantProvisioningService.provisionTenant(
        tenant.id,
        tenant.name,
        owner.user.email,
        `${owner.user.firstName || ''} ${owner.user.lastName || ''}`.trim() || owner.user.email
      );

      if (result.success) {
        console.log(`  SUCCESS: Chatwoot Account #${result.chatwootAccountId}`);
        results.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          success: true,
          chatwootAccountId: result.chatwootAccountId,
        });
      } else {
        console.log(`  FAILED: ${result.error}`);
        results.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          success: false,
          error: result.error,
        });
      }
    } catch (error: any) {
      console.log(`  ERROR: ${error.message}`);
      results.push({
        tenantId: tenant.id,
        tenantName: tenant.name,
        success: false,
        error: error.message,
      });
    }

    console.log('');
  }

  // Summary
  const successful = results.filter((r) => r.success);
  const failed = results.filter((r) => !r.success);

  console.log('=== Summary ===');
  console.log(`Successful: ${successful.length}`);
  console.log(`Failed: ${failed.length}`);
  console.log(`Total: ${results.length}`);

  if (failed.length > 0) {
    console.log('\nFailed tenants:');
    for (const f of failed) {
      console.log(`  - ${f.tenantName} (${f.tenantId}): ${f.error}`);
    }
  }
}

async function provisionSingleTenant(tenantId: string): Promise<void> {
  console.log(`=== Provisioning Tenant: ${tenantId} ===\n`);

  // Check if Chatwoot is configured
  if (!chatwootPlatformService.isConfigured()) {
    console.error('ERROR: Chatwoot is not configured.');
    process.exit(1);
  }

  // Get tenant
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: {
      chatwootConnections: true,
    },
  });

  if (!tenant) {
    console.error(`ERROR: Tenant not found: ${tenantId}`);
    process.exit(1);
  }

  console.log(`Tenant: ${tenant.name}`);

  if (tenant.chatwootConnections.length > 0) {
    console.log(`Already provisioned with Chatwoot Account #${tenant.chatwootConnections[0].accountId}`);
    return;
  }

  const result = await tenantProvisioningService.retryProvisioning(tenantId);

  if (result.success) {
    console.log(`\nSUCCESS: Chatwoot Account #${result.chatwootAccountId}`);
  } else {
    console.log(`\nFAILED: ${result.error}`);
    process.exit(1);
  }
}

// CLI handling
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const tenantIndex = args.indexOf('--tenant');

  try {
    if (tenantIndex !== -1 && args[tenantIndex + 1]) {
      await provisionSingleTenant(args[tenantIndex + 1]);
    } else {
      await provisionAllTenants(dryRun);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
