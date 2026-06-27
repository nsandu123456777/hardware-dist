import { z } from 'zod'
import type { PaginationMeta } from '../../utils/pagination.js'

// ============================================
// Enums (must match Prisma enums)
// ============================================

export const productVariableTypes = ['number', 'select', 'boolean'] as const
export type ProductVariableType = (typeof productVariableTypes)[number]

export const productImpactTypes = ['modifier', 'per_unit_cost', 'addon', 'percentage', 'discount'] as const
export type ProductImpactType = (typeof productImpactTypes)[number]

// Percentage targeting
export const percentageAppliesToValues = ['subtotal', 'base_only', 'addons_only', 'before_discounts'] as const
export type PercentageAppliesTo = (typeof percentageAppliesToValues)[number]

// ============================================
// Enhanced Condition Operators
// ============================================

export const conditionOperators = [
  'equals',
  'not_equals',
  'gt', // greater than
  'gte', // greater than or equal
  'lt', // less than
  'lte', // less than or equal
  'in', // value in array
  'not_in', // value not in array
] as const
export type ConditionOperator = (typeof conditionOperators)[number]

// Variable condition schemas with enhanced operators
export const conditionMatchSchema = z.object({
  variableName: z.string(),
  operator: z.enum(conditionOperators).optional().default('equals'),
  value: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.union([z.string(), z.number()])), // For 'in' and 'not_in'
  ]),
  // Legacy support: 'equals' field maps to operator='equals' with value
  equals: z.union([z.string(), z.number(), z.boolean()]).optional(),
})

export const minMaxConditionSchema = conditionMatchSchema.extend({
  thenMin: z.number().optional(),
  thenMax: z.number().optional(),
})

export const variableConditionsSchema = z
  .object({
    showIf: conditionMatchSchema.optional(),
    requiredIf: conditionMatchSchema.optional(),
    minValueIf: minMaxConditionSchema.optional(),
    maxValueIf: minMaxConditionSchema.optional(),
  })
  .strict()

export type ConditionMatch = z.infer<typeof conditionMatchSchema>
export type MinMaxCondition = z.infer<typeof minMaxConditionSchema>
export type VariableConditions = z.infer<typeof variableConditionsSchema>

// ============================================
// Quantity Tier Pricing
// ============================================

export const quantityTierModes = ['per_unit', 'graduated'] as const
export type QuantityTierMode = (typeof quantityTierModes)[number]

export const quantityTierSchema = z.object({
  minQty: z.number().min(1),
  maxQty: z.number().nullable(), // null = unlimited
  unitPrice: z.number().min(0),
  label: z.string().max(100).optional(), // e.g., "Bulk discount"
})

export type QuantityTier = z.infer<typeof quantityTierSchema>

export const updateQuantityTiersSchema = z.object({
  tiers: z.array(quantityTierSchema).min(1).max(20),
  mode: z.enum(quantityTierModes).optional().default('per_unit'),
})

export type UpdateQuantityTiersInput = z.infer<typeof updateQuantityTiersSchema>

export const productCategories = ['services', 'software', 'hardware', 'subscription', 'other'] as const
export type ProductCategory = (typeof productCategories)[number]

export const productBillingTypes = ['one_time', 'recurring'] as const
export type ProductBillingType = (typeof productBillingTypes)[number]

// Product type filter for list query
export const productTypeFilter = ['simple', 'dynamic', 'all'] as const
export type ProductTypeFilter = (typeof productTypeFilter)[number]

// ============================================
// Variable Schemas
// ============================================

// Validation rules schema (for number type)
export const validationRulesSchema = z
  .object({
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().optional(),
  })
  .optional()

// Select option schema
export const selectOptionSchema = z.object({
  value: z.string(),
  label: z.string(),
  impactValue: z.number().optional(), // Override impact for this option
  cost: z.number().optional(), // Cost for this option (for margin calculation)
})

// Create variable schema
export const createProductVariableSchema = z.object({
  name: z
    .string()
    .min(1, 'Variable name is required')
    .max(100)
    .regex(/^[a-z_][a-z0-9_]*$/i, 'Name must be alphanumeric with underscores'),
  label: z.string().min(1, 'Variable label is required').max(200),
  description: z.string().max(500).optional().nullable(),
  variableType: z.enum(productVariableTypes),
  impactType: z.enum(productImpactTypes),
  isRequired: z.boolean().optional().default(true),
  defaultValue: z.any().optional().nullable(), // Type depends on variableType
  options: z.array(selectOptionSchema).optional().nullable(), // For 'select' type
  validationRules: validationRulesSchema.nullable(),
  impactValue: z.coerce.number().optional().nullable(), // For number/boolean types
  cost: z.coerce.number().optional().nullable(), // Cost for margin calculation
  isQuantityMultiplier: z.boolean().optional().default(false),
  appliesTo: z.enum(percentageAppliesToValues).optional().nullable(),
  conditions: variableConditionsSchema.optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  helpText: z.string().max(500).optional().nullable(),
  placeholder: z.string().max(200).optional().nullable(),
})

