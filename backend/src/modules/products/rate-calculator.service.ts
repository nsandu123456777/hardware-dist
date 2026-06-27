import type { Product, ProductVariable } from '../../generated/prisma/client.js'
import { BadRequestError } from '../../utils/errors.js'
import type {
  VariableValue,
  CalculatePriceResponse,
  CalculationBreakdownItem,
  SelectOption,
  CostBreakdown,
  MarginInfo,
  VariableConditions,
  PercentageAppliesTo,
  QuantityTier,
  QuantityTierMode,
  QuantityTierApplied,
  ConditionMatch,
  ConditionOperator,
} from './product.schema.js'

/**
 * Evaluated conditions for a variable
 */
interface EvaluatedConditions {
  visible: boolean
  required: boolean
  min?: number
  max?: number
}

/**
 * Rate Calculator Service
 *
 * Implements the universal pricing formula:
 * (Base × Quantity × Modifiers) + Per-Unit Costs + Add-Ons - Discounts + Percentages
 *
 * Formula order:
 * 1. Start with base price
 * 2. Apply modifiers (multiply)
 * 3. Calculate effective quantity (considering quantity multipliers)
 * 4. Add per-unit costs
 * 5. Add fixed add-ons
 * 6. Calculate subtotal
 * 7. Apply discounts (percentage of subtotal)
 * 8. Apply percentage adjustments (on discounted subtotal)
 * 9. Apply min/max limits
 * 10. Calculate tax
 *
 * Margin calculation runs in parallel, tracking costs through each step.
 */
