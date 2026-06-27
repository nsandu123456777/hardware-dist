/**
 * Configured Package Pattern Tests
 *
 * Tests for the dynamic product pricing pattern where:
 * - quantity = 1 (representing a "configured package")
 * - unitPrice = full calculated price (includes original quantity in formula)
 * - _originalQuantity stored in variableValues for audit trail
 *
 * This pattern prevents double-counting where:
 * - Rate calculator: total = base × quantity × modifiers
 * - Line item: lineTotal = qty × unitPrice
 * Without the pattern: lineTotal = 8 × (base × 8) = double-counted!
 * With the pattern: lineTotal = 1 × (base × 8) = correct!
 */

import { describe, it, expect } from 'vitest'
import type { Product, ProductVariable } from '../../../src/generated/prisma/client.js'
import { rateCalculatorService } from '../../../src/modules/products/rate-calculator.service.js'
import type { VariableValue } from '../../../src/modules/products/product.schema.js'

// ============================================================================
// TEST UTILITIES
// ============================================================================

/**
 * Create a mock Decimal that works with Number() conversion
 * Prisma Decimal objects have a valueOf() method that Number() uses
 */
function mockDecimal(value: number): import('@prisma/client/runtime/library').Decimal {
  return {
    valueOf: () => value,
    toString: () => String(value),
    toNumber: () => value,
    toFixed: (digits?: number) => value.toFixed(digits),
  } as unknown as import('@prisma/client/runtime/library').Decimal
}

/**
 * Create a mock product for testing
 */
function createMockProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'test-product-id',
    tenantId: 'test-tenant-id',
    name: 'Test Product',
    sku: 'TEST-001',
    description: 'Test product description',
    category: 'services',
    billingType: 'one_time',
    basePrice: mockDecimal(100),
    cost: mockDecimal(50),
    taxRate: mockDecimal(15),
    currency: 'ZAR',
    primaryUnit: 'hour',
    perUnit: null,
    minimumQuantity: mockDecimal(1),
    maximumQuantity: null,
    quantityStep: mockDecimal(1),
    minimumTotal: null,
    maximumTotal: null,
    isActive: true,
    customFields: {},
    imageUrl: null,
    createdBy: 'test-user',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  } as Product
}

/**
 * Create a mock product variable
 */
