/**
 * Debug Chatwoot API responses
 */

import 'dotenv/config';

async function debug(): Promise<void> {
  const baseUrl = process.env.CHATWOOT_BASE_URL;
  const apiKey = process.env.CHATWOOT_PLATFORM_API_KEY;

  console.log('Base URL:', baseUrl);
  console.log('API Key:', apiKey?.substring(0, 10) + '...');

  // List accounts
  console.log('\n1. Listing accounts...');
  const accountsRes = await fetch(`${baseUrl}/platform/api/v1/accounts`, {
    headers: { 'api_access_token': apiKey! },
  });
  const accounts = await accountsRes.json();
  console.log('Accounts:', JSON.stringify(accounts.slice(0, 2), null, 2));

  // Get first account
  const accountId = accounts[0]?.id;
  if (!accountId) {
    console.log('No accounts found');
    return;
  }

  // List account users
  console.log('\n2. Listing account users for account', accountId);
  const usersRes = await fetch(`${baseUrl}/platform/api/v1/accounts/${accountId}/account_users`, {
    headers: { 'api_access_token': apiKey! },
  });
  const users = await usersRes.json();
  console.log('Account Users:', JSON.stringify(users, null, 2));

  // Try to add a user
  console.log('\n3. Creating a test user...');
  const testEmail = `test-debug-${Date.now()}@example.com`;
  const createUserRes = await fetch(`${baseUrl}/platform/api/v1/users`, {
    method: 'POST',
    headers: {
      'api_access_token': apiKey!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: testEmail,
      name: 'Debug User',
      password: 'DebugPass123!@#',
    }),
  });
  const newUser = await createUserRes.json();
  console.log('New User:', JSON.stringify(newUser, null, 2));

  if (!newUser.id) {
    console.log('Failed to create user');
    return;
  }

  // Add user to account
  console.log('\n4. Adding user to account...');
  const addUserRes = await fetch(`${baseUrl}/platform/api/v1/accounts/${accountId}/account_users`, {
    method: 'POST',
    headers: {
      'api_access_token': apiKey!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user_id: newUser.id,
      role: 'administrator',
    }),
  });
  const accountUser = await addUserRes.json();
  console.log('Account User (with token?):', JSON.stringify(accountUser, null, 2));

  // Clean up
  console.log('\n5. Cleaning up...');
  await fetch(`${baseUrl}/platform/api/v1/accounts/${accountId}/account_users/${accountUser.id}`, {
    method: 'DELETE',
    headers: { 'api_access_token': apiKey! },
  });
  await fetch(`${baseUrl}/platform/api/v1/users/${newUser.id}`, {
    method: 'DELETE',
    headers: { 'api_access_token': apiKey! },
  });
  console.log('Cleaned up');
}

debug().catch(console.error);