export class RateCalculatorService {
  /**
   * Calculate price for a product with given variable values
   */
  calculate(
    product: Product & { variables: ProductVariable[] },
    quantity: number,
    variableValues: VariableValue[]
  ): CalculatePriceResponse {
    // Validate quantity
    const minQty = Number(product.minimumQuantity)
    const maxQty = product.maximumQuantity ? Number(product.maximumQuantity) : null

    if (quantity < minQty) {
      throw new BadRequestError(`Quantity must be at least ${minQty}`)
    }
    if (maxQty !== null && quantity > maxQty) {
      throw new BadRequestError(`Quantity cannot exceed ${maxQty}`)
    }

    // Build lookup map for variable values
    const valueMap = new Map<string, unknown>()
    for (const v of variableValues) {
      valueMap.set(v.variableName, v.value)
    }

    // First pass: resolve values and defaults (needed for condition evaluation)
    const resolvedValues: Record<string, unknown> = {}
    for (const variable of product.variables) {
      const providedValue = valueMap.get(variable.name)
      resolvedValues[variable.name] = providedValue !== undefined ? providedValue : variable.defaultValue
    }

    // Second pass: evaluate conditions and validate
    const conditionsMap = new Map<string, EvaluatedConditions>()
    for (const variable of product.variables) {
      const evaluated = this.evaluateConditions(variable, resolvedValues)
      conditionsMap.set(variable.name, evaluated)

      // Skip validation for hidden variables
      if (!evaluated.visible) {
        continue
      }

      const value = resolvedValues[variable.name]

      // Check required
      if (evaluated.required && (value === undefined || value === null)) {
        throw new BadRequestError(`Variable "${variable.label}" is required`)
      }

      // Validate value if provided
      if (value !== undefined && value !== null) {
        // Use dynamic min/max from conditions
        this.validateVariableValueWithConditions(variable, value, evaluated)
      }
    }

    // Initialize breakdown and costs
    const breakdown: CalculationBreakdownItem[] = []
    const basePrice = Number(product.basePrice)
    const baseCost = Number(product.cost) || 0

    // Check for quantity tier pricing
    const quantityTiers = product.quantityTiers as QuantityTier[] | null
    const tierMode = (product.quantityTierMode as QuantityTierMode) || 'per_unit'
    let quantityTiersApplied: QuantityTierApplied[] | undefined
    let effectiveBasePrice = basePrice

    if (quantityTiers && quantityTiers.length > 0) {
      const tierResult = this.calculateTierPrice(quantity, quantityTiers, tierMode, product.currency)
      effectiveBasePrice = tierResult.effectiveUnitPrice
      quantityTiersApplied = tierResult.tiersApplied

      // Add tier pricing to breakdown
      if (tierMode === 'graduated' && tierResult.tiersApplied.length > 1) {
        // Show each tier's contribution for graduated pricing
        for (const tier of tierResult.tiersApplied) {
          breakdown.push({
            label: tier.label || `Tier ${tier.tierIndex + 1}`,
            type: 'base',
            value: tier.amount,
            calculation: `${tier.quantity} × ${product.currency} ${tier.unitPrice.toFixed(2)} = ${product.currency} ${tier.amount.toFixed(2)}`,
          })
        }
      } else {
        // Show the effective unit price for per_unit mode
        const appliedTier = tierResult.tiersApplied[0]
        breakdown.push({
          label: appliedTier.label || 'Unit Price (Tier)',
          type: 'base',
          value: effectiveBasePrice,
          calculation: `${product.currency} ${effectiveBasePrice.toFixed(2)} / ${product.primaryUnit} (qty ${quantity})`,
        })
      }
    } else {
      // Add base price to breakdown (no tiers)
      breakdown.push({
        label: 'Base Price',
        type: 'base',
        value: basePrice,
        calculation: `${product.currency} ${basePrice.toFixed(2)} / ${product.primaryUnit}`,
      })
    }

    // Track variable costs for margin calculation
    let variableCosts = 0

    // Calculate modifiers (skip hidden variables)
    let modifierMultiplier = 1
    for (const variable of product.variables) {
      if (variable.impactType !== 'modifier') continue
      const conditions = conditionsMap.get(variable.name)
      if (conditions && !conditions.visible) continue

      const value = resolvedValues[variable.name]
      const impactValue = this.getImpactValue(variable, value)

      if (impactValue !== null && impactValue !== 1) {
        modifierMultiplier *= impactValue
        breakdown.push({
          label: variable.label,
          type: 'modifier',
          variableName: variable.name,
          value: impactValue,
          calculation: `× ${impactValue} (${variable.label})`,
        })
      }
    }

    // Calculate effective quantity (considering quantity multipliers, skip hidden)
    let effectiveQuantity = quantity

    // Add input quantity to breakdown (shows the base quantity before multipliers)
    const formattedQty = Number.isInteger(quantity) ? quantity : Number(quantity.toFixed(2))
    breakdown.push({
      label: `Quantity (${product.primaryUnit}s)`,
      type: 'modifier',
      value: quantity,
      calculation: `× ${formattedQty} ${product.primaryUnit}${product.perUnit ? ` per ${product.perUnit}` : ''}`,
    })

    for (const variable of product.variables) {
      if (!variable.isQuantityMultiplier) continue
      const conditions = conditionsMap.get(variable.name)
      if (conditions && !conditions.visible) continue

      const value = resolvedValues[variable.name]
      if (typeof value === 'number' && value > 0) {
        effectiveQuantity *= value
        breakdown.push({
          label: `${variable.label} (qty multiplier)`,
          type: 'modifier',
          variableName: variable.name,
          value: value,
          calculation: `× ${value} ${product.perUnit || 'units'}`,
        })
      }
    }

    // Modified base = Base × Modifiers (use effective base price from tiers if applicable)
    const modifiedBase = effectiveBasePrice * modifierMultiplier

    // Calculate per-unit costs (skip hidden)
    let perUnitCosts = 0
    for (const variable of product.variables) {
      if (variable.impactType !== 'per_unit_cost') continue
      const conditions = conditionsMap.get(variable.name)
      if (conditions && !conditions.visible) continue

      const value = resolvedValues[variable.name]
      const impactValue = this.getImpactValue(variable, value)

      if (impactValue !== null && impactValue !== 0) {
        const priceContribution = impactValue * effectiveQuantity
        perUnitCosts += priceContribution
        breakdown.push({
          label: variable.label,
          type: 'per_unit_cost',
          variableName: variable.name,
          value: priceContribution,
          calculation: `${product.currency} ${impactValue.toFixed(2)} × ${effectiveQuantity} ${product.primaryUnit} = ${product.currency} ${priceContribution.toFixed(2)}`,
        })

        // Track variable cost using option-level cost if available
        const varCost = this.getVariableCost(variable, value)
        if (varCost !== null) {
          variableCosts += varCost * effectiveQuantity
        }
      }
    }

    // Calculate addons (skip hidden)
    let addons = 0
    for (const variable of product.variables) {
      if (variable.impactType !== 'addon') continue
      const conditions = conditionsMap.get(variable.name)
      if (conditions && !conditions.visible) continue

      const value = resolvedValues[variable.name]
      const impactValue = this.getImpactValue(variable, value)

      if (impactValue !== null && impactValue !== 0) {
        // For boolean addons, only add if value is true
        if (variable.variableType === 'boolean' && value !== true) continue

        addons += impactValue
        breakdown.push({
          label: variable.label,
          type: 'addon',
          variableName: variable.name,
          value: impactValue,
          calculation: `+ ${product.currency} ${impactValue.toFixed(2)} (${variable.label})`,
        })

        // Track variable cost using option-level cost if available
        const varCost = this.getVariableCost(variable, value)
        if (varCost !== null) {
          variableCosts += varCost
        }
      }
    }

    // Subtotal calculation
    // For graduated pricing, use pre-calculated tier total; otherwise use modifiedBase × effectiveQuantity
    let baseSubtotal: number
    if (quantityTiersApplied && tierMode === 'graduated') {
      // Sum of all tier amounts (already calculated with quantity multiplier factored into effectiveQuantity)
      const tierTotal = quantityTiersApplied.reduce((sum, t) => sum + t.amount, 0)
      // Apply modifiers to the tier total
      baseSubtotal = tierTotal * modifierMultiplier
    } else {
      baseSubtotal = modifiedBase * effectiveQuantity
    }
    const subtotal = baseSubtotal + perUnitCosts + addons

    // Calculate discounts (skip hidden)
    let discountAmount = 0
    for (const variable of product.variables) {
      if (variable.impactType !== 'discount') continue
      const conditions = conditionsMap.get(variable.name)
      if (conditions && !conditions.visible) continue

      const value = resolvedValues[variable.name]
      const impactValue = this.getImpactValue(variable, value)

      if (impactValue !== null && impactValue !== 0) {
        // For boolean discounts, only apply if value is true
        if (variable.variableType === 'boolean' && value !== true) continue

        const discount = subtotal * (impactValue / 100)
        discountAmount += discount
        breakdown.push({
          label: variable.label,
          type: 'discount',
          variableName: variable.name,
          value: -discount, // Negative to show it's a reduction
          calculation: `-${impactValue}% of ${product.currency} ${subtotal.toFixed(2)} = -${product.currency} ${discount.toFixed(2)}`,
        })
      }
    }

    // Discounted subtotal (floor at 0 - discounts can't make total negative)
    const discountedSubtotal = Math.max(0, subtotal - discountAmount)

    // Calculate component totals for percentage targeting
    const baseTotal = baseSubtotal

    // Calculate percentage adjustments (skip hidden, respect appliesTo)
    let percentageAdjustments = 0
    for (const variable of product.variables) {
      if (variable.impactType !== 'percentage') continue
      const conditions = conditionsMap.get(variable.name)
      if (conditions && !conditions.visible) continue

      const value = resolvedValues[variable.name]
      const impactValue = this.getImpactValue(variable, value)

      if (impactValue !== null && impactValue !== 0) {
        // Determine target amount based on appliesTo
        const appliesTo = (variable.appliesTo as PercentageAppliesTo) || 'subtotal'
        let targetAmount: number
        let targetDescription: string

        switch (appliesTo) {
          case 'base_only':
            targetAmount = baseTotal
            targetDescription = 'base total'
            break
          case 'addons_only':
            targetAmount = addons
            targetDescription = 'addons'
            break
          case 'before_discounts':
            targetAmount = subtotal
            targetDescription = 'subtotal (before discounts)'
            break
          case 'subtotal':
          default:
            targetAmount = discountedSubtotal
            targetDescription = 'discounted subtotal'
            break
        }

        const adjustment = targetAmount * (impactValue / 100)
        percentageAdjustments += adjustment
        breakdown.push({
          label: variable.label,
          type: 'percentage',
          variableName: variable.name,
          value: adjustment,
          calculation: `${impactValue}% of ${product.currency} ${targetAmount.toFixed(2)} (${targetDescription}) = ${product.currency} ${adjustment.toFixed(2)}`,
        })
      }
    }

    // Total before limits
    let total = discountedSubtotal + percentageAdjustments

    // Apply limits
    const minTotal = product.minimumTotal ? Number(product.minimumTotal) : null
    const maxTotal = product.maximumTotal ? Number(product.maximumTotal) : null
    let minimumApplied = false
    let maximumApplied = false

    if (minTotal !== null && total < minTotal) {
      total = minTotal
      minimumApplied = true
      breakdown.push({
        label: 'Minimum Total Applied',
        type: 'addon',
        value: minTotal - (discountedSubtotal + percentageAdjustments),
        calculation: `Minimum total: ${product.currency} ${minTotal.toFixed(2)}`,
      })
    }

    if (maxTotal !== null && total > maxTotal) {
      total = maxTotal
      maximumApplied = true
      breakdown.push({
        label: 'Maximum Total Applied',
        type: 'addon',
        value: maxTotal - (discountedSubtotal + percentageAdjustments),
        calculation: `Maximum total: ${product.currency} ${maxTotal.toFixed(2)}`,
      })
    }

    // Calculate tax
    const taxRate = Number(product.taxRate)
    const taxAmount = total * (taxRate / 100)
    const grandTotal = total + taxAmount

    // Calculate cost breakdown and margin
    const totalCost = baseCost + variableCosts
    const totalCostForQuantity = baseCost * effectiveQuantity + variableCosts

    const costBreakdown: CostBreakdown = {
      baseCost,
      variableCosts,
      totalCost,
      totalCostForQuantity,
    }

    const marginAmount = total - totalCostForQuantity
    const marginPercentage = total > 0 ? (marginAmount / total) * 100 : 0

    const margin: MarginInfo = {
      amount: marginAmount,
      percentage: Math.round(marginPercentage * 100) / 100,
    }

    return {
      productId: product.id,
      productName: product.name,
      quantity,
      primaryUnit: product.primaryUnit,
      perUnit: product.perUnit,
      basePrice,
      modifiedBase,
      perUnitCosts,
      addons,
      subtotal,
      discountAmount,
      discountedSubtotal,
      percentageAdjustments,
      total,
      taxAmount,
      grandTotal,
      costBreakdown,
      margin,
      breakdown,
      variableValues: resolvedValues,
      minimumApplied,
      maximumApplied,
      quantityTiersApplied,
    }
  }

