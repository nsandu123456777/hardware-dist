import { Prisma } from '../generated/prisma/client.js'

/**
 * SQL Sanitization Utilities
 *
 * Provides validation and safe SQL construction for raw queries to prevent SQL injection.
 * Used by data-builder module for dynamic JSONB queries.
 */

// Whitelist of valid table names for data-builder raw queries
const VALID_TABLES = new Set([
  'Contact',
  'Company',
  'Deal',
  'Product',
  'Quote',
  'Invoice',
  'Task',
  'Activity',
  'Conversation',
  'Message',
  'CustomTable',
  'CustomRecord',
  'User',
  'Tenant',
])

// Pattern for valid column/field names (alphanumeric + underscore, must start with letter/underscore)
const VALID_COLUMN_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/

// SQL reserved keywords that should not be used as column names
const RESERVED_KEYWORDS = new Set([
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'DROP',
  'UNION',
  'WHERE',
  'FROM',
  'JOIN',
  'EXEC',
  'EXECUTE',
  'DECLARE',
  'TRUNCATE',
  'ALTER',
  'CREATE',
])

/**
 * Validates a table name against whitelist
 * @throws Error if table name is not in whitelist
 */
export function validateTableName(table: string): string {
  if (!VALID_TABLES.has(table)) {
    throw new Error(`Invalid table name: ${table}`)
  }
  return table
}

/**
 * Validates a column/field name against pattern and reserved keywords
 * @throws Error if column name is invalid or uses reserved keyword
 */
export function validateColumnName(column: string): string {
  if (!VALID_COLUMN_PATTERN.test(column)) {
    throw new Error(`Invalid column name: ${column}`)
  }

  // Check against SQL keywords
  const upperColumn = column.toUpperCase()
  if (RESERVED_KEYWORDS.has(upperColumn)) {
    throw new Error(`Reserved keyword used as column: ${column}`)
  }

  return column
}

/**
 * Validates a JSONB field name (slug from CustomField)
 * More permissive than column names as these are stored in JSONB data column
 * Still validates pattern to prevent injection
 */
export function validateFieldSlug(slug: string): string {
  if (!VALID_COLUMN_PATTERN.test(slug)) {
    throw new Error(`Invalid field slug: ${slug}`)
  }

  // Field slugs can use reserved words since they're in JSONB, just validate pattern
  return slug
}

/**
 * Build safe column list for SELECT
 * Validates each column and wraps in double quotes
 */
export function buildSelectColumns(columns: string[]): Prisma.Sql {
  const validated = columns.map(validateColumnName)
  return Prisma.raw(validated.map((c) => `"${c}"`).join(', '))
}

/**
 * Build safe ORDER BY clause
 * Validates column and direction
 */
export function buildOrderBy(column: string, direction: 'ASC' | 'DESC' = 'ASC'): Prisma.Sql {
  validateColumnName(column)
  const dir = direction === 'DESC' ? 'DESC' : 'ASC'
  return Prisma.raw(`"${column}" ${dir}`)
}

/**
 * Build safe JSONB field accessor for ORDER BY
 * Validates field slug and wraps in safe syntax
 */
export function buildJsonbOrderBy(fieldSlug: string, direction: 'ASC' | 'DESC' = 'ASC'): Prisma.Sql {
  const validated = validateFieldSlug(fieldSlug)
  const dir = direction === 'DESC' ? 'DESC' : 'ASC'
  return Prisma.raw(`data->>'${validated}' ${dir}`)
}

/**
 * Build safe JSONB field accessor for WHERE conditions
 * Returns raw SQL fragment for use in Prisma.sql template
 */
export function buildJsonbFieldAccessor(fieldSlug: string): string {
  const validated = validateFieldSlug(fieldSlug)
  return `data->>'${validated}'`
}

/**
 * Build safe JSONB field accessor for JSON operations
 * Returns raw SQL fragment using -> operator (not ->>)
 */
export function buildJsonbFieldJsonAccessor(fieldSlug: string): string {
  const validated = validateFieldSlug(fieldSlug)
  return `data->'${validated}'`
}
