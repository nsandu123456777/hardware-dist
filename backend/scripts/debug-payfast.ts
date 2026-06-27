import { prisma } from '../src/config/index.js';
import { generateSignature, buildParameterString } from '../src/modules/payments/providers/payfast/payfast.signature.js';

async function debug() {
  const settings = await prisma.tenantBillingSettings.findFirst();

  console.log('\n=== PayFast Settings ===');
  console.log('- Enabled:', settings?.payfastEnabled);
  console.log('- Merchant ID:', settings?.payfastMerchantId);
  console.log('- Merchant Key:', settings?.payfastMerchantKey);
  console.log('- Passphrase:', settings?.payfastPassphrase ? `"${settings.payfastPassphrase}" (${settings.payfastPassphrase.length} chars)` : '(not set)');
  console.log('- Sandbox:', settings?.payfastSandbox);

  // Test signature generation with these credentials
  if (settings?.payfastMerchantId && settings?.payfastMerchantKey) {
    console.log('\n=== Test Signature Generation ===');

    const testData = {
      merchant_id: settings.payfastMerchantId,
      merchant_key: settings.payfastMerchantKey,
      amount: '100.00',
      item_name: 'Test Invoice',
      item_description: 'Payment for INV-2026-0001',
      return_url: 'https://example.com/success',
      cancel_url: 'https://example.com/cancel',
      notify_url: 'https://example.com/webhook',
      name_first: 'John',
      name_last: 'Doe',
      email_address: 'john@example.com',
      m_payment_id: 'test-123',
      custom_str1: 'INV-2026-0001',
    };

    console.log('\nTest Data:', testData);

    const signature = generateSignature(testData, settings.payfastPassphrase || undefined);
    console.log('\nGenerated Signature:', signature);

    const paramString = buildParameterString({ ...testData, signature });
    console.log('\nParameter String:\n', paramString);

    const fullUrl = `https://sandbox.payfast.co.za/eng/process?${paramString}`;
    console.log('\nFull URL:\n', fullUrl);

    // Also show what the param string looks like before signature
    console.log('\n=== Debug: String being hashed ===');
    const sortedKeys = Object.keys(testData).sort();
    const paramStringForHash = sortedKeys
      .map((key) => {
        const value = testData[key as keyof typeof testData];
        return `${key}=${encodeURIComponent(String(value)).replace(/%20/g, '+')}`;
      })
      .join('&');

    // Add passphrase if exists
    const withPassphrase = settings.payfastPassphrase
      ? `${paramStringForHash}&passphrase=${encodeURIComponent(settings.payfastPassphrase).replace(/%20/g, '+')}`
      : paramStringForHash;

    console.log('String being hashed:\n', withPassphrase);
  }

  await prisma.$disconnect();
}

debug().catch(console.error);