// Update variable schema (all optional)
export const updateProductVariableSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z_][a-z0-9_]*$/i)
    .optional(),
  label: z.string().min(1).max(200).optional(),
  description: z.string().max(500).optional().nullable(),
  variableType: z.enum(productVariableTypes).optional(),
  impactType: z.enum(productImpactTypes).optional(),
  isRequired: z.boolean().optional(),
  defaultValue: z.any().optional().nullable(),
  options: z.array(selectOptionSchema).optional().nullable(),
  validationRules: validationRulesSchema.nullable(),
  impactValue: z.coerce.number().optional().nullable(),
  cost: z.coerce.number().optional().nullable(),
  isQuantityMultiplier: z.boolean().optional(),
  appliesTo: z.enum(percentageAppliesToValues).optional().nullable(),
  conditions: variableConditionsSchema.optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  helpText: z.string().max(500).optional().nullable(),
  placeholder: z.string().max(200).optional().nullable(),
})

// ============================================
// Product Schemas
// ============================================

// Create product schema (unified: supports both simple and dynamic products)
export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  sku: z.string().max(100).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  category: z.enum(productCategories).optional().default('other'),
  billingType: z.enum(productBillingTypes).optional().default('one_time'),

  // Base pricing
  basePrice: z.coerce.number().min(0).optional().default(0),
  cost: z.coerce.number().min(0).optional().default(0),
  taxRate: z.coerce.number().min(0).max(100).optional().default(15),
  currency: z.string().length(3).optional().default('ZAR'),

  // Unit configuration
  primaryUnit: z.string().max(50).optional().default('unit'),
  perUnit: z.string().max(50).optional().nullable(),
  minimumQuantity: z.coerce.number().min(0).optional().default(1),
  maximumQuantity: z.coerce.number().min(0).optional().nullable(),
  quantityStep: z.coerce.number().min(0).optional().default(1),

  // Pricing limits
  minimumTotal: z.coerce.number().min(0).optional().nullable(),
  maximumTotal: z.coerce.number().min(0).optional().nullable(),

  // Status and metadata
  isActive: z.boolean().optional().default(true),
  imageUrl: z.string().url().max(500).optional().nullable(),
  customFields: z.record(z.unknown()).optional().default({}),

  // Variables (optional - if empty, it's a simple product)
  variables: z.array(createProductVariableSchema).optional().default([]),
})

// Update product schema (all optional)
export const updateProductSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  sku: z.string().max(100).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  category: z.enum(productCategories).optional(),
  billingType: z.enum(productBillingTypes).optional(),

  basePrice: z.coerce.number().min(0).optional(),
  cost: z.coerce.number().min(0).optional(),
  taxRate: z.coerce.number().min(0).max(100).optional(),
  currency: z.string().length(3).optional(),

  primaryUnit: z.string().max(50).optional(),
  perUnit: z.string().max(50).optional().nullable(),
  minimumQuantity: z.coerce.number().min(0).optional(),
  maximumQuantity: z.coerce.number().min(0).optional().nullable(),
  quantityStep: z.coerce.number().min(0).optional(),

  minimumTotal: z.coerce.number().min(0).optional().nullable(),
  maximumTotal: z.coerce.number().min(0).optional().nullable(),

  isActive: z.boolean().optional(),
  imageUrl: z.string().url().max(500).optional().nullable(),
  customFields: z.record(z.unknown()).optional(),
})

// List products query schema
export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().max(200).optional(),
  category: z.enum(productCategories).optional(),
  billingType: z.enum(productBillingTypes).optional(),
  isActive: z.coerce.boolean().optional(),
  // Type filter: 'simple' (no variables), 'dynamic' (has variables), 'all'
  type: z.enum(productTypeFilter).optional().default('all'),
  sortBy: z.string().optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
})

// ============================================
// Calculate Price Schemas
// ============================================

// Variable value for calculation
export const variableValueSchema = z.object({
  variableName: z.string(),
  value: z.union([z.number(), z.string(), z.boolean()]),
})

// Calculate price request schema
export const calculatePriceSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().min(0),
  variableValues: z.array(variableValueSchema).optional().default([]),
})