  /**
   * Validate a variable value with dynamic conditions
   */
  private validateVariableValueWithConditions(
    variable: ProductVariable,
    value: unknown,
    evaluated: EvaluatedConditions
  ): void {
    switch (variable.variableType) {
      case 'number':
        if (typeof value !== 'number') {
          throw new BadRequestError(`Variable "${variable.label}" must be a number`)
        }
        // Use evaluated min/max from conditions
        if (evaluated.min !== undefined && value < evaluated.min) {
          throw new BadRequestError(`Variable "${variable.label}" must be at least ${evaluated.min}`)
        }
        if (evaluated.max !== undefined && value > evaluated.max) {
          throw new BadRequestError(`Variable "${variable.label}" cannot exceed ${evaluated.max}`)
        }
        break

      case 'select':
        if (typeof value !== 'string') {
          throw new BadRequestError(`Variable "${variable.label}" must be a string`)
        }
        if (variable.options) {
          const options = variable.options as SelectOption[]
          const validValues = options.map((o) => o.value)
          if (!validValues.includes(value)) {
            throw new BadRequestError(`Variable "${variable.label}" must be one of: ${validValues.join(', ')}`)
          }
        }
        break

      case 'boolean':
        if (typeof value !== 'boolean') {
          throw new BadRequestError(`Variable "${variable.label}" must be a boolean`)
        }
        break
    }
  }

