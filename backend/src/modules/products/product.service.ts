import type { FastifyRequest } from 'fastify'
import { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, ConflictError, BadRequestError } from '../../utils/errors.js'
import { rateCalculatorService } from './rate-calculator.service.js'
import type {
  CreateProductInput,
  UpdateProductInput,
  ListProductsQuery,
  CreateProductVariableInput,
  UpdateProductVariableInput,
  CalculatePriceInput,
  BulkCalculatePriceInput,
  ProductResponse,
  ProductVariableResponse,
  CalculatePriceResponse,
  BulkCalculatePriceResponse,
  ProductStatsResponse,
  ProductDealResponse,
  ProductActivityResponse,
  ListProductsResponse,
  UpdateQuantityTiersInput,
  QuantityTier,
  QuantityTierMode,
  SelectOption,
  ValidationRules,
  PercentageAppliesTo,
  VariableConditions,
} from './product.schema.js'

// Prisma include configuration for products with variables
const productIncludes = {
  variables: {
    orderBy: { displayOrder: 'asc' as const },
  },
} satisfies Prisma.ProductInclude

// Type for Product with included variables from Prisma
type ProductWithVariables = Prisma.ProductGetPayload<{ include: typeof productIncludes }>

// Type for standalone ProductVariable from Prisma
type PrismaProductVariable = Prisma.ProductVariableGetPayload<object>

// Transform Prisma model to response
function toProductResponse(product: ProductWithVariables): ProductResponse {
  const variables = (product.variables || []).map(toVariableResponse)
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    description: product.description,
    category: product.category,
    billingType: product.billingType,
    basePrice: Number(product.basePrice),
    cost: Number(product.cost),
    taxRate: Number(product.taxRate),
    currency: product.currency,
    primaryUnit: product.primaryUnit,
    perUnit: product.perUnit,
    minimumQuantity: Number(product.minimumQuantity),
    maximumQuantity: product.maximumQuantity ? Number(product.maximumQuantity) : null,
    quantityStep: Number(product.quantityStep),
    minimumTotal: product.minimumTotal ? Number(product.minimumTotal) : null,
    maximumTotal: product.maximumTotal ? Number(product.maximumTotal) : null,
    // Quantity tier pricing
    quantityTiers: product.quantityTiers as QuantityTier[] | null,
    quantityTierMode: product.quantityTierMode as QuantityTierMode | null,
    isActive: product.isActive,
    imageUrl: product.imageUrl,
    customFields: product.customFields as Record<string, unknown>,
    variables,
    // Product type is determined by whether it has variables
    productType: variables.length > 0 ? 'dynamic' : 'simple',
    createdBy: product.createdBy,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  }
}

function toVariableResponse(variable: PrismaProductVariable): ProductVariableResponse {
  return {
    id: variable.id,
    productId: variable.productId,
    name: variable.name,
    label: variable.label,
    description: variable.description,
    variableType: variable.variableType,
    impactType: variable.impactType,
    isRequired: variable.isRequired,
    defaultValue: variable.defaultValue,
    // Cast JSON fields from Prisma's JsonValue to their expected types
    options: variable.options as SelectOption[] | null,
    validationRules: variable.validationRules as ValidationRules | null,
    impactValue: variable.impactValue ? Number(variable.impactValue) : null,
    cost: variable.cost ? Number(variable.cost) : null,
    isQuantityMultiplier: variable.isQuantityMultiplier,
    appliesTo: variable.appliesTo as PercentageAppliesTo | null,
    conditions: variable.conditions as VariableConditions | null,
    displayOrder: variable.displayOrder,
    helpText: variable.helpText,
    placeholder: variable.placeholder,
    createdAt: variable.createdAt,
    updatedAt: variable.updatedAt,
  }
}

/**
 * Validate that only one variable has isQuantityMultiplier = true
 */
function validateQuantityMultipliers(
  variables: { isQuantityMultiplier?: boolean; name: string; label: string }[]
): void {
  const multipliers = variables.filter((v) => v.isQuantityMultiplier === true)
  if (multipliers.length > 1) {
    const names = multipliers.map((v) => v.label || v.name).join(', ')
    throw new BadRequestError(
      `Only one variable can be a quantity multiplier. Found ${multipliers.length}: ${names}. ` +
        `Multiple quantity multipliers would compound (multiply together), which is usually not intended.`
    )
  }
}

