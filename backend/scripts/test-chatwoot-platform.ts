/**
 * Test script for Chatwoot Platform Service
 *
 * Run with: npx ts-node scripts/test-chatwoot-platform.ts
 */

import 'dotenv/config';
import { chatwootPlatformService } from '../src/modules/chatwoot/chatwoot.platform.service.js';

async function test() {
  console.log('Testing Chatwoot Platform Service...\n');

  // Test 1: Check if configured
  console.log('1. Checking configuration...');
  console.log(`   Configured: ${chatwootPlatformService.isConfigured()}`);

  if (!chatwootPlatformService.isConfigured()) {
    console.log('\n   ERROR: Chatwoot not configured. Check CHATWOOT_BASE_URL and CHATWOOT_PLATFORM_API_KEY in .env');
    process.exit(1);
  }

  // Test 2: Test connection
  console.log('\n2. Testing connection...');
  const connectionTest = await chatwootPlatformService.testConnection();
  console.log(`   Success: ${connectionTest.success}`);
  if (connectionTest.error) {
    console.log(`   Error: ${connectionTest.error}`);
    process.exit(1);
  }

  // Test 3: Create a test account
  console.log('\n3. Creating test account...');
  const account = await chatwootPlatformService.createAccount('Test Tenant ' + Date.now());
  console.log(`   Account ID: ${account.id}`);
  console.log(`   Account Name: ${account.name}`);

  // Test 4: Create account user
  console.log('\n4. Creating account user...');
  const accountUser = await chatwootPlatformService.createAccountUser(
    account.id,
    `test-${Date.now()}@example.com`,
    'Test User',
    'administrator'
  );
  console.log(`   User ID: ${accountUser.user_id}`);
  console.log(`   Account User ID: ${accountUser.id}`);
  if (accountUser.access_token) {
    console.log(`   Access Token: ${accountUser.access_token.substring(0, 10)}...`);
  } else {
    console.log('   Access Token: (not returned in response - will be available via user login)');
  }

  // Test 5: Get webhook URL
  console.log('\n5. Webhook URL...');
  const webhookUrl = chatwootPlatformService.getZorahWebhookUrl(account.id);
  console.log(`   URL: ${webhookUrl}`);

  // Cleanup: Delete test account
  console.log('\n6. Cleaning up (deleting test account)...');
  await chatwootPlatformService.deleteAccount(account.id);
  console.log('   Deleted.');

  console.log('\n✓ All tests passed!');
}

test().catch((error) => {
  console.error('\n✗ Test failed:', error.message);
  process.exit(1);
});