// Bulk calculate price schema
export const bulkCalculatePriceSchema = z.object({
  items: z.array(calculatePriceSchema).min(1).max(100),
})

// ============================================
// Types
// ============================================

export type CreateProductVariableInput = z.infer<typeof createProductVariableSchema>
export type UpdateProductVariableInput = z.infer<typeof updateProductVariableSchema>
export type CreateProductInput = z.infer<typeof createProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>
export type CalculatePriceInput = z.infer<typeof calculatePriceSchema>
export type BulkCalculatePriceInput = z.infer<typeof bulkCalculatePriceSchema>
export type VariableValue = z.infer<typeof variableValueSchema>
export type SelectOption = z.infer<typeof selectOptionSchema>
export type ValidationRules = z.infer<typeof validationRulesSchema>

// ============================================
// Response Types
// ============================================

export interface ProductVariableResponse {
  id: string
  productId: string
  name: string
  label: string
  description: string | null
  variableType: ProductVariableType
  impactType: ProductImpactType
  isRequired: boolean
  defaultValue: unknown
  options: SelectOption[] | null
  validationRules: ValidationRules | null
  impactValue: number | null
  cost: number | null
  isQuantityMultiplier: boolean
  appliesTo: PercentageAppliesTo | null
  conditions: VariableConditions | null
  displayOrder: number
  helpText: string | null
  placeholder: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ProductResponse {
  id: string
  name: string
  sku: string | null
  description: string | null
  category: ProductCategory
  billingType: ProductBillingType
  basePrice: number
  cost: number
  taxRate: number
  currency: string
  primaryUnit: string
  perUnit: string | null
  minimumQuantity: number
  maximumQuantity: number | null
  quantityStep: number
  minimumTotal: number | null
  maximumTotal: number | null
  // Quantity tier pricing
  quantityTiers: QuantityTier[] | null
  quantityTierMode: QuantityTierMode | null
  isActive: boolean
  imageUrl: string | null
  customFields: Record<string, unknown>
  variables: ProductVariableResponse[]
  // Computed property to indicate product type
  productType: 'simple' | 'dynamic'
  createdBy: string
  createdAt: Date
  updatedAt: Date
}

export interface ListProductsResponse {
  products: ProductResponse[]
  pagination: PaginationMeta
}

// ============================================
// Calculation Response Types
// ============================================

export interface CalculationBreakdownItem {
  label: string
  type: 'base' | 'modifier' | 'per_unit_cost' | 'addon' | 'percentage' | 'discount'
  variableName?: string
  value: number
  calculation: string
}

export interface CostBreakdown {
  baseCost: number
  variableCosts: number
  totalCost: number
  totalCostForQuantity: number
}

export interface MarginInfo {
  amount: number
  percentage: number
}

export interface QuantityTierApplied {
  tierIndex: number
  minQty: number
  maxQty: number | null
  unitPrice: number
  label?: string
  quantity: number
  amount: number
}

export interface CalculatePriceResponse {
  productId: string
  productName: string
  quantity: number
  primaryUnit: string
  perUnit: string | null
  basePrice: number
  modifiedBase: number
  perUnitCosts: number
  addons: number
  subtotal: number
  discountAmount: number
  discountedSubtotal: number
  percentageAdjustments: number
  total: number
  taxAmount: number
  grandTotal: number
  costBreakdown: CostBreakdown
  margin: MarginInfo
  breakdown: CalculationBreakdownItem[]
  variableValues: Record<string, unknown>
  minimumApplied: boolean
  maximumApplied: boolean
  // Quantity tier information (if applied)
  quantityTiersApplied?: QuantityTierApplied[]
}

export interface BulkCalculatePriceResponse {
  results: CalculatePriceResponse[]
  combinedTotal: number
  combinedTaxAmount: number
  combinedGrandTotal: number
}

// ============================================
// Stats, Deals, Activity Response Types
// ============================================

export interface ProductStatsResponse {
  timesSold: number
  revenue: number
  avgDealSize: number
  margin: number
  thisMonth: {
    count: number
    revenue: number
  }
  thisQuarter: {
    count: number
    revenue: number
  }
  thisYear: {
    count: number
    revenue: number
  }
}

export interface ProductDealResponse {
  id: string
  name: string
  value: number
  stage: {
    id: string
    name: string
  }
  isWon: boolean | null
  isLost: boolean | null
  quantity: number
  lineItemTotal: number
  createdAt: Date
}

export interface ProductActivityResponse {
  id: string
  action: string
  dealName: string | null
  dealId: string | null
  quoteName: string | null
  quoteId: string | null
  createdAt: Date
}
