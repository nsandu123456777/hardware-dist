/**
 * Formula Field Evaluation Service
 *
 * Provides safe evaluation of mathematical and logical formulas for
 * calculated fields in the Data Builder module.
 *
 * Uses mathjs with disabled dangerous functions for secure evaluation.
 */

import { create, all, MathNode } from 'mathjs'
import { logger } from '../../utils/logger.js'

// Create a restricted mathjs instance
const math = create(all)

// Disable dangerous functions that could be exploited
const dangerousFunctions = [
  'import',
  'createUnit',
  'evaluate',
  'parse',
  'simplify',
  'derivative',
  'compile',
  'rationalize',
  'help',
]

const disabledFunctions: Record<string, () => never> = {}
for (const fn of dangerousFunctions) {
  disabledFunctions[fn] = function () {
    throw new Error(`Function ${fn} is disabled for security`)
  }
}

math.import(disabledFunctions, { override: true })

/**
 * Context for formula evaluation containing field values
 */
export interface FormulaContext {
  fields: Record<string, unknown>
}

/**
 * Result of formula validation
 */
export interface FormulaValidationResult {
  valid: boolean
  error?: string
  referencedFields?: string[]
}

/**
 * Supported formula functions for user documentation
 */
export const FORMULA_FUNCTIONS = [
  // Math functions
  { name: 'sum', description: 'Sum of values', example: 'sum({price}, {tax})', category: 'math' },
  { name: 'abs', description: 'Absolute value', example: 'abs({balance})', category: 'math' },
  {
    name: 'round',
    description: 'Round to nearest integer or decimal places',
    example: 'round({price}, 2)',
    category: 'math',
  },
  { name: 'floor', description: 'Round down', example: 'floor({price})', category: 'math' },
  { name: 'ceil', description: 'Round up', example: 'ceil({price})', category: 'math' },
  { name: 'min', description: 'Minimum value', example: 'min({a}, {b})', category: 'math' },
  { name: 'max', description: 'Maximum value', example: 'max({a}, {b})', category: 'math' },
  { name: 'sqrt', description: 'Square root', example: 'sqrt({area})', category: 'math' },
  { name: 'pow', description: 'Power/exponent', example: 'pow({base}, 2)', category: 'math' },
  { name: 'log', description: 'Natural logarithm', example: 'log({value})', category: 'math' },
  { name: 'log10', description: 'Base 10 logarithm', example: 'log10({value})', category: 'math' },
  { name: 'exp', description: 'Exponential (e^x)', example: 'exp({value})', category: 'math' },
  { name: 'mean', description: 'Average of values', example: 'mean({a}, {b}, {c})', category: 'statistics' },
  { name: 'median', description: 'Median of values', example: 'median({a}, {b}, {c})', category: 'statistics' },
  { name: 'mod', description: 'Modulo (remainder)', example: 'mod({value}, 10)', category: 'math' },

  // Arithmetic operators
  { name: '+', description: 'Addition', example: '{price} + {tax}', category: 'operator' },
  { name: '-', description: 'Subtraction', example: '{total} - {discount}', category: 'operator' },
  { name: '*', description: 'Multiplication', example: '{quantity} * {unit_price}', category: 'operator' },
  { name: '/', description: 'Division', example: '{total} / {count}', category: 'operator' },
  { name: '%', description: 'Modulo', example: '{value} % 10', category: 'operator' },
  { name: '^', description: 'Power', example: '{base} ^ 2', category: 'operator' },

  // Comparison (returns 0 or 1)
  { name: '==', description: 'Equal', example: '{a} == {b}', category: 'comparison' },
  { name: '!=', description: 'Not equal', example: '{a} != {b}', category: 'comparison' },
  { name: '<', description: 'Less than', example: '{a} < {b}', category: 'comparison' },
  { name: '>', description: 'Greater than', example: '{a} > {b}', category: 'comparison' },
  { name: '<=', description: 'Less than or equal', example: '{a} <= {b}', category: 'comparison' },
  { name: '>=', description: 'Greater than or equal', example: '{a} >= {b}', category: 'comparison' },

  // Logical
  { name: 'and', description: 'Logical AND', example: '{a} > 0 and {b} > 0', category: 'logical' },
  { name: 'or', description: 'Logical OR', example: '{a} > 0 or {b} > 0', category: 'logical' },
  { name: 'not', description: 'Logical NOT', example: 'not({active})', category: 'logical' },

  // Conditional
  {
    name: '? :',
    description: 'Conditional (ternary)',
    example: '{quantity} > 10 ? {price} * 0.9 : {price}',
    category: 'conditional',
  },
] as const

/**
 * Extract field references from a formula string
 * Supports both {field} and {{field}} syntax
 */