/**
 * Validate discount variables have values in 0-100 range
 */
function validateDiscountValues(
  variables: {
    name: string
    label: string
    impactType: string
    impactValue?: number | null
    options?: SelectOption[] | null
  }[]
): void {
  for (const variable of variables) {
    if (variable.impactType !== 'discount') continue

    if (variable.impactValue !== null && variable.impactValue !== undefined) {
      if (variable.impactValue < 0 || variable.impactValue > 100) {
        throw new BadRequestError(
          `Discount values must be between 0 and 100. Variable "${variable.label}" has value ${variable.impactValue}. ` +
            `For free items, use 100%.`
        )
      }
    }

    if (variable.options && Array.isArray(variable.options)) {
      for (const option of variable.options) {
        if (option.impactValue !== undefined && (option.impactValue < 0 || option.impactValue > 100)) {
          throw new BadRequestError(
            `Discount values must be between 0 and 100. Variable "${variable.label}" option "${option.label}" has value ${option.impactValue}. ` +
              `For free items, use 100%.`
          )
        }
      }
    }
  }
}

export class ProductService {
  // ==========================================
  // Product CRUD
  // ==========================================

  /**
   * List products with filters and pagination
   * Supports type filter: 'simple' (no variables), 'dynamic' (has variables), 'all'
   */
  async list(request: FastifyRequest, query: ListProductsQuery): Promise<ListProductsResponse> {
    const tenantId = request.tenant!.id
    const { page, limit, search, category, billingType, isActive, type, sortBy, sortOrder } = query

    const where: any = {
      tenantId,
      deletedAt: null,
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (category) where.category = category
    if (billingType) where.billingType = billingType
    if (isActive !== undefined) where.isActive = isActive

    // Type filter: simple = no variables, dynamic = has variables
    if (type === 'simple') {
      where.variables = { none: {} }
    } else if (type === 'dynamic') {
      where.variables = { some: {} }
    }
    // 'all' = no filter

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productIncludes,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
    ])

    return {
      products: items.map(toProductResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get a single product by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<ProductResponse> {
    const tenantId = request.tenant!.id

    const item = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: productIncludes,
    })

    if (!item) {
      throw new NotFoundError('Product', id)
    }

    return toProductResponse(item)
  }

  /**
   * Create a new product (simple or dynamic based on variables)
   */
  async create(request: FastifyRequest, data: CreateProductInput): Promise<ProductResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Validate quantity multipliers and discount values
    if (data.variables && data.variables.length > 0) {
      validateQuantityMultipliers(data.variables)
      validateDiscountValues(data.variables)
    }

    // Check for duplicate SKU if provided
    if (data.sku) {
      const existing = await prisma.product.findFirst({
        where: { tenantId, sku: data.sku, deletedAt: null },
      })
      if (existing) {
        throw new ConflictError(`Product with SKU "${data.sku}" already exists`)
      }
    }

    // Create product with variables in a transaction
    const item = await prisma.product.create({
      data: {
        tenantId,
        name: data.name,
        sku: data.sku,
        description: data.description,
        category: data.category,
        billingType: data.billingType,
        basePrice: data.basePrice,
        cost: data.cost,
        taxRate: data.taxRate,
        currency: data.currency,
        primaryUnit: data.primaryUnit,
        perUnit: data.perUnit,
        minimumQuantity: data.minimumQuantity,
        maximumQuantity: data.maximumQuantity,
        quantityStep: data.quantityStep,
        minimumTotal: data.minimumTotal,
        maximumTotal: data.maximumTotal,
        isActive: data.isActive,
        imageUrl: data.imageUrl,
        customFields: (data.customFields ?? {}) as object,
        createdBy: userId,
        variables: {
          create: (data.variables || []).map((v, index) => ({
            name: v.name,
            label: v.label,
            description: v.description,
            variableType: v.variableType,
            impactType: v.impactType,
            isRequired: v.isRequired,
            defaultValue: v.defaultValue !== undefined ? (v.defaultValue as object) : undefined,
            options: v.options !== undefined ? (v.options as object) : undefined,
            validationRules: v.validationRules !== undefined ? (v.validationRules as object) : undefined,
            impactValue: v.impactValue,
            cost: v.cost,
            isQuantityMultiplier: v.isQuantityMultiplier,
            appliesTo: v.appliesTo,
            conditions: v.conditions !== undefined ? (v.conditions as object) : undefined,
            displayOrder: v.displayOrder ?? index,
            helpText: v.helpText,
            placeholder: v.placeholder,
          })),
        },
      },
      include: productIncludes,
    })

