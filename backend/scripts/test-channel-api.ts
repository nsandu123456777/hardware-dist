/**
 * Test Channel API
 *
 * Tests the channel management API endpoints.
 * This script requires the server to be running.
 *
 * Usage:
 *   npx tsx scripts/test-channel-api.ts
 */

import 'dotenv/config';
import { prisma } from '../src/config/index.js';
import { buildApp } from '../src/app.js';
import type { FastifyInstance } from 'fastify';

async function testChannelApi(): Promise<void> {
  console.log('=== Testing Channel API ===\n');

  let app: FastifyInstance | null = null;

  try {
    // Build the app for testing
    app = await buildApp();

    // Get a test tenant and user
    const testTenantUser = await prisma.tenantUser.findFirst({
      where: { isOwner: true },
      include: {
        tenant: true,
        user: true,
      },
    });

    if (!testTenantUser) {
      console.error('No tenant found for testing');
      process.exit(1);
    }

    const tenantId = testTenantUser.tenantId;
    const userId = testTenantUser.userId;
    const userEmail = testTenantUser.user.email;

    console.log(`Using tenant: ${testTenantUser.tenant.name} (${tenantId})`);
    console.log(`Using user: ${userEmail}\n`);

    // Check if tenant has Chatwoot connection
    const connection = await prisma.chatwootConnection.findUnique({
      where: { tenantId },
    });

    if (!connection) {
      console.log('Tenant does not have Chatwoot connection - channels API will return error');
      console.log('This is expected for tenants without provisioning.\n');
    } else {
      console.log(`Chatwoot Account ID: ${connection.accountId}`);
      console.log(`Connection status: ${connection.status}\n`);
    }

    // Generate a JWT token for testing
    const token = app.jwt.sign(
      { userId, email: userEmail },
      { expiresIn: '1h' }
    );

    console.log('1. Testing GET /channels (list channels)...');
    const listResponse = await app.inject({
      method: 'GET',
      url: '/channels',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Tenant-ID': tenantId,
      },
    });

    console.log(`   Status: ${listResponse.statusCode}`);
    const listData = JSON.parse(listResponse.body);
    if (listResponse.statusCode === 200) {
      console.log(`   Channels found: ${listData.channels?.length || 0}`);
      if (listData.channels?.length > 0) {
        for (const channel of listData.channels) {
          console.log(`   - ${channel.name} (${channel.type}): ${channel.status}`);
        }
      }
    } else {
      console.log(`   Error: ${listData.error || listData.message}`);
    }
    console.log('');

    console.log('2. Testing POST /channels/sync (sync from Chatwoot)...');
    const syncResponse = await app.inject({
      method: 'POST',
      url: '/channels/sync',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Tenant-ID': tenantId,
      },
    });

    console.log(`   Status: ${syncResponse.statusCode}`);
    const syncData = JSON.parse(syncResponse.body);
    if (syncResponse.statusCode === 200) {
      console.log(`   Synced channels: ${syncData.channels?.length || 0}`);
    } else {
      console.log(`   Error: ${syncData.error || syncData.message}`);
    }
    console.log('');

    // Test connecting a web chat (this will actually create an inbox in Chatwoot)
    console.log('3. Testing POST /channels/chat (connect web chat)...');
    const chatResponse = await app.inject({
      method: 'POST',
      url: '/channels/chat',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Tenant-ID': tenantId,
        'Content-Type': 'application/json',
      },
      payload: {
        websiteUrl: 'https://test-zorah.example.com',
        welcomeTitle: 'Welcome to Zorah!',
        welcomeTagline: 'How can we help you today?',
        primaryColor: '#1F93FF',
      },
    });

    console.log(`   Status: ${chatResponse.statusCode}`);
    const chatData = JSON.parse(chatResponse.body);

    let createdChannelId: string | null = null;

    if (chatResponse.statusCode === 200) {
      createdChannelId = chatData.channel?.id;
      console.log(`   Channel ID: ${createdChannelId}`);
      console.log(`   Widget Token: ${chatData.widgetToken?.substring(0, 20)}...`);
      console.log(`   Widget Script Preview: ${chatData.widgetScript?.substring(0, 50)}...`);
    } else {
      console.log(`   Error: ${chatData.error || chatData.message}`);
    }
    console.log('');

    // If we created a channel, test getting it and the widget script
    if (createdChannelId) {
      console.log('4. Testing GET /channels/:id (get channel)...');
      const getResponse = await app.inject({
        method: 'GET',
        url: `/channels/${createdChannelId}`,
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Tenant-ID': tenantId,
        },
      });

      console.log(`   Status: ${getResponse.statusCode}`);
      const getData = JSON.parse(getResponse.body);
      if (getResponse.statusCode === 200) {
        console.log(`   Channel: ${getData.channel?.name}`);
        console.log(`   Type: ${getData.channel?.type}`);
        console.log(`   Status: ${getData.channel?.status}`);
      }
      console.log('');

      console.log('5. Testing GET /channels/:id/widget (get widget script)...');
      const widgetResponse = await app.inject({
        method: 'GET',
        url: `/channels/${createdChannelId}/widget`,
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Tenant-ID': tenantId,
        },
      });

      console.log(`   Status: ${widgetResponse.statusCode}`);
      const widgetData = JSON.parse(widgetResponse.body);
      if (widgetResponse.statusCode === 200) {
        console.log(`   Widget script length: ${widgetData.widgetScript?.length} chars`);
      }
      console.log('');

      // Clean up - disconnect the test channel
      console.log('6. Testing DELETE /channels/:id (disconnect channel)...');
      const deleteResponse = await app.inject({
        method: 'DELETE',
        url: `/channels/${createdChannelId}`,
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Tenant-ID': tenantId,
        },
      });

      console.log(`   Status: ${deleteResponse.statusCode}`);
      const deleteData = JSON.parse(deleteResponse.body);
      if (deleteResponse.statusCode === 200) {
        console.log(`   Success: ${deleteData.success}`);
      } else {
        console.log(`   Error: ${deleteData.error || deleteData.message}`);
      }
      console.log('');
    }

    // Test validation
    console.log('7. Testing validation (invalid SMS config)...');
    const invalidSmsResponse = await app.inject({
      method: 'POST',
      url: '/channels/sms',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Tenant-ID': tenantId,
        'Content-Type': 'application/json',
      },
      payload: {
        phoneNumber: 'not-a-valid-number',
        accountSid: 'invalid',
        authToken: 'short',
      },
    });

    console.log(`   Status: ${invalidSmsResponse.statusCode}`);
    const invalidData = JSON.parse(invalidSmsResponse.body);
    if (invalidSmsResponse.statusCode === 400) {
      console.log(`   Validation errors detected: ${Object.keys(invalidData.details || {}).length} fields`);
      for (const [field, errors] of Object.entries(invalidData.details || {})) {
        console.log(`   - ${field}: ${(errors as string[]).join(', ')}`);
      }
    }
    console.log('');

    console.log('=== Channel API Tests Complete ===');

  } catch (error: any) {
    console.error('Test failed:', error.message);
    process.exit(1);
  } finally {
    if (app) {
      await app.close();
    }
    await prisma.$disconnect();
  }
}

testChannelApi()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