  /**
   * Get the impact value for a variable given its current value
   */
  private getImpactValue(variable: ProductVariable, value: unknown): number | null {
    if (value === null || value === undefined) return null

    switch (variable.variableType) {
      case 'number':
        // For number types, the value itself or the impactValue is used
        if (variable.impactValue !== null) {
          // If impactValue is set, use it as a multiplier with the actual value
          return (value as number) * Number(variable.impactValue)
        }
        return value as number

      case 'select':
        // For select types, look up the impactValue from options
        if (variable.options) {
          const options = variable.options as SelectOption[]
          const selectedOption = options.find((o) => o.value === value)
          if (selectedOption?.impactValue !== undefined) {
            return selectedOption.impactValue
          }
        }
        // Fall back to variable's impactValue
        return variable.impactValue ? Number(variable.impactValue) : null

      case 'boolean':
        // For boolean types, use impactValue if true, otherwise 0
        if (value === true && variable.impactValue !== null) {
          return Number(variable.impactValue)
        }
        return value === true ? 1 : 0

      default:
        return null
    }
  }

  /**
   * Get the cost for a variable given its current value
   * For select types, option-level cost takes precedence over variable-level cost
   * Returns null if no cost is defined
   */
  private getVariableCost(variable: ProductVariable, value: unknown): number | null {
    if (value === null || value === undefined) return null

    switch (variable.variableType) {
      case 'select':
        // For select types, look up the cost from the selected option first
        if (variable.options) {
          const options = variable.options as SelectOption[]
          const selectedOption = options.find((o) => o.value === value)
          if (selectedOption?.cost !== undefined) {
            return selectedOption.cost
          }
        }
        // Fall back to variable's cost
        return variable.cost !== null ? Number(variable.cost) : null

      case 'number':
        // For number types, cost is per-value unit
        if (variable.cost !== null) {
          return Number(variable.cost) * (value as number)
        }
        return null

      case 'boolean':
        // For boolean types, cost applies if value is true
        if (value === true && variable.cost !== null) {
          return Number(variable.cost)
        }
        return null

      default:
        return null
    }
  }

