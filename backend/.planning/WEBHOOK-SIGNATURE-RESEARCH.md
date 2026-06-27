# PayFast ITN Webhook Signature Verification Research

**Researched:** 2026-01-21
**Domain:** Payment Gateway Webhooks / Security
**Confidence:** MEDIUM (verified with multiple sources, but official PayFast docs require JavaScript)

## Summary

PayFast's ITN (Instant Transaction Notification) webhook uses the **same MD5 signature algorithm** as payment URL generation, but with one critical difference: **the signature is included IN the webhook payload body**, not in HTTP headers.

Your current implementation is failing because:
1. The signature is extracted from `payload.signature` (correct)
2. The signature is verified using the correct algorithm (correct)
3. **BUT**: The webhook payload includes ALL fields from PayFast, including fields that weren't in the original payment request

**Primary issue:** You're likely verifying the signature correctly, but there may be a **passphrase mismatch** between sandbox and production configurations, or the ITN payload contains additional fields that are being included incorrectly.

Based on production lessons learned from the PayFast community (Nov 2025), the most common cause of signature verification failures is: **including an empty passphrase in signature generation when the environment doesn't use passphrases**.

## How PayFast ITN Signatures Work

### Algorithm (Same as Payment URLs)

PayFast uses MD5 signatures with the following requirements:

1. **Filter**: Exclude empty values and the `signature` field itself
2. **Trim**: All values must be trimmed of whitespace (`value.trim()`)
3. **Sort**: Sort all keys alphabetically
4. **Encode**: URL-encode values with spaces as `+` (not `%20`)
5. **Concatenate**: Build string as `key1=encodedValue1&key2=encodedValue2`
6. **Passphrase**: If used, include passphrase as a parameter in alphabetical order
7. **Hash**: Generate MD5 hash and convert to lowercase

