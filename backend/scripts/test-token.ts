/**
 * Test Chatwoot Token
 * Verifies that the stored access tokens are valid.
 */

import 'dotenv/config';
import { prisma } from '../src/config/index.js';

async function testToken(): Promise<void> {
  const conn = await prisma.chatwootConnection.findFirst({
    include: { tenant: true },
  });

  if (!conn) {
    console.log('No connection found');
    process.exit(1);
  }

  console.log('Connection:', conn.tenant.name);
  console.log('Account ID:', conn.accountId);
  console.log('Token (first 20 chars):', conn.apiAccessToken?.substring(0, 20));

  // Test the token
  const testUrl = `${conn.baseUrl}/api/v1/accounts/${conn.accountId}/inboxes`;
  const response = await fetch(testUrl, {
    headers: { 'api_access_token': conn.apiAccessToken },
  });

  console.log('API Response Status:', response.status);

  if (response.ok) {
    const data = await response.json();
    console.log('Inboxes:', data.payload?.length || 0);
  } else {
    const error = await response.text();
    console.log('Error:', error);
  }

  await prisma.$disconnect();
}

testToken();