  /**
   * Generate a human-readable price description
   */
  generatePriceDescription(product: Product & { variables: ProductVariable[] }, includeVariables = true): string {
    const parts: string[] = []

    // Base price
    parts.push(`${product.currency} ${Number(product.basePrice).toFixed(2)}`)

    // Primary unit
    parts.push(`per ${product.primaryUnit}`)

    // Per unit
    if (product.perUnit) {
      parts.push(`per ${product.perUnit}`)
    }

    // Variable summary
    if (includeVariables && product.variables.length > 0) {
      const varNames = product.variables.map((v) => v.label).join(', ')
      parts.push(`(configurable: ${varNames})`)
    }

    return parts.join(' ')
  }

  /**
   * Evaluate conditions for a variable based on current resolved values
   * Uses enhanced condition operators when available, falls back to legacy 'equals' field
   */
  private evaluateConditions(variable: ProductVariable, resolvedValues: Record<string, unknown>): EvaluatedConditions {
    const conditions = variable.conditions as VariableConditions | null
    const validationRules = variable.validationRules as { min?: number; max?: number } | null

    // Defaults
    let visible = true
    let required = variable.isRequired ?? false
    let min = validationRules?.min
    let max = validationRules?.max

    if (!conditions) {
      return { visible, required, min, max }
    }

    // Evaluate showIf - supports both new operator syntax and legacy equals field
    if (conditions.showIf) {
      visible = this.evaluateCondition(conditions.showIf as ConditionMatch, resolvedValues)

      // If not visible, skip other condition checks
      if (!visible) {
        return { visible, required: false, min, max }
      }
    }

    // Evaluate requiredIf (only if visible)
    if (conditions.requiredIf) {
      if (this.evaluateCondition(conditions.requiredIf as ConditionMatch, resolvedValues)) {
        required = true
      }
    }

    // Evaluate minValueIf
    if (conditions.minValueIf) {
      if (
        this.evaluateCondition(conditions.minValueIf as ConditionMatch, resolvedValues) &&
        conditions.minValueIf.thenMin !== undefined
      ) {
        min = conditions.minValueIf.thenMin
      }
    }

    // Evaluate maxValueIf
    if (conditions.maxValueIf) {
      if (
        this.evaluateCondition(conditions.maxValueIf as ConditionMatch, resolvedValues) &&
        conditions.maxValueIf.thenMax !== undefined
      ) {
        max = conditions.maxValueIf.thenMax
      }
    }

    return { visible, required, min, max }
  }

  /**
   * Check if two values match (with type coercion for strings)
   * @deprecated Use evaluateCondition for new code with operator support
   */
  private valuesMatch(actual: unknown, expected: string | number | boolean | undefined): boolean {
    if (expected === undefined) return false
    if (actual === expected) return true

    // Handle string/boolean comparison ("true" === true)
    if (typeof expected === 'boolean') {
      if (actual === 'true' || actual === '1') return expected === true
      if (actual === 'false' || actual === '0') return expected === false
    }

    // Handle string/number comparison ("10" === 10)
    if (typeof expected === 'number' && typeof actual === 'string') {
      return Number(actual) === expected
    }
    if (typeof expected === 'string' && typeof actual === 'number') {
      return String(actual) === expected
    }

    return false
  }

