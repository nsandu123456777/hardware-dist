#!/usr/bin/env npx tsx
/**
 * Verify that Chatwoot tokens are properly encrypted in the database.
 */

import { prisma } from '../src/config/index.js';
import { isEncrypted, safeDecrypt } from '../src/utils/encryption.js';

async function main() {
  console.log('Verifying Chatwoot token encryption...\n');

  const connections = await prisma.chatwootConnection.findMany({
    select: {
      id: true,
      name: true,
      apiAccessToken: true,
      webhookSecret: true,
    },
    take: 3,
  });

  if (connections.length === 0) {
    console.log('No Chatwoot connections found.');
    await prisma.$disconnect();
    return;
  }

  console.log(`Checking ${connections.length} connection(s):\n`);

  for (const conn of connections) {
    console.log(`Connection: ${conn.name} (${conn.id})`);

    const tokenEncrypted = isEncrypted(conn.apiAccessToken);
    const secretEncrypted = isEncrypted(conn.webhookSecret);

    console.log(`  apiAccessToken encrypted: ${tokenEncrypted ? '✅ Yes' : '❌ No'}`);
    console.log(`  webhookSecret encrypted:  ${secretEncrypted ? '✅ Yes' : '❌ No'}`);

    // Verify decryption works
    if (tokenEncrypted && conn.apiAccessToken) {
      const decrypted = safeDecrypt(conn.apiAccessToken);
      console.log(`  Token decrypts correctly:  ${decrypted && decrypted !== conn.apiAccessToken ? '✅ Yes' : '❌ No'}`);
    }

    console.log('');
  }

  console.log('Verification complete.');
  await prisma.$disconnect();
}

main().catch(console.error);