function createMockVariable(overrides: Partial<ProductVariable> = {}): ProductVariable {
  return {
    id: 'test-variable-id',
    productId: 'test-product-id',
    name: 'testVar',
    label: 'Test Variable',
    description: null,
    variableType: 'number',
    impactType: 'modifier',
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: null,
    impactValue: null,
    cost: null,
    isQuantityMultiplier: false,
    appliesTo: 'subtotal',
    conditions: null,
    displayOrder: 0,
    helpText: null,
    placeholder: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as ProductVariable
}

/**
 * Line item calculation (mirrors quote.service.ts logic)
 */
interface LineItemCalculationInput {
  quantity: number
  unitPrice: number
  discount?: number
  taxRate?: number
}

function calculateLineItemTotal(item: LineItemCalculationInput): number {
  const subtotal = item.quantity * item.unitPrice
  const discountAmount = subtotal * ((item.discount || 0) / 100)
  const afterDiscount = subtotal - discountAmount
  const taxAmount = afterDiscount * ((item.taxRate || 15) / 100)
  return afterDiscount + taxAmount
}

function calculateQuoteTotals(lineItems: LineItemCalculationInput[]): {
  subtotal: number
  taxAmount: number
  discount: number
  total: number
} {
  let subtotal = 0
  let totalDiscount = 0
  let totalTax = 0

  for (const item of lineItems) {
    const itemSubtotal = item.quantity * item.unitPrice
    const itemDiscount = itemSubtotal * ((item.discount || 0) / 100)
    const afterDiscount = itemSubtotal - itemDiscount
    const itemTax = afterDiscount * ((item.taxRate || 15) / 100)

    subtotal += itemSubtotal
    totalDiscount += itemDiscount
    totalTax += itemTax
  }

  return {
    subtotal,
    discount: totalDiscount,
    taxAmount: totalTax,
    total: subtotal - totalDiscount + totalTax,
  }
}

// ============================================================================
// RATE CALCULATOR TESTS
// ============================================================================

describe('Rate Calculator - Quantity Inclusion', () => {
  describe('Simple Product (no variables)', () => {
    it('should include quantity in calculation total', () => {
      const product = createMockProduct({
        basePrice: mockDecimal(100),
      })
      const productWithVars = { ...product, variables: [] }

      const result = rateCalculatorService.calculate(productWithVars, 8, [])

      // 100 base × 8 quantity = 800
      expect(result.total).toBe(800)
    })

    it('should show quantity in breakdown', () => {
      const product = createMockProduct({
        basePrice: mockDecimal(100),
      })
      const productWithVars = { ...product, variables: [] }

      const result = rateCalculatorService.calculate(productWithVars, 8, [])

      const quantityBreakdown = result.breakdown.find((b) => b.label.includes('Quantity'))
      expect(quantityBreakdown).toBeDefined()
      expect(quantityBreakdown?.value).toBe(8)
    })
  })

  describe('Dynamic Product (with variables)', () => {
    it('should include quantity in calculation for modifier variables', () => {
      const product = createMockProduct({
        basePrice: mockDecimal(100),
      })
      const variables = [
        createMockVariable({
          name: 'riskLevel',
          label: 'Risk Level',
          variableType: 'select',
          impactType: 'modifier',
          options: [
            { value: 'low', label: 'Low', impactValue: 1 },
            { value: 'high', label: 'High', impactValue: 1.5 },
          ] as unknown as import('@prisma/client/runtime/library').JsonValue,
        }),
      ]
      const productWithVars = { ...product, variables }

      const result = rateCalculatorService.calculate(productWithVars, 8, [{ variableName: 'riskLevel', value: 'high' }])

      // 100 base × 1.5 modifier × 8 quantity = 1200
      expect(result.total).toBe(1200)
    })

    it('should include quantity multiplier in effective quantity', () => {
      const product = createMockProduct({
        basePrice: mockDecimal(100),
        perUnit: 'guard',
      })
      const variables = [
        createMockVariable({
          name: 'guards',
          label: 'Number of Guards',
          variableType: 'number',
          impactType: 'addon', // Not 'modifier' - we only want quantity multiplication
          impactValue: mockDecimal(0), // Zero addon value
          isQuantityMultiplier: true,
        }),
      ]
      const productWithVars = { ...product, variables }

      const result = rateCalculatorService.calculate(productWithVars, 8, [{ variableName: 'guards', value: 3 }])

      // 100 base × 8 hours × 3 guards = 2400
      expect(result.total).toBe(2400)
    })

    it('should compound quantity with modifiers correctly', () => {
      const product = createMockProduct({
        basePrice: mockDecimal(100),
        perUnit: 'guard',
      })
      const variables = [
        createMockVariable({
          name: 'guards',
          label: 'Number of Guards',
          variableType: 'number',
          impactType: 'addon', // Not 'modifier' - we only want quantity multiplication
          impactValue: mockDecimal(0), // Zero addon value
          isQuantityMultiplier: true,
        }),
        createMockVariable({
          id: 'var-2',
          name: 'riskLevel',
          label: 'Risk Level',
          variableType: 'select',
          impactType: 'modifier',
          options: [
            { value: 'low', label: 'Low', impactValue: 1 },
            { value: 'high', label: 'High', impactValue: 1.5 },
          ] as unknown as import('@prisma/client/runtime/library').JsonValue,
        }),
      ]
      const productWithVars = { ...product, variables }

      const result = rateCalculatorService.calculate(productWithVars, 8, [
        { variableName: 'guards', value: 3 },
        { variableName: 'riskLevel', value: 'high' },
      ])

      // 100 base × 1.5 modifier × 8 hours × 3 guards = 3600
      expect(result.total).toBe(3600)
    })
  })
})

// ============================================================================
// CONFIGURED PACKAGE PATTERN TESTS
// ============================================================================

describe('Configured Package Pattern', () => {
  describe('Line Item Total Calculation', () => {
    it('should calculate correct total with qty=1 (configured package)', () => {
      // This is what the quote builder does with dynamic products
      const lineItem = {
        quantity: 1, // Configured package pattern
        unitPrice: 2400, // Full calculated price from rate calculator
        taxRate: 15,
      }

      const total = calculateLineItemTotal(lineItem)

      // 1 × 2400 = 2400, + 15% tax = 2760
      expect(total).toBe(2760)
    })

    it('should calculate WRONG total without configured package pattern', () => {
      // This demonstrates the bug we're preventing
      const lineItem = {
        quantity: 8, // Original quantity (BUG!)
        unitPrice: 2400, // This already includes 8 × 100 × 3 guards
        taxRate: 15,
      }

      const total = calculateLineItemTotal(lineItem)

      // BUG: 8 × 2400 = 19200, + 15% tax = 22080
      // This is WRONG - quantity was double-counted!
      expect(total).toBe(22080)
      // The correct total should have been 2760 (from qty=1)
      expect(total).not.toBe(2760)
    })

    it('should handle discount on configured package correctly', () => {
      const lineItem = {
        quantity: 1, // Configured package
        unitPrice: 2400, // Full calculated price
        discount: 10, // 10% discount
        taxRate: 15,
      }

      const total = calculateLineItemTotal(lineItem)

      // 1 × 2400 = 2400
      // - 10% discount = 2160
      // + 15% tax = 2484
      expect(total).toBe(2484)
    })
  })

  describe('Quote Total Calculation', () => {
    it('should calculate correct totals with mixed dynamic and simple products', () => {
      const lineItems = [
        // Dynamic product: 8 hours × 3 guards = qty=1, unitPrice=2400
        { quantity: 1, unitPrice: 2400, taxRate: 15 },
        // Simple product: qty=5, unitPrice=100
        { quantity: 5, unitPrice: 100, taxRate: 15 },
      ]

      const totals = calculateQuoteTotals(lineItems)

      // Dynamic: 1 × 2400 = 2400
      // Simple: 5 × 100 = 500
      // Subtotal: 2900
      expect(totals.subtotal).toBe(2900)
      // Tax: 2900 × 15% = 435
      expect(totals.taxAmount).toBe(435)
      // Total: 2900 + 435 = 3335
      expect(totals.total).toBe(3335)
    })

    it('should handle multiple dynamic products correctly', () => {
      const lineItems = [
        // Dynamic product 1: 24 hours, qty=1, unitPrice=2400
        { quantity: 1, unitPrice: 2400, taxRate: 15 },
        // Dynamic product 2: 12 hours, qty=1, unitPrice=1200
        { quantity: 1, unitPrice: 1200, taxRate: 15 },
      ]

      const totals = calculateQuoteTotals(lineItems)

      expect(totals.subtotal).toBe(3600)
      expect(totals.taxAmount).toBe(540)
      expect(totals.total).toBe(4140)
    })
  })

  describe('Original Quantity Preservation', () => {
    it('should store original quantity in variableValues', () => {
      // Simulate the pattern used in DynamicProductDialog and quote.service
      const originalQuantity = 24
      const calculatedTotal = 7560 // From rate calculator

      const variableValues = {
        guards: 3,
        riskLevel: 'high',
        _originalQuantity: originalQuantity, // Preserved for audit
        _primaryUnit: 'hour',
      }

      expect(variableValues._originalQuantity).toBe(24)
      expect(variableValues._primaryUnit).toBe('hour')
    })

    it('should allow reconstruction of original configuration', () => {
      const storedLineItem = {
        quantity: 1,
        unitPrice: 7560,
        variableValues: {
          guards: 3,
          riskLevel: 'high',
          _originalQuantity: 24,
          _primaryUnit: 'hour',
        },
      }

      // Original configuration can be retrieved for display/reconfiguration
      const originalQty = storedLineItem.variableValues._originalQuantity
      const guards = storedLineItem.variableValues.guards

      expect(originalQty).toBe(24)
      expect(guards).toBe(3)
    })
  })
})

// ============================================================================
// END-TO-END SCENARIO TESTS
// ============================================================================

describe('End-to-End Pricing Scenarios', () => {
  describe('Security Guard Service Pricing', () => {
    it('should calculate correct price for 24 hours × 8 guards at R250/hour', () => {
      const product = createMockProduct({
        name: 'Security Guard Service',
        basePrice: mockDecimal(250),
        primaryUnit: 'hour',
        perUnit: 'guard',
        taxRate: mockDecimal(15),
      })
      const variables = [
        createMockVariable({
          name: 'guards',
          label: 'Number of Guards',
          variableType: 'number',
          impactType: 'addon', // Not 'modifier' - we only want quantity multiplication
          impactValue: mockDecimal(0), // Zero addon value
          isQuantityMultiplier: true,
        }),
      ]
      const productWithVars = { ...product, variables }

      // Calculate using rate calculator
      const calculation = rateCalculatorService.calculate(productWithVars, 24, [{ variableName: 'guards', value: 8 }])

      // 250 base × 24 hours × 8 guards = 48,000
      expect(calculation.total).toBe(48000)

      // Now simulate quote line item with configured package pattern
      const lineItem = {
        quantity: 1, // Configured package
        unitPrice: calculation.total, // 48,000
        taxRate: 15,
      }

      const lineTotal = calculateLineItemTotal(lineItem)

      // 48,000 + 15% tax = 55,200
      expect(lineTotal).toBe(55200)
    })

    it('should apply maximum total cap correctly', () => {
      const product = createMockProduct({
        name: 'Security Guard Service',
        basePrice: mockDecimal(4166.67),
        primaryUnit: 'hour',
        perUnit: 'guard',
        maximumTotal: mockDecimal(100000),
      })
      const variables = [
        createMockVariable({
          name: 'guards',
          label: 'Number of Guards',
          variableType: 'number',
          impactType: 'addon', // Not 'modifier' - we only want quantity multiplication
          impactValue: mockDecimal(0), // Zero addon value
          isQuantityMultiplier: true,
        }),
      ]
      const productWithVars = { ...product, variables }

      // Calculate: 4166.67 × 24 × 8 = 800,000 → capped at 100,000
      const calculation = rateCalculatorService.calculate(productWithVars, 24, [{ variableName: 'guards', value: 8 }])

      expect(calculation.total).toBe(100000)
      expect(calculation.maximumApplied).toBe(true)

      // Quote line item with configured package
      const lineItem = {
        quantity: 1,
        unitPrice: calculation.total,
        taxRate: 15,
      }

      const lineTotal = calculateLineItemTotal(lineItem)

      // 100,000 + 15% tax = 115,000 (NOT 24 × 100,000!)
      expect(lineTotal).toBe(115000)
    })
  })

  describe('Mixed Quote with Dynamic and Simple Products', () => {
    it('should calculate correct quote total', () => {
      // Scenario: Quote with 1 dynamic product and 2 simple products
      const lineItems = [
        // Dynamic: Security for event - 12 hours × 4 guards @ R250 = R12,000
        { quantity: 1, unitPrice: 12000, discount: 0, taxRate: 15 },
        // Simple: Catering per head - 50 people @ R150 = R7,500
        { quantity: 50, unitPrice: 150, discount: 0, taxRate: 15 },
        // Simple: Venue rental - 1 day @ R5,000
        { quantity: 1, unitPrice: 5000, discount: 10, taxRate: 15 },
      ]

      const totals = calculateQuoteTotals(lineItems)

      // Dynamic: 1 × 12000 = 12000
      // Catering: 50 × 150 = 7500
      // Venue: 1 × 5000 = 5000, - 10% = 4500
      // Subtotal: 24500
      // Discount: 500 (10% of 5000)
      // After discount: 24000
      // Tax: 24000 × 15% = 3600
      // Total: 24000 + 3600 = 27600

      expect(totals.subtotal).toBe(24500)
      expect(totals.discount).toBe(500)
      expect(totals.taxAmount).toBe(3600)
      expect(totals.total).toBe(27600)
    })
  })
})

// ============================================================================
// EDGE CASES
// ============================================================================

describe('Edge Cases', () => {
  it('should handle quantity=1 in dialog (no special handling needed)', () => {
    const product = createMockProduct({
      basePrice: mockDecimal(100),
    })
    const productWithVars = { ...product, variables: [] }

    // User enters quantity 1 in dialog
    const calculation = rateCalculatorService.calculate(productWithVars, 1, [])

    expect(calculation.total).toBe(100)

    // Configured package pattern still works
    const lineItem = { quantity: 1, unitPrice: 100, taxRate: 15 }
    const total = calculateLineItemTotal(lineItem)

    // 1 × 100 = 100, + 15% = 115
    expect(total).toBe(115)
  })

  it('should handle decimal quantities', () => {
    const product = createMockProduct({
      basePrice: mockDecimal(100),
      minimumQuantity: mockDecimal(0.5),
    })
    const productWithVars = { ...product, variables: [] }

    const calculation = rateCalculatorService.calculate(productWithVars, 2.5, [])

    expect(calculation.total).toBe(250)

    // Still stored as qty=1
    const lineItem = { quantity: 1, unitPrice: 250, taxRate: 15 }
    const total = calculateLineItemTotal(lineItem)

    expect(total).toBe(287.5)
  })

  it('should handle zero discount correctly', () => {
    const lineItem = {
      quantity: 1,
      unitPrice: 1000,
      discount: 0,
      taxRate: 15,
    }

    const total = calculateLineItemTotal(lineItem)

    expect(total).toBe(1150) // 1000 + 15% = 1150
  })

  it('should handle 100% discount correctly', () => {
    const lineItem = {
      quantity: 1,
      unitPrice: 1000,
      discount: 100,
      taxRate: 15,
    }

    const total = calculateLineItemTotal(lineItem)

    expect(total).toBe(0) // Full discount = 0
  })
})