  /**
   * Evaluate a condition with enhanced operators
   * Supports: equals, not_equals, gt, gte, lt, lte, in, not_in
   */
  private evaluateCondition(condition: ConditionMatch, resolvedValues: Record<string, unknown>): boolean {
    const actual = resolvedValues[condition.variableName]
    const operator: ConditionOperator = condition.operator || 'equals'

    // Handle legacy 'equals' field for backward compatibility
    const expectedValue = condition.value !== undefined ? condition.value : condition.equals
    if (expectedValue === undefined) return false

    switch (operator) {
      case 'equals':
        return this.valuesMatch(actual, expectedValue as string | number | boolean)

      case 'not_equals':
        return !this.valuesMatch(actual, expectedValue as string | number | boolean)

      case 'gt':
        if (typeof actual === 'number' && typeof expectedValue === 'number') {
          return actual > expectedValue
        }
        return false

      case 'gte':
        if (typeof actual === 'number' && typeof expectedValue === 'number') {
          return actual >= expectedValue
        }
        return false

      case 'lt':
        if (typeof actual === 'number' && typeof expectedValue === 'number') {
          return actual < expectedValue
        }
        return false

      case 'lte':
        if (typeof actual === 'number' && typeof expectedValue === 'number') {
          return actual <= expectedValue
        }
        return false

      case 'in':
        if (Array.isArray(expectedValue)) {
          // Coerce types for comparison
          return expectedValue.some((v) => this.valuesMatch(actual, v))
        }
        return false

      case 'not_in':
        if (Array.isArray(expectedValue)) {
          return !expectedValue.some((v) => this.valuesMatch(actual, v))
        }
        return true // If not an array, treat as not in empty set

      default:
        return false
    }
  }

  /**
   * Calculate price using quantity tiers
   * Supports both 'per_unit' (same price for all units) and 'graduated' (different prices for each tier) modes
   */
  private calculateTierPrice(
    quantity: number,
    tiers: QuantityTier[],
    mode: QuantityTierMode,
    currency: string
  ): { effectiveUnitPrice: number; tiersApplied: QuantityTierApplied[] } {
    // Sort tiers by minQty
    const sortedTiers = [...tiers].sort((a, b) => a.minQty - b.minQty)

    if (mode === 'per_unit') {
      // Per-unit mode: Find the tier that matches the total quantity, use that price for all units
      const matchingTier = sortedTiers.find((tier) => {
        const minMatch = quantity >= tier.minQty
        const maxMatch = tier.maxQty === null || quantity <= tier.maxQty
        return minMatch && maxMatch
      })

      if (!matchingTier) {
        // If no tier matches, use the last tier (for quantities beyond defined tiers)
        const lastTier = sortedTiers[sortedTiers.length - 1]
        return {
          effectiveUnitPrice: lastTier.unitPrice,
          tiersApplied: [
            {
              tierIndex: sortedTiers.length - 1,
              minQty: lastTier.minQty,
              maxQty: lastTier.maxQty,
              unitPrice: lastTier.unitPrice,
              label: lastTier.label,
              quantity: quantity,
              amount: lastTier.unitPrice * quantity,
            },
          ],
        }
      }

      const tierIndex = sortedTiers.indexOf(matchingTier)
      return {
        effectiveUnitPrice: matchingTier.unitPrice,
        tiersApplied: [
          {
            tierIndex,
            minQty: matchingTier.minQty,
            maxQty: matchingTier.maxQty,
            unitPrice: matchingTier.unitPrice,
            label: matchingTier.label,
            quantity: quantity,
            amount: matchingTier.unitPrice * quantity,
          },
        ],
      }
    }

    // Graduated mode: Apply different prices to different portions of the quantity
    const tiersApplied: QuantityTierApplied[] = []
    let remainingQty = quantity
    let totalAmount = 0

    for (let i = 0; i < sortedTiers.length && remainingQty > 0; i++) {
      const tier = sortedTiers[i]
      const tierRangeSize = tier.maxQty !== null ? tier.maxQty - tier.minQty + 1 : remainingQty // Unlimited tier absorbs remaining

      const qtyInThisTier = Math.min(remainingQty, tierRangeSize)
      const tierAmount = qtyInThisTier * tier.unitPrice

      tiersApplied.push({
        tierIndex: i,
        minQty: tier.minQty,
        maxQty: tier.maxQty,
        unitPrice: tier.unitPrice,
        label: tier.label,
        quantity: qtyInThisTier,
        amount: tierAmount,
      })

      totalAmount += tierAmount
      remainingQty -= qtyInThisTier
    }

    // Calculate effective unit price (weighted average)
    const effectiveUnitPrice = quantity > 0 ? totalAmount / quantity : 0

    return {
      effectiveUnitPrice,
      tiersApplied,
    }
  }
}

export const rateCalculatorService = new RateCalculatorService()
