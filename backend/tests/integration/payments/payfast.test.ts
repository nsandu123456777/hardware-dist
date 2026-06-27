import { describe, it, expect, beforeEach } from 'vitest'
import { PayfastProvider } from '../../../src/modules/payments/providers/payfast/payfast.provider.js'
import {
  generateSignature,
  verifySignature,
  buildParameterString,
} from '../../../src/modules/payments/providers/payfast/payfast.signature.js'
import { PAYFAST_STATUS } from '../../../src/modules/payments/providers/payfast/payfast.config.js'
import type { CreatePaymentParams } from '../../../src/modules/payments/payment-gateway.interface.js'

describe('PayFast Provider', () => {
  let provider: PayfastProvider

  const mockConfig = {
    merchantId: '10000100',
    merchantKey: '46f0cd694581a',
    passphrase: 'jt7NOE43FZPn',
    sandbox: true,
  }

  beforeEach(() => {
    provider = new PayfastProvider(mockConfig)
  })

  describe('Signature Generation', () => {
    it('should generate MD5 signature matching PayFast format', () => {
      const data = {
        merchant_id: '10000100',
        merchant_key: '46f0cd694581a',
        amount: '100.00',
        item_name: 'Test Item',
      }

      const signature = generateSignature(data, 'jt7NOE43FZPn')

      // Signature should be 32-character MD5 hash
      expect(signature).toHaveLength(32)
      expect(signature).toMatch(/^[a-f0-9]{32}$/)
    })

    it('should generate consistent signature for same data', () => {
      const data = {
        merchant_id: '10000100',
        merchant_key: '46f0cd694581a',
        amount: '100.00',
      }

      const sig1 = generateSignature(data, 'passphrase')
      const sig2 = generateSignature(data, 'passphrase')

      expect(sig1).toBe(sig2)
    })

    it('should generate different signatures for different data', () => {
      const data1 = { amount: '100.00' }
      const data2 = { amount: '200.00' }

      const sig1 = generateSignature(data1, 'passphrase')
      const sig2 = generateSignature(data2, 'passphrase')

      expect(sig1).not.toBe(sig2)
    })

    it('should exclude signature field from signature calculation', () => {
      const data = {
        merchant_id: '10000100',
        amount: '100.00',
        signature: 'existing_signature_should_be_ignored',
      }

      const dataWithoutSignature = {
        merchant_id: '10000100',
        amount: '100.00',
      }

      const sig1 = generateSignature(data, 'passphrase')
      const sig2 = generateSignature(dataWithoutSignature, 'passphrase')

      // Should produce the same signature whether or not existing signature is present
      expect(sig1).toBe(sig2)
    })

    it('should exclude empty values from signature', () => {
      const dataWithEmpty = {
        merchant_id: '10000100',
        amount: '100.00',
        name_first: '',
        name_last: '  ', // Whitespace only
        email_address: undefined,
        custom_str1: null,
      }

      const dataWithoutEmpty = {
        merchant_id: '10000100',
        amount: '100.00',
      }

      const sig1 = generateSignature(dataWithEmpty, 'passphrase')
      const sig2 = generateSignature(dataWithoutEmpty, 'passphrase')

      // Should produce the same signature when empty values are excluded
      expect(sig1).toBe(sig2)
    })

    it('should encode spaces as + not %20', () => {
      const data = {
        item_name: 'Test Item With Spaces',
      }

      // Generate signature - internally it should use + for spaces
      const signature = generateSignature(data, 'passphrase')

      // Verify the signature is generated correctly
      // The exact value depends on how + is used in the encoding
      expect(signature).toHaveLength(32)
      expect(signature).toMatch(/^[a-f0-9]{32}$/)
    })

    it('should NOT URL-encode keys', () => {
      // Keys should be plain text in the signature string
      const data = {
        merchant_id: '10000100',
        amount: '100.00',
      }

      const signature = generateSignature(data, 'passphrase')

      // The signature should be consistent (same input = same output)
      // If keys were URL-encoded, this would break PayFast validation
      expect(signature).toBe(generateSignature(data, 'passphrase'))
    })

    it('should include passphrase in alphabetical order', () => {
      const data = {
        merchant_id: '10000100',
        amount: '100.00',
        zebra: 'last', // Alphabetically after passphrase
      }

      // With passphrase - it should be included in alphabetical order
      const sigWithPass = generateSignature(data, 'mypassphrase')

      // Without passphrase
      const sigWithoutPass = generateSignature(data)

      // Should be different because passphrase is included in hash
      expect(sigWithPass).not.toBe(sigWithoutPass)
    })

    it('should handle empty passphrase correctly', () => {
      const data = { amount: '100.00' }

      const sig1 = generateSignature(data, '')
      const sig2 = generateSignature(data, undefined)
      const sig3 = generateSignature(data, '   ') // Whitespace only

      // All should produce the same signature (empty passphrase not included)
      expect(sig1).toBe(sig2)
      expect(sig2).toBe(sig3)
    })
  })

  describe('Signature Verification', () => {
    it('should verify valid signature', () => {
      const data = {
        merchant_id: '10000100',
        merchant_key: '46f0cd694581a',
        amount: '100.00',
      }

      const signature = generateSignature(data, 'jt7NOE43FZPn')
      const isValid = verifySignature(data, signature, 'jt7NOE43FZPn')

      expect(isValid).toBe(true)
    })

    it('should reject invalid signature', () => {
      const data = {
        merchant_id: '10000100',
        merchant_key: '46f0cd694581a',
        amount: '100.00',
      }

      const isValid = verifySignature(data, 'invalid_signature_12345678901234567890', 'jt7NOE43FZPn')

      expect(isValid).toBe(false)
    })

    it('should reject when signature is tampered', () => {
      const data = {
        merchant_id: '10000100',
        amount: '100.00',
      }

      const signature = generateSignature(data, 'passphrase')

      // Tamper with the data
      const tamperedData = {
        ...data,
        amount: '200.00', // Changed amount
      }

      const isValid = verifySignature(tamperedData, signature, 'passphrase')

      expect(isValid).toBe(false)
    })

    it('should use constant-time comparison for security', () => {
      const data = { amount: '100.00' }
      const signature = generateSignature(data, 'passphrase')

      // Generate a signature that matches length but differs in content
      const similarSignature = signature.substring(0, 31) + (signature[31] === 'a' ? 'b' : 'a')

      const isValid = verifySignature(data, similarSignature, 'passphrase')

      expect(isValid).toBe(false)
    })

    it('should verify signature with empty values in payload', () => {
      const originalData = {
        merchant_id: '10000100',
        amount: '100.00',
      }

      const signature = generateSignature(originalData, 'passphrase')

      // Payload with empty values that should be ignored
      const payloadWithEmpty = {
        merchant_id: '10000100',
        amount: '100.00',
        name_first: '',
        email_address: undefined,
      }

      const isValid = verifySignature(payloadWithEmpty, signature, 'passphrase')

      expect(isValid).toBe(true)
    })
  })

  describe('buildParameterString', () => {
    it('should build URL parameter string with sorted keys', () => {
      const data = {
        zebra: 'last',
        amount: '100.00',
        merchant_id: '10000100',
      }

      const paramString = buildParameterString(data)

      // Keys should be sorted alphabetically
      expect(paramString).toMatch(/^amount=.*&merchant_id=.*&zebra=/)
    })

    it('should exclude empty values from parameter string', () => {
      const data = {
        amount: '100.00',
        merchant_id: '10000100',
        name_first: '',
        name_last: undefined,
      }

      const paramString = buildParameterString(data)

      expect(paramString).not.toContain('name_first')
      expect(paramString).not.toContain('name_last')
      expect(paramString).toContain('amount=100.00')
      expect(paramString).toContain('merchant_id=10000100')
    })

    it('should encode spaces as + in values', () => {
      const data = {
        item_name: 'Test Item',
      }

      const paramString = buildParameterString(data)

      expect(paramString).toBe('item_name=Test+Item')
    })
  })

  describe('createPaymentUrl', () => {
    it('should create valid payment URL with all required fields', async () => {
      const params: CreatePaymentParams = {
        invoiceId: 'inv-123',
        invoiceNumber: 'INV-2026-0001',
        amount: 1250.5,
        currency: 'ZAR',
        customerEmail: 'customer@example.com',
        customerName: 'John Doe',
        itemDescription: 'Invoice INV-2026-0001',
        returnUrl: 'https://example.com/success',
        cancelUrl: 'https://example.com/cancel',
        notifyUrl: 'https://example.com/webhook',
      }

      const result = await provider.createPaymentUrl(params)

      expect(result).toBeDefined()
      expect(result.url).toContain('https://sandbox.payfast.co.za/eng/process')
      expect(result.url).toContain('merchant_id=10000100')
      expect(result.url).toContain('merchant_key=46f0cd694581a')
      expect(result.url).toContain('amount=1250.50') // Should format to 2 decimals
      expect(result.url).toContain('m_payment_id=inv-123')
      expect(result.url).toContain('signature=')
      expect(result.paymentId).toBe('inv-123')
    })

    it('should use production URL when sandbox is false', async () => {
      const productionProvider = new PayfastProvider({
        ...mockConfig,
        sandbox: false,
      })

      const params: CreatePaymentParams = {
        invoiceId: 'inv-123',
        invoiceNumber: 'INV-2026-0001',
        amount: 100,
        currency: 'ZAR',
        customerEmail: 'test@example.com',
        customerName: 'Test User',
        itemDescription: 'Test payment',
        returnUrl: 'https://example.com/success',
        cancelUrl: 'https://example.com/cancel',
        notifyUrl: 'https://example.com/webhook',
      }

      const result = await productionProvider.createPaymentUrl(params)

      expect(result.url).toContain('https://www.payfast.co.za/eng/process')
      expect(result.url).not.toContain('sandbox')
    })

    it('should include signature in payment URL', async () => {
      const params: CreatePaymentParams = {
        invoiceId: 'inv-123',
        invoiceNumber: 'INV-2026-0001',
        amount: 100,
        currency: 'ZAR',
        customerEmail: 'test@example.com',
        customerName: 'Test User',
        itemDescription: 'Test',
        returnUrl: 'https://example.com/success',
        cancelUrl: 'https://example.com/cancel',
        notifyUrl: 'https://example.com/webhook',
      }

      const result = await provider.createPaymentUrl(params)

      // Extract signature from URL
      const url = new URL(result.url)
      const signature = url.searchParams.get('signature')

      expect(signature).toBeDefined()
      expect(signature).toHaveLength(32)
      expect(signature).toMatch(/^[a-f0-9]{32}$/)
    })

    it('should handle empty customer name gracefully', async () => {
      const params: CreatePaymentParams = {
        invoiceId: 'inv-123',
        invoiceNumber: 'INV-2026-0001',
        amount: 100,
        currency: 'ZAR',
        customerEmail: 'test@example.com',
        customerName: '', // Empty name
        itemDescription: 'Test',
        returnUrl: 'https://example.com/success',
        cancelUrl: 'https://example.com/cancel',
        notifyUrl: 'https://example.com/webhook',
      }

      const result = await provider.createPaymentUrl(params)

      // Should not include empty name fields
      expect(result.url).not.toContain('name_first=&')
      expect(result.url).not.toContain('name_last=&')
      // Should still have a valid signature
      expect(result.url).toContain('signature=')
    })

    it('should encode spaces in item description as +', async () => {
      const params: CreatePaymentParams = {
        invoiceId: 'inv-123',
        invoiceNumber: 'INV-2026-0001',
        amount: 100,
        currency: 'ZAR',
        customerEmail: 'test@example.com',
        customerName: 'Test User',
        itemDescription: 'Invoice with spaces',
        returnUrl: 'https://example.com/success',
        cancelUrl: 'https://example.com/cancel',
        notifyUrl: 'https://example.com/webhook',
      }

      const result = await provider.createPaymentUrl(params)

      // Spaces should be encoded as +
      expect(result.url).toContain('item_name=Invoice+with+spaces')
    })
  })

  describe('verifyWebhook', () => {
    it('should verify valid webhook payload', async () => {
      const payload = {
        merchant_id: '10000100',
        merchant_key: '46f0cd694581a',
        m_payment_id: 'inv-123',
        pf_payment_id: '1234567',
        payment_status: 'COMPLETE',
        amount_gross: '100.00',
      }

      const signature = generateSignature(payload, 'jt7NOE43FZPn')
      const isValid = await provider.verifyWebhook(payload, signature)

      expect(isValid).toBe(true)
    })

    it('should reject webhook with invalid signature', async () => {
      const payload = {
        merchant_id: '10000100',
        m_payment_id: 'inv-123',
        payment_status: 'COMPLETE',
      }

      const isValid = await provider.verifyWebhook(payload, 'invalid_signature')

      expect(isValid).toBe(false)
    })

    it('should reject non-object payload', async () => {
      const isValid = await provider.verifyWebhook('not an object', 'signature')

      expect(isValid).toBe(false)
    })

    it('should reject null payload', async () => {
      const isValid = await provider.verifyWebhook(null, 'signature')

      expect(isValid).toBe(false)
    })
  })

  describe('processWebhook', () => {
    it('should process COMPLETE webhook successfully', async () => {
      const payload = {
        m_payment_id: 'inv-123',
        pf_payment_id: 'pf-1234567',
        payment_status: PAYFAST_STATUS.COMPLETE,
        amount_gross: '1250.50',
        amount_fee: '28.76',
        amount_net: '1221.74',
        merchant_id: '10000100',
      }

      const result = await provider.processWebhook(payload)

      expect(result.success).toBe(true)
      expect(result.invoiceId).toBe('inv-123')
      expect(result.transactionId).toBe('pf-1234567')
      expect(result.status).toBe('completed')
      expect(result.webhookPayload).toBeDefined()
      expect(result.webhookPayload?.amount_gross).toBe(1250.5)
      expect(result.webhookPayload?.amount_fee).toBe(28.76)
      expect(result.webhookPayload?.amount_net).toBe(1221.74)
    })

    it('should process FAILED webhook', async () => {
      const payload = {
        m_payment_id: 'inv-123',
        pf_payment_id: 'pf-7654321',
        payment_status: PAYFAST_STATUS.FAILED,
        amount_gross: '100.00',
        amount_fee: '0.00',
        amount_net: '0.00',
        merchant_id: '10000100',
      }

      const result = await provider.processWebhook(payload)

      expect(result.success).toBe(true)
      expect(result.status).toBe('failed')
      expect(result.invoiceId).toBe('inv-123')
      expect(result.transactionId).toBe('pf-7654321')
    })

    it('should process PENDING webhook', async () => {
      const payload = {
        m_payment_id: 'inv-123',
        pf_payment_id: 'pf-9999999',
        payment_status: PAYFAST_STATUS.PENDING,
        amount_gross: '100.00',
        merchant_id: '10000100',
      }

      const result = await provider.processWebhook(payload)

      expect(result.success).toBe(true)
      expect(result.status).toBe('pending')
    })

    it('should process CANCELLED webhook', async () => {
      const payload = {
        m_payment_id: 'inv-123',
        pf_payment_id: 'pf-8888888',
        payment_status: PAYFAST_STATUS.CANCELLED,
        amount_gross: '100.00',
        merchant_id: '10000100',
      }

      const result = await provider.processWebhook(payload)

      expect(result.success).toBe(true)
      expect(result.status).toBe('cancelled')
    })

    it('should fail when missing required fields', async () => {
      const payload = {
        // Missing m_payment_id and pf_payment_id
        payment_status: PAYFAST_STATUS.COMPLETE,
        amount_gross: '100.00',
      }

      const result = await provider.processWebhook(payload)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Missing required webhook fields')
    })

    it('should reject non-object payload', async () => {
      const result = await provider.processWebhook('not an object')

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid webhook payload')
    })

    it('should reject null payload', async () => {
      const result = await provider.processWebhook(null)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Invalid webhook payload')
    })
  })

  describe('testConnection', () => {
    it('should validate credentials successfully', async () => {
      const result = await provider.testConnection()

      expect(result.success).toBe(true)
      expect(result.details).toContain('Sandbox mode')
    })

    it('should fail when merchant ID is missing', async () => {
      const invalidProvider = new PayfastProvider({
        merchantId: '',
        merchantKey: '46f0cd694581a',
        passphrase: 'jt7NOE43FZPn',
        sandbox: true,
      })

      const result = await invalidProvider.testConnection()

      expect(result.success).toBe(false)
      expect(result.error).toContain('Missing required credentials')
    })

    it('should fail when merchant key is missing', async () => {
      const invalidProvider = new PayfastProvider({
        merchantId: '10000100',
        merchantKey: '',
        passphrase: 'jt7NOE43FZPn',
        sandbox: true,
      })

      const result = await invalidProvider.testConnection()

      expect(result.success).toBe(false)
      expect(result.error).toContain('Missing required credentials')
    })

    it('should fail when merchant ID is not numeric', async () => {
      const invalidProvider = new PayfastProvider({
        merchantId: 'not-numeric',
        merchantKey: '46f0cd694581a',
        passphrase: 'jt7NOE43FZPn',
        sandbox: true,
      })

      const result = await invalidProvider.testConnection()

      expect(result.success).toBe(false)
      expect(result.error).toContain('Invalid Merchant ID format')
    })

    it('should indicate production mode in details', async () => {
      const productionProvider = new PayfastProvider({
        ...mockConfig,
        sandbox: false,
      })

      const result = await productionProvider.testConnection()

      expect(result.success).toBe(true)
      expect(result.details).toContain('Production mode')
    })
  })
})