function extractFieldReferences(formula: string): string[] {
  const pattern = /\{\{?(\w+)\}?\}/g
  const matches: string[] = []
  let match: RegExpExecArray | null

  while ((match = pattern.exec(formula)) !== null) {
    const fieldName = match[1]
    if (!matches.includes(fieldName)) {
      matches.push(fieldName)
    }
  }

  return matches
}

/**
 * Replace field references with their values in the formula string
 */
function substituteFieldValues(formula: string, context: FormulaContext): string {
  return formula.replace(/\{\{?(\w+)\}?\}/g, (_match, fieldSlug) => {
    const value = context.fields[fieldSlug]

    // Handle null/undefined as 0 for numeric operations
    if (value === undefined || value === null) {
      return '0'
    }

    // Handle booleans
    if (typeof value === 'boolean') {
      return value ? '1' : '0'
    }

    // Handle strings - wrap in quotes for mathjs
    if (typeof value === 'string') {
      // Try to parse as number first
      const num = parseFloat(value)
      if (!isNaN(num)) {
        return String(num)
      }
      // Return as quoted string (mathjs can handle some string operations)
      return `"${value.replace(/"/g, '\\"')}"`
    }

    // Handle arrays (multi-select) - use first value or 0
    if (Array.isArray(value)) {
      return value.length > 0 ? String(value[0]) : '0'
    }

    // Handle numbers
    if (typeof value === 'number') {
      return String(value)
    }

    // Fallback
    return '0'
  })
}

/**
 * Evaluate a formula expression with field values
 *
 * @param formula - The formula string with field references like {field_slug}
 * @param context - Object containing field values
 * @returns The computed result or null if evaluation fails
 */
export function evaluateFormula(formula: string, context: FormulaContext): unknown {
  try {
    // Substitute field values into the formula
    const expression = substituteFieldValues(formula, context)

    // Evaluate the expression
    const result = math.evaluate(expression)

    // Handle mathjs special types
    if (result === undefined || result === null) {
      return null
    }

    // Convert BigNumber/Fraction to regular number
    if (typeof result === 'object' && result !== null) {
      if (typeof (result as { toNumber?: () => number }).toNumber === 'function') {
        return (result as { toNumber: () => number }).toNumber()
      }
      // If it's still an object (like a matrix), try to convert
      if (typeof (result as { valueOf?: () => unknown }).valueOf === 'function') {
        const val = (result as { valueOf: () => unknown }).valueOf()
        if (typeof val === 'number') return val
      }
    }

    // Handle boolean results from comparisons
    if (typeof result === 'boolean') {
      return result
    }

    return result
  } catch (error) {
    // Log error for debugging but return null for graceful degradation
    logger.warn({ formula, error: error instanceof Error ? error.message : error }, 'Formula evaluation error')
    return null
  }
}

/**
 * Validate a formula without executing it
 *
 * @param formula - The formula string to validate
 * @param availableFields - List of available field slugs
 * @returns Validation result with error message if invalid
 */
export function validateFormula(formula: string, availableFields: string[]): FormulaValidationResult {
  try {
    // Check for empty formula
    if (!formula || formula.trim() === '') {
      return { valid: false, error: 'Formula cannot be empty' }
    }

    // Extract and validate field references
    const referencedFields = extractFieldReferences(formula)

    // Check that all referenced fields exist
    const missingFields = referencedFields.filter((f) => !availableFields.includes(f))
    if (missingFields.length > 0) {
      return {
        valid: false,
        error: `Unknown field${missingFields.length > 1 ? 's' : ''}: ${missingFields.join(', ')}`,
        referencedFields,
      }
    }

    // Try to parse the formula with dummy values
    let testExpression = formula
    for (const field of referencedFields) {
      testExpression = testExpression.replace(new RegExp(`\\{\\{?${field}\\}?\\}`, 'g'), '1')
    }

    // Attempt to parse (will throw if syntax is invalid)
    math.parse(testExpression)

    // Also try to evaluate to catch runtime errors
    math.evaluate(testExpression)

    return { valid: true, referencedFields }
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Invalid formula syntax',
    }
  }
}

/**
 * Check if a field type is compatible with formula references
 * Only numeric and boolean fields can be used in calculations
 */
export function isFormulaCompatibleType(fieldType: string): boolean {
  const numericTypes = [
    'number',
    'currency',
    'percent',
    'checkbox', // treated as 0/1
  ]
  return numericTypes.includes(fieldType)
}

/**
 * Get field dependencies for a formula (used for recalculation ordering)
 */
export function getFormulaDependencies(formula: string): string[] {
  return extractFieldReferences(formula)
}