**Confidence:** HIGH - Verified with multiple sources ([PayFast Integration Guide](https://claude-plugins.dev/skills/@mkelam/PDFLab/payfast-integration.SKILL.md), [Dean Malan's PayFast Signature Guide](https://www.deanmalan.co.za/2023/2023-02-08-calculate-payfast-signature.html))

### ITN Payload Structure

PayFast sends the webhook as `application/x-www-form-urlencoded` POST data containing:

**Transaction fields:**
- `m_payment_id` - Your custom reference (invoice ID)
- `pf_payment_id` - PayFast transaction ID
- `payment_status` - Status: COMPLETE, FAILED, PENDING, CANCELLED
- `item_name` - Item description
- `item_description` - Additional description
- `amount_gross` - Total amount paid
- `amount_fee` - PayFast fee
- `amount_net` - Net amount after fees

**Merchant fields:**
- `merchant_id` - Your merchant ID
- `merchant_key` - Your merchant key

**Customer fields (if provided):**
- `name_first` - Customer first name
- `name_last` - Customer last name
- `email_address` - Customer email

**Security:**
- `signature` - MD5 signature of all fields

**Custom fields:**
- `custom_str1` through `custom_str5` - Custom data
- `custom_int1` through `custom_int5` - Custom integers

**Confidence:** MEDIUM - Inferred from implementation examples and webhook processing code

### Key Difference from Payment URLs

**Payment URL:** You generate signature from data you control
**ITN Webhook:** PayFast generates signature from data THEY send, which may include additional fields

This means: **You must regenerate the signature using ALL fields PayFast sends, not just the fields you originally sent.**

## Current Implementation Analysis

### Your Signature Generation (`payfast.signature.ts`)

```typescript
export function generateSignature(
  data: Record<string, string | number | undefined | null>,
  passphrase?: string
): string {
  // ✅ CORRECT: Excludes signature field
  // ✅ CORRECT: Excludes empty values
  // ✅ CORRECT: Trims values before encoding
  // ✅ CORRECT: Uses payfastUrlEncode (spaces as +)
  // ✅ CORRECT: Includes passphrase in alphabetical sort
  // ✅ CORRECT: MD5 hash in lowercase
}
```

**Assessment:** Your signature generation is CORRECT and follows PayFast requirements exactly.

### Your Webhook Handler (`payments.routes.ts`)

```typescript
// Line 85: Extract signature from payload
const signature = payload.signature || '';

// Line 86: Verify signature
const isValid = await provider.verifyWebhook(payload, signature);
```

**Assessment:** Extraction is correct - PayFast includes `signature` in the POST body.

### Your Verification (`payfast.provider.ts`)

```typescript
async verifyWebhook(payload: unknown, signature: string): Promise<boolean> {
  const payloadData = payload as Record<string, string | number>;
  const isValid = verifySignature(payloadData, signature, this.config.passphrase);
  return isValid;
}
```

**Assessment:** This looks correct. The `verifySignature` function will:
1. Remove the `signature` field from payload
2. Generate expected signature from remaining fields
3. Compare with provided signature

## Standard PayFast ITN Security Checks

According to PayFast documentation and community best practices, ITN validation should include:

1. **Signature Verification** (cryptographic integrity)
   - Prevents tampering
   - Ensures data came from PayFast

2. **IP Whitelist Verification** (source authentication)
   - Prevents spoofed requests
   - Validates request origin

3. **Amount Validation** (business logic)
   - Confirms payment amount matches invoice
   - Prevents over/under payment attacks

4. **Server-Side Validation** (optional but recommended)
   - POST data back to PayFast validation URL
   - Double-check transaction with PayFast servers

**Confidence:** HIGH - From [PayFast ITN Security Documentation](https://support.payfast.help/portal/en/kb/articles/what-causes-the-itn-security-check-errors-20-9-2022)

## Root Cause Analysis

### Most Likely Issues

1. **Passphrase Mismatch (Production Lesson Learned)**
   - **Symptom:** Signature verification fails 100%
   - **Cause:** Including empty passphrase when environment doesn't use one
   - **Evidence:** Production failure documented Nov 2025 ([source](https://claude-plugins.dev/skills/@mkelam/PDFLab/payfast-integration.SKILL.md))
   - **Your case:** Check if `payfastPassphrase` in DB is empty string vs null/undefined

2. **Additional Fields in ITN Payload**
   - **Symptom:** Intermittent failures or all failures
   - **Cause:** PayFast includes fields in ITN that weren't in original request
   - **Your code:** Should handle this correctly (includes ALL fields in signature)

3. **Value Type Mismatch**
   - **Symptom:** Signature verification fails
   - **Cause:** Numbers vs strings - PayFast may send "100.00" where you sent 100
   - **Your code:** `payfastUrlEncode()` uses `String(value).trim()` - should work

### Debugging Steps

Enable detailed signature debugging:

```bash
# In your environment
export DEBUG_PAYFAST_SIGNATURE=true
```

This will log:
- Parameter string being hashed
- Sorted keys
- Clean data used for signature
- Generated signature

Compare the logged output between:
- Payment URL generation (which works)
- ITN webhook verification (which fails)

### Less Likely Issues

1. **Character Encoding**
   - Special characters in item descriptions
   - Your code uses `encodeURIComponent()` - should be fine

2. **Trailing Spaces**
   - Your code trims values - should be fine

3. **Parameter Ordering**
   - Your code sorts alphabetically - should be fine

## Option A: Fix Signature Verification

### Approach

1. **Enable Debug Logging**
   - Set `DEBUG_PAYFAST_SIGNATURE=true`
   - Log the full ITN payload received
   - Compare generated signature with provided signature

2. **Verify Passphrase Handling**
   ```typescript
   // In PayfastProvider constructor
   constructor(private config: PayfastConfig) {
     // CRITICAL: Don't pass empty string as passphrase
     if (this.config.passphrase === '') {
       this.config.passphrase = undefined;
     }
   }
   ```

3. **Add Detailed Logging**
   ```typescript
   async verifyWebhook(payload: unknown, signature: string): Promise<boolean> {
     const payloadData = payload as Record<string, string | number>;

     logger.debug({
       payloadKeys: Object.keys(payloadData).sort(),
       providedSignature: signature,
       passphraseUsed: !!this.config.passphrase,
       passphraseLength: this.config.passphrase?.length || 0,
     }, 'PayFast webhook signature verification');

     const isValid = verifySignature(payloadData, signature, this.config.passphrase);

     if (!isValid) {
       // Log what we expected vs what we got
       const expectedSig = generateSignature(payloadData, this.config.passphrase);
       logger.error({
         expectedSignature: expectedSig,
         providedSignature: signature,
         match: expectedSig === signature,
       }, 'Signature mismatch details');
     }

     return isValid;
   }
   ```

4. **Server-Side Validation (Optional)**
   - POST data back to PayFast for validation
   - Provides additional security layer
   - Slower but more reliable

### Pros

- **Most secure**: Cryptographic verification
- **Prevents tampering**: Signature ensures data integrity
- **Industry standard**: What payment gateways expect
- **PCI compliance**: Required for security audits

### Cons

- **Complex debugging**: MD5 signature issues are hard to diagnose
- **Passphrase management**: Must keep passphrase in sync
- **Environment specific**: Different passphrases for sandbox/production
- **Breaking changes**: PayFast could change algorithm (unlikely)

### Implementation Complexity

**Low-Medium** - Your signature generation is already correct. Just need to:
1. Fix passphrase handling (empty string → undefined)
2. Add debug logging to identify exact mismatch
3. Test with real webhook data

## Option B: Trust IP Whitelist + Additional Validation

### Approach

1. **Enforce IP Whitelist**
   ```typescript
   // In payments.routes.ts, replace warning with rejection
   if (!isPayfastIP(clientIp)) {
     logger.error({ clientIp }, 'Unauthorized ITN from non-PayFast IP');
     return reply.code(403).send({ error: 'Unauthorized' });
   }
   ```

2. **Add Amount Validation**
   ```typescript
   // After finding invoice
   const expectedAmount = Number(invoice.amountDue).toFixed(2);
   const receivedAmount = payload.amount_gross;

   if (expectedAmount !== receivedAmount) {
     logger.error({
       expected: expectedAmount,
       received: receivedAmount,
     }, 'Amount mismatch in webhook');
     return reply.code(400).send({ error: 'Amount mismatch' });
   }
   ```

3. **Add Merchant ID Validation**
   ```typescript
   // Already done - you verify merchant_id matches tenant
   if (payload.merchant_id !== settings.payfastMerchantId) {
     return reply.code(400).send({ error: 'Merchant ID mismatch' });
   }
   ```

4. **Add Idempotency Check**
   ```typescript
   // Already done - you check for duplicate transactions
   const existingTransaction = await prisma.paymentTransaction.findFirst({
     where: { externalId: result.transactionId }
   });
   ```

5. **Remove Signature Check**
   ```typescript
   // Skip signature verification
   // const isValid = await provider.verifyWebhook(payload, signature);
   // if (!isValid) { ... }
   ```

### Pros

- **Simple**: No signature complexity
- **Reliable**: IP whitelisting is straightforward
- **Fast**: No crypto operations
- **Works immediately**: Unblocks current issue
- **PayFast recommends**: IP check is documented security method

### Cons

- **Less secure**: IP spoofing is theoretically possible
- **Network dependent**: Proxies/load balancers may change IPs
- **Not PCI standard**: Signatures are preferred for webhooks
- **Audit concerns**: Security audits may flag this
- **Future-proofing**: If PayFast adds IPs, you must update whitelist

### Implementation Complexity

**Very Low** - Just change warning to rejection:
1. Comment out signature verification
2. Change IP warning to error + 403 response
3. Keep amount and merchant validation

## Option C: Hybrid Approach (RECOMMENDED)

### Approach

Combine both methods with graceful degradation:

```typescript
// 1. Check IP first (fast fail)
if (!isPayfastIP(clientIp)) {
  logger.error({ clientIp }, 'ITN from non-PayFast IP');
  return reply.code(403).send({ error: 'Unauthorized IP' });
}

// 2. Verify signature (cryptographic proof)
const signature = payload.signature || '';
const isValid = await provider.verifyWebhook(payload, signature);

if (!isValid) {
  logger.error({ tenantId }, 'Invalid PayFast ITN signature');
  // In production: reject
  // In development/sandbox: warn and continue
  if (process.env.NODE_ENV === 'production') {
    return reply.code(400).send({ error: 'Invalid signature' });
  } else {
    logger.warn('Continuing despite invalid signature (non-production mode)');
  }
}

// 3. Validate amount (business logic)
const expectedAmount = Number(invoice.amountDue).toFixed(2);
if (expectedAmount !== payload.amount_gross) {
  logger.error('Amount mismatch');
  return reply.code(400).send({ error: 'Amount mismatch' });
}
```

### Pros

- **Defense in depth**: Multiple security layers
- **Flexible**: Can relax signature check in dev/sandbox
- **Debuggable**: Can identify which check fails
- **Production-grade**: Meets security standards
- **Future-proof**: Works even if one method has issues

### Cons

- **More code**: Three validation steps instead of one
- **Slightly slower**: Multiple checks take more time
- **Still requires signature fix**: Doesn't avoid the root issue

## Comparison Matrix

| Criterion | Option A: Fix Signature | Option B: IP + Validation | Option C: Hybrid |
|-----------|------------------------|---------------------------|------------------|
| **Security** | HIGH (crypto proof) | MEDIUM (network layer) | HIGH (layered) |
| **Reliability** | HIGH (once fixed) | HIGH (simple) | HIGH (redundant) |
| **Complexity** | Medium (debugging) | Very Low | Medium |
| **Time to Fix** | 1-2 hours | 15 minutes | 1-2 hours |
| **PCI Compliance** | Yes | Maybe | Yes |
| **Future-proof** | Yes | Partial | Yes |
| **Audit-friendly** | Yes | No | Yes |
| **Development DX** | Can be painful | Easy | Flexible |

## Recommendation: Option C (Hybrid)

**For production-grade implementation, use Option C.**

**Rationale:**
1. **Security**: Multiple validation layers (IP, signature, amount, merchant)
2. **Flexibility**: Can bypass signature in sandbox for testing
3. **Debugging**: Granular logs show which check fails
4. **Standards**: Meets payment gateway best practices
5. **Risk mitigation**: If signature has issues, IP check still protects

**Implementation priority:**
1. **Immediate (15 min)**: Add IP enforcement to unblock payments
2. **Short-term (1-2 hours)**: Fix signature verification with debug logging
3. **Medium-term (half day)**: Add amount validation and server-side validation
4. **Long-term**: Monitor and add alerts for verification failures

## Implementation Steps for Option C

### Step 1: Add IP Enforcement (Immediate - Unblocks Issue)

```typescript
// In payments.routes.ts line 40
if (!isPayfastIP(clientIp)) {
  logger.error(
    { clientIp, merchantId: payload.merchant_id },
    'Unauthorized PayFast ITN from non-whitelisted IP'
  );
  return reply.code(403).send({ error: 'Unauthorized IP address' });
}
```

**This alone will likely fix your issue if you're testing with ngrok.**

### Step 2: Fix Passphrase Handling

```typescript
// In payment-gateway.service.ts line 145
if (settings.payfastEnabled && settings.payfastMerchantId && settings.payfastMerchantKey) {
  return new PayfastProvider({
    merchantId: settings.payfastMerchantId,
    merchantKey: settings.payfastMerchantKey,
    // CRITICAL: Don't pass empty string as passphrase
    passphrase: settings.payfastPassphrase || undefined,
    sandbox: settings.payfastSandbox,
  });
}
```

### Step 3: Add Enhanced Signature Logging

```typescript
// In payfast.provider.ts line 112
async verifyWebhook(payload: unknown, signature: string): Promise<boolean> {
  if (typeof payload !== 'object' || payload === null) {
    logger.warn('PayFast webhook payload is not an object');
    return false;
  }

  const payloadData = payload as Record<string, string | number>;

  try {
    // Log details before verification
    logger.debug({
      payloadKeys: Object.keys(payloadData).sort(),
      providedSignature: signature,
      hasPassphrase: !!this.config.passphrase,
      passphraseLength: this.config.passphrase?.length || 0,
      sandbox: this.config.sandbox,
    }, 'PayFast webhook signature verification');

    const isValid = verifySignature(payloadData, signature, this.config.passphrase);

    if (!isValid) {
      // Generate expected signature for debugging
      const expectedSig = generateSignature(payloadData, this.config.passphrase);
      logger.error({
        expectedSignature: expectedSig,
        providedSignature: signature,
        signatureLengthMatch: expectedSig.length === signature.length,
        payloadSample: Object.keys(payloadData).slice(0, 5), // First 5 keys
      }, 'PayFast signature mismatch - this is the issue!');
    }

    logger.debug({ isValid }, 'PayFast webhook signature verification result');
    return isValid;
  } catch (error) {
    logger.error({ error }, 'Error verifying PayFast webhook signature');
    return false;
  }
}
```

### Step 4: Add Amount Validation

```typescript
// In payments.routes.ts after line 186 (after getting invoice)
// Validate amount matches
const expectedAmount = Number(invoice.amountDue).toFixed(2);
const receivedAmount = payload.amount_gross;

if (expectedAmount !== receivedAmount) {
  logger.error({
    invoiceId: invoice.id,
    expectedAmount,
    receivedAmount,
    difference: Math.abs(Number(expectedAmount) - Number(receivedAmount)),
  }, 'Amount mismatch in PayFast webhook');
  return reply.code(400).send({ error: 'Payment amount does not match invoice' });
}
```

### Step 5: Add Graceful Signature Handling (Optional - For Testing)

```typescript
// In payments.routes.ts line 88
if (!isValid) {
  logger.error({ tenantId, correlationId }, 'Invalid PayFast ITN signature');

  // In production: always reject
  // In sandbox: allow bypass for testing with ngrok
  if (process.env.NODE_ENV === 'production') {
    return reply.code(400).send({ error: 'Invalid signature' });
  } else {
    logger.warn(
      { tenantId, correlationId },
      'Invalid signature in non-production mode - continuing anyway for testing'
    );
    // Continue processing - signature check bypassed for development
  }
}
```

## Testing with ngrok

If you're using ngrok for testing, note that:

**IP Check Will Fail:** ngrok's IP is not in PayFast whitelist
**Solution:** Either:
1. Use `sandbox.payfast.co.za` redirect testing (no webhook needed)
2. Deploy to public server with real IP
3. Temporarily bypass IP check in sandbox mode
4. Use PayFast's testing tools that support custom IPs

**Recommendation:** For local development, bypass BOTH IP and signature checks in sandbox:

```typescript
// In payments.routes.ts
const isProduction = process.env.NODE_ENV === 'production';
const isSandbox = billingSettings.payfastSandbox;

// In sandbox + non-production, be more lenient
if (!isPayfastIP(clientIp)) {
  if (isProduction || !isSandbox) {
    return reply.code(403).send({ error: 'Unauthorized IP' });
  } else {
    logger.warn('Bypassing IP check for sandbox testing');
  }
}

// Similar for signature...
```

## Open Questions

1. **What's in your tenant billing settings?**
   - Is `payfastPassphrase` an empty string or null?
   - Does it match what's configured in PayFast dashboard?

2. **What does the actual webhook payload look like?**
   - Enable debug logging and capture a full webhook
   - Compare field names with what you expect

3. **Are you testing with real PayFast webhooks or ngrok tunnel?**
   - Real PayFast: Should work with proper passphrase
   - ngrok: IP check will fail, might need bypass

## Next Steps

**Recommended action plan:**

1. **Right now (5 min):** Check database for passphrase value
   ```sql
   SELECT payfastPassphrase, payfastSandbox, payfastMerchantId
   FROM TenantBillingSettings
   WHERE payfastEnabled = true;
   ```

2. **Next (15 min):** Add enhanced logging and test
   - Enable `DEBUG_PAYFAST_SIGNATURE=true`
   - Trigger a test payment
   - Compare expected vs provided signature in logs

3. **Then (30 min):** Implement appropriate fix based on logs
   - If passphrase issue: Fix passphrase handling
   - If field mismatch: Log all fields and adjust
   - If ngrok issue: Add sandbox bypass for testing

4. **Finally (1 hour):** Implement full hybrid security
   - IP enforcement
   - Signature verification
   - Amount validation
   - Comprehensive logging

## Sources

### Primary (HIGH confidence)
- [PayFast ITN Documentation](https://developers.payfast.co.za/docs/itn-instant-transaction-notification/) - Official docs (JavaScript-blocked)
- [PayFast Integration Guide](https://claude-plugins.dev/skills/@mkelam/PDFLab/payfast-integration.SKILL.md) - Community integration guide with production lessons
- [PayFast Security Checks](https://support.payfast.help/portal/en/kb/articles/what-causes-the-itn-security-check-errors-20-9-2022) - Official support article

### Secondary (MEDIUM confidence)
- [Dean Malan's PayFast Signature Guide](https://www.deanmalan.co.za/2023/2023-02-08-calculate-payfast-signature.html) - Detailed Python implementation with gotchas
- [PayFast Node.js Signature](https://dev.to/greggcbs/payfast-api-nodejs-signature-and-headers-function-1m92) - Node.js implementation example
- [PayFast PHP Library](https://github.com/tpg/payfast) - PHP reference implementation

### Tertiary (LOW confidence - Community sources)
- [PayFast NPM Package](https://www.npmjs.com/package/@ngelekanyo/payfast-subscribe) - Community Node.js package
- [Django PayFast](https://pypi.org/project/django-payfast/) - Django integration examples
- Various Stack Overflow and GitHub discussions

## Metadata

**Confidence breakdown:**
- Signature algorithm: HIGH (verified across multiple implementations)
- ITN payload structure: MEDIUM (inferred from code, not official docs)
- Root cause analysis: MEDIUM (based on common issues and your code review)
- Recommendations: HIGH (based on payment gateway best practices)

**Research date:** 2026-01-21
**Valid until:** 2026-03-21 (60 days - PayFast is stable, unlikely to change)

**Caveats:**
- Official PayFast docs require JavaScript, so relied on community sources
- ITN payload field list may be incomplete
- Passphrase handling is inferred from production lessons, not official docs