    return toProductResponse(item)
  }

  /**
   * Update a product
   */
  async update(request: FastifyRequest, id: string, data: UpdateProductInput): Promise<ProductResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Product', id)
    }

    // Check for duplicate SKU if changing
    if (data.sku && data.sku !== existing.sku) {
      const duplicate = await prisma.product.findFirst({
        where: { tenantId, sku: data.sku, deletedAt: null, id: { not: id } },
      })
      if (duplicate) {
        throw new ConflictError(`Product with SKU "${data.sku}" already exists`)
      }
    }

    const item = await prisma.product.update({
      where: { id },
      data: {
        name: data.name,
        sku: data.sku,
        description: data.description,
        category: data.category,
        billingType: data.billingType,
        basePrice: data.basePrice,
        cost: data.cost,
        taxRate: data.taxRate,
        currency: data.currency,
        primaryUnit: data.primaryUnit,
        perUnit: data.perUnit,
        minimumQuantity: data.minimumQuantity,
        maximumQuantity: data.maximumQuantity,
        quantityStep: data.quantityStep,
        minimumTotal: data.minimumTotal,
        maximumTotal: data.maximumTotal,
        isActive: data.isActive,
        imageUrl: data.imageUrl,
        customFields: data.customFields !== undefined ? (data.customFields as object) : undefined,
      },
      include: productIncludes,
    })

    return toProductResponse(item)
  }

  /**
   * Delete a product (soft delete)
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const existing = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Product', id)
    }

    await prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Duplicate a product (including variables)
   */
  async duplicate(request: FastifyRequest, id: string): Promise<ProductResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const existing = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: productIncludes,
    })

    if (!existing) {
      throw new NotFoundError('Product', id)
    }

    // Generate unique name and SKU
    const copyName = `${existing.name} (Copy)`
    const copySku = existing.sku ? `${existing.sku}-copy-${Date.now()}` : null

    const item = await prisma.product.create({
      data: {
        tenantId,
        name: copyName,
        sku: copySku,
        description: existing.description,
        category: existing.category,
        billingType: existing.billingType,
        basePrice: existing.basePrice,
        cost: existing.cost,
        taxRate: existing.taxRate,
        currency: existing.currency,
        primaryUnit: existing.primaryUnit,
        perUnit: existing.perUnit,
        minimumQuantity: existing.minimumQuantity,
        maximumQuantity: existing.maximumQuantity,
        quantityStep: existing.quantityStep,
        minimumTotal: existing.minimumTotal,
        maximumTotal: existing.maximumTotal,
        isActive: existing.isActive,
        imageUrl: existing.imageUrl,
        customFields: existing.customFields as object,
        createdBy: userId,
        variables: {
          create: existing.variables.map((v) => ({
            name: v.name,
            label: v.label,
            description: v.description,
            variableType: v.variableType,
            impactType: v.impactType,
            isRequired: v.isRequired,
            defaultValue: v.defaultValue !== null ? (v.defaultValue as object) : undefined,
            options: v.options !== null ? (v.options as object) : undefined,
            validationRules: v.validationRules !== null ? (v.validationRules as object) : undefined,
            impactValue: v.impactValue,
            cost: v.cost,
            isQuantityMultiplier: v.isQuantityMultiplier,
            appliesTo: v.appliesTo,
            conditions: v.conditions !== null ? (v.conditions as object) : undefined,
            displayOrder: v.displayOrder,
            helpText: v.helpText,
            placeholder: v.placeholder,
          })),
        },
      },
      include: productIncludes,
    })

    return toProductResponse(item)
  }

  // ==========================================
  // Variable CRUD
  // ==========================================

  /**
   * Add a variable to a product
   */
  async addVariable(
    request: FastifyRequest,
    productId: string,
    data: CreateProductVariableInput
  ): Promise<ProductVariableResponse> {
    const tenantId = request.tenant!.id

    const item = await prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
      include: { variables: true },
    })

    if (!item) {
      throw new NotFoundError('Product', productId)
    }

    // Check for duplicate variable name
    const existingVar = await prisma.productVariable.findFirst({
      where: { productId, name: data.name },
    })

    if (existingVar) {
      throw new ConflictError(`Variable with name "${data.name}" already exists`)
    }

    // Validate quantity multipliers
    if (data.isQuantityMultiplier) {
      const allVariables = [...item.variables, data]
      validateQuantityMultipliers(allVariables)
    }

    // Validate discount values
    validateDiscountValues([data])

    const variable = await prisma.productVariable.create({
      data: {
        productId,
        name: data.name,
        label: data.label,
        description: data.description,
        variableType: data.variableType,
        impactType: data.impactType,
        isRequired: data.isRequired,
        defaultValue: data.defaultValue !== undefined ? (data.defaultValue as object) : undefined,
        options: data.options !== undefined ? (data.options as object) : undefined,
        validationRules: data.validationRules !== undefined ? (data.validationRules as object) : undefined,
        impactValue: data.impactValue,
        cost: data.cost,
        isQuantityMultiplier: data.isQuantityMultiplier,
        appliesTo: data.appliesTo,
        conditions: data.conditions !== undefined ? (data.conditions as object) : undefined,
        displayOrder: data.displayOrder,
        helpText: data.helpText,
        placeholder: data.placeholder,
      },
    })

    return toVariableResponse(variable)
  }

  /**
   * Update a variable
   */
  async updateVariable(
    request: FastifyRequest,
    productId: string,
    variableId: string,
    data: UpdateProductVariableInput
  ): Promise<ProductVariableResponse> {
    const tenantId = request.tenant!.id

    // Verify product ownership and get all variables for validation
    const item = await prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
      include: { variables: true },
    })

    if (!item) {
      throw new NotFoundError('Product', productId)
    }

    const existing = await prisma.productVariable.findFirst({
      where: { id: variableId, productId },
    })

    if (!existing) {
      throw new NotFoundError('ProductVariable', variableId)
    }

    // Check for duplicate name if changing
    if (data.name && data.name !== existing.name) {
      const duplicate = await prisma.productVariable.findFirst({
        where: { productId, name: data.name, id: { not: variableId } },
      })
      if (duplicate) {
        throw new ConflictError(`Variable with name "${data.name}" already exists`)
      }
    }

    // Validate quantity multipliers if changing isQuantityMultiplier to true
    if (data.isQuantityMultiplier === true && !existing.isQuantityMultiplier) {
      const simulatedVariables = item.variables.map((v) =>
        v.id === variableId ? { ...v, isQuantityMultiplier: true } : v
      )
      validateQuantityMultipliers(simulatedVariables)
    }

    // Validate discount values if impactType is discount
    const effectiveImpactType = data.impactType ?? existing.impactType
    if (effectiveImpactType === 'discount') {
      validateDiscountValues([
        {
          name: data.name ?? existing.name,
          label: data.label ?? existing.label,
          impactType: effectiveImpactType,
          impactValue:
            data.impactValue !== undefined
              ? data.impactValue
              : existing.impactValue
                ? Number(existing.impactValue)
                : null,
          options: data.options !== undefined ? data.options : (existing.options as SelectOption[] | null),
        },
      ])
    }

    const variable = await prisma.productVariable.update({
      where: { id: variableId },
      data: {
        name: data.name,
        label: data.label,
        description: data.description,
        variableType: data.variableType,
        impactType: data.impactType,
        isRequired: data.isRequired,
        defaultValue: data.defaultValue !== undefined ? (data.defaultValue as object) : undefined,
        options: data.options !== undefined ? (data.options as object) : undefined,
        validationRules: data.validationRules !== undefined ? (data.validationRules as object) : undefined,
        impactValue: data.impactValue,
        cost: data.cost,
        isQuantityMultiplier: data.isQuantityMultiplier,
        appliesTo: data.appliesTo,
        conditions: data.conditions !== undefined ? (data.conditions as object) : undefined,
        displayOrder: data.displayOrder,
        helpText: data.helpText,
        placeholder: data.placeholder,
      },
    })

    return toVariableResponse(variable)
  }

  /**
   * Delete a variable
   */
  async deleteVariable(request: FastifyRequest, productId: string, variableId: string): Promise<void> {
    const tenantId = request.tenant!.id

    // Verify product ownership
    const item = await prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
    })

    if (!item) {
      throw new NotFoundError('Product', productId)
    }

    const existing = await prisma.productVariable.findFirst({
      where: { id: variableId, productId },
    })

    if (!existing) {
      throw new NotFoundError('ProductVariable', variableId)
    }

    await prisma.productVariable.delete({
      where: { id: variableId },
    })
  }

  /**
   * Reorder variables
   */
  async reorderVariables(
    request: FastifyRequest,
    productId: string,
    variableIds: string[]
  ): Promise<ProductVariableResponse[]> {
    const tenantId = request.tenant!.id

    // Verify product ownership
    const item = await prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
      include: { variables: true },
    })

    if (!item) {
      throw new NotFoundError('Product', productId)
    }

    // Validate all variable IDs belong to this product
    const itemVariableIds = new Set(item.variables.map((v) => v.id))
    for (const varId of variableIds) {
      if (!itemVariableIds.has(varId)) {
        throw new BadRequestError(`Variable ${varId} does not belong to this product`)
      }
    }

    // Update display order
    await prisma.$transaction(
      variableIds.map((varId, index) =>
        prisma.productVariable.update({
          where: { id: varId },
          data: { displayOrder: index },
        })
      )
    )

    // Fetch updated variables
    const variables = await prisma.productVariable.findMany({
      where: { productId },
      orderBy: { displayOrder: 'asc' },
    })

    return variables.map(toVariableResponse)
  }

  // ==========================================
  // Price Calculation
  // ==========================================

  /**
   * Calculate price for a product
   */
  async calculatePrice(request: FastifyRequest, data: CalculatePriceInput): Promise<CalculatePriceResponse> {
    const tenantId = request.tenant!.id

    const item = await prisma.product.findFirst({
      where: { id: data.productId, tenantId, deletedAt: null },
      include: productIncludes,
    })

    if (!item) {
      throw new NotFoundError('Product', data.productId)
    }

    return rateCalculatorService.calculate(item, data.quantity, data.variableValues)
  }

  /**
   * Bulk calculate prices for multiple products
   */
  async bulkCalculatePrice(
    request: FastifyRequest,
    data: BulkCalculatePriceInput
  ): Promise<BulkCalculatePriceResponse> {
    const tenantId = request.tenant!.id

    // Fetch all products at once
    const itemIds = [...new Set(data.items.map((i) => i.productId))]
    const items = await prisma.product.findMany({
      where: { id: { in: itemIds }, tenantId, deletedAt: null },
      include: productIncludes,
    })

    const itemMap = new Map(items.map((i) => [i.id, i]))

    // Calculate prices
    const results: CalculatePriceResponse[] = []
    for (const itemData of data.items) {
      const item = itemMap.get(itemData.productId)
      if (!item) {
        throw new NotFoundError('Product', itemData.productId)
      }
      results.push(rateCalculatorService.calculate(item, itemData.quantity, itemData.variableValues))
    }

    // Calculate combined totals
    const combinedTotal = results.reduce((sum, r) => sum + r.total, 0)
    const combinedTaxAmount = results.reduce((sum, r) => sum + r.taxAmount, 0)
    const combinedGrandTotal = results.reduce((sum, r) => sum + r.grandTotal, 0)

    return {
      results,
      combinedTotal,
      combinedTaxAmount,
      combinedGrandTotal,
    }
  }

  /**
   * Get price description for a product
   */
  async getPriceDescription(request: FastifyRequest, id: string): Promise<string> {
    const tenantId = request.tenant!.id

    const item = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: productIncludes,
    })

    if (!item) {
      throw new NotFoundError('Product', id)
    }

    return rateCalculatorService.generatePriceDescription(item)
  }

  // ==========================================
  // Stats, Deals, Activity
  // ==========================================

  /**
   * Get product statistics (sales, revenue, etc.)
   */
  async getStats(request: FastifyRequest, id: string): Promise<ProductStatsResponse> {
    const tenantId = request.tenant!.id

    // Verify product exists
    const product = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!product) {
      throw new NotFoundError('Product', id)
    }

    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfQuarter = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)
    const startOfYear = new Date(now.getFullYear(), 0, 1)

    // Get all line items for this product from accepted quotes
    const lineItems = await prisma.quoteLineItem.findMany({
      where: {
        productId: id,
        quote: {
          tenantId,
          status: 'accepted',
          deletedAt: null,
        },
      },
      include: {
        quote: {
          select: {
            id: true,
            status: true,
            respondedAt: true,
            deal: {
              select: {
                id: true,
                value: true,
              },
            },
          },
        },
      },
    })

    // Calculate aggregates
    let totalSold = 0
    let totalRevenue = 0
    const dealValues: number[] = []
    let thisMonthCount = 0
    let thisMonthRevenue = 0
    let thisQuarterCount = 0
    let thisQuarterRevenue = 0
    let thisYearCount = 0
    let thisYearRevenue = 0

    for (const item of lineItems) {
      const quantity = typeof item.quantity === 'number' ? item.quantity : item.quantity.toNumber()
      const lineTotal = item.total.toNumber()
      const respondedAt = item.quote.respondedAt

      totalSold += quantity
      totalRevenue += lineTotal

      if (item.quote.deal) {
        dealValues.push(item.quote.deal.value.toNumber())
      }

      // Time-based aggregation
      if (respondedAt) {
        if (respondedAt >= startOfMonth) {
          thisMonthCount += quantity
          thisMonthRevenue += lineTotal
        }
        if (respondedAt >= startOfQuarter) {
          thisQuarterCount += quantity
          thisQuarterRevenue += lineTotal
        }
        if (respondedAt >= startOfYear) {
          thisYearCount += quantity
          thisYearRevenue += lineTotal
        }
      }
    }

    // Calculate margin: (basePrice - cost) / basePrice * 100
    const basePrice = Number(product.basePrice)
    const cost = Number(product.cost)
    const margin = basePrice > 0 ? ((basePrice - cost) / basePrice) * 100 : 0

    // Calculate average deal size (unique deals)
    const avgDealSize = dealValues.length > 0 ? dealValues.reduce((a, b) => a + b, 0) / dealValues.length : 0

    return {
      timesSold: totalSold,
      revenue: totalRevenue,
      avgDealSize,
      margin,
      thisMonth: {
        count: thisMonthCount,
        revenue: thisMonthRevenue,
      },
      thisQuarter: {
        count: thisQuarterCount,
        revenue: thisQuarterRevenue,
      },
      thisYear: {
        count: thisYearCount,
        revenue: thisYearRevenue,
      },
    }
  }

  /**
   * Get deals that include this product
   */
  async getDeals(request: FastifyRequest, id: string): Promise<ProductDealResponse[]> {
    const tenantId = request.tenant!.id

    // Verify product exists
    const product = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!product) {
      throw new NotFoundError('Product', id)
    }

    // Find quotes with this product that are linked to deals
    const quotes = await prisma.quote.findMany({
      where: {
        tenantId,
        deletedAt: null,
        dealId: { not: null },
        lineItems: {
          some: {
            productId: id,
          },
        },
      },
      include: {
        deal: {
          include: {
            stage: {
              select: { id: true, name: true },
            },
          },
        },
        lineItems: {
          where: { productId: id },
          select: {
            quantity: true,
            total: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    return quotes
      .filter((q) => q.deal !== null)
      .map((quote) => {
        const deal = quote.deal!
        const totalQuantity = quote.lineItems.reduce(
          (sum, li) => sum + (typeof li.quantity === 'number' ? li.quantity : li.quantity.toNumber()),
          0
        )
        const totalLineItemValue = quote.lineItems.reduce((sum, li) => sum + li.total.toNumber(), 0)

        return {
          id: deal.id,
          name: deal.name,
          value: deal.value.toNumber(),
          stage: deal.stage,
          isWon: deal.isWon,
          isLost: deal.isLost,
          quantity: totalQuantity,
          lineItemTotal: totalLineItemValue,
          createdAt: deal.createdAt,
        }
      })
  }

  /**
   * Get recent activity for this product
   */
  async getActivity(request: FastifyRequest, id: string): Promise<ProductActivityResponse[]> {
    const tenantId = request.tenant!.id

    // Verify product exists
    const product = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!product) {
      throw new NotFoundError('Product', id)
    }

    // Get recent quote line items with this product
    const lineItems = await prisma.quoteLineItem.findMany({
      where: {
        productId: id,
        quote: {
          tenantId,
          deletedAt: null,
        },
      },
      include: {
        quote: {
          select: {
            id: true,
            quoteNumber: true,
            status: true,
            createdAt: true,
            deal: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        quote: {
          createdAt: 'desc',
        },
      },
      take: 20,
    })

    // Build activity list from quote events
    const activities: ProductActivityResponse[] = []

    for (const item of lineItems) {
      const quote = item.quote

      let action = 'Added to quote'
      if (quote.status === 'sent') {
        action = 'Quote sent'
      } else if (quote.status === 'accepted') {
        action = 'Quote accepted'
      } else if (quote.status === 'rejected') {
        action = 'Quote rejected'
      }

      activities.push({
        id: `${quote.id}-${item.id}`,
        action,
        dealName: quote.deal?.name ?? null,
        dealId: quote.deal?.id ?? null,
        quoteName: quote.quoteNumber,
        quoteId: quote.id,
        createdAt: quote.createdAt,
      })
    }

    // Sort by date and deduplicate by quote
    const seen = new Set<string>()
    return activities
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((activity) => {
        if (activity.quoteId && seen.has(activity.quoteId)) {
          return false
        }
        if (activity.quoteId) {
          seen.add(activity.quoteId)
        }
        return true
      })
      .slice(0, 10)
  }

  // ==========================================
  // Quantity Tier Management
  // ==========================================

  /**
   * Update quantity tiers for a product
   * Replaces all existing tiers with the new configuration
   */
  async updateQuantityTiers(
    request: FastifyRequest,
    productId: string,
    data: UpdateQuantityTiersInput
  ): Promise<ProductResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Product', productId)
    }

    // Validate tiers are properly ordered and non-overlapping
    this.validateQuantityTiers(data.tiers)

    const item = await prisma.product.update({
      where: { id: productId },
      data: {
        quantityTiers: data.tiers as object,
        quantityTierMode: data.mode,
      },
      include: productIncludes,
    })

    return toProductResponse(item)
  }

  /**
   * Remove quantity tiers from a product (reverts to base pricing)
   */
  async removeQuantityTiers(request: FastifyRequest, productId: string): Promise<ProductResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Product', productId)
    }

    const item = await prisma.product.update({
      where: { id: productId },
      data: {
        quantityTiers: Prisma.DbNull, // Use Prisma.DbNull to set JSONB column to database NULL
        quantityTierMode: 'per_unit',
      },
      include: productIncludes,
    })

    return toProductResponse(item)
  }

  /**
   * Validate quantity tiers configuration
   * - Tiers must be sorted by minQty
   * - Tiers cannot overlap
   * - First tier should start at 1
   * - maxQty must be >= minQty (unless null)
   */
  private validateQuantityTiers(tiers: QuantityTier[]): void {
    if (tiers.length === 0) {
      throw new BadRequestError('At least one quantity tier is required')
    }

    // Sort by minQty for validation
    const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty)

    // First tier should start at 1
    if (sorted[0].minQty !== 1) {
      throw new BadRequestError('First quantity tier must start at quantity 1')
    }

    for (let i = 0; i < sorted.length; i++) {
      const tier = sorted[i]

      // Validate maxQty >= minQty
      if (tier.maxQty !== null && tier.maxQty < tier.minQty) {
        throw new BadRequestError(`Tier ${i + 1}: maxQty (${tier.maxQty}) must be >= minQty (${tier.minQty})`)
      }

      // Check for gaps/overlaps with next tier
      if (i < sorted.length - 1) {
        const nextTier = sorted[i + 1]

        // Current tier must have a maxQty if there's a next tier
        if (tier.maxQty === null) {
          throw new BadRequestError(`Tier ${i + 1}: Only the last tier can have unlimited maxQty (null)`)
        }

        // Next tier should start at maxQty + 1 (no gaps or overlaps)
        if (nextTier.minQty !== tier.maxQty + 1) {
          throw new BadRequestError(
            `Gap or overlap between tier ${i + 1} (max: ${tier.maxQty}) and tier ${i + 2} (min: ${nextTier.minQty}). ` +
              `Tier ${i + 2} should start at ${tier.maxQty + 1}`
          )
        }
      }
    }
  }
}

export const productService = new ProductService()
