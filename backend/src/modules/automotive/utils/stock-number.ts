import { prisma } from '../../../config/index.js'

interface StockNumberOptions {
  prefix?: string // e.g., "V" for vehicle
  year?: boolean // Include year in format
}

/**
 * Generate a unique stock number for a tenant
 * Format: V-{YYMM}-{SEQUENCE}
 * Example: V-2601-00001
 */
export async function generateStockNumber(tenantId: string, options: StockNumberOptions = {}): Promise<string> {
  const { prefix = 'V', year = true } = options

  const now = new Date()
  const yearMonth = year ? `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}` : ''

  const basePrefix = year ? `${prefix}-${yearMonth}` : prefix

  // Get the highest existing stock number with this prefix for this tenant
  const pattern = `${basePrefix}-%`

  const result = await prisma.$queryRaw<[{ max_seq: string | null }]>`
    SELECT MAX(SUBSTRING(stock_number FROM ${basePrefix.length + 2})) as max_seq
    FROM vehicles
    WHERE tenant_id = ${tenantId}
      AND stock_number LIKE ${pattern}
      AND deleted_at IS NULL
  `

  const currentMax = result[0]?.max_seq ? parseInt(result[0].max_seq, 10) : 0
  const nextSeq = String(currentMax + 1).padStart(5, '0')

  return `${basePrefix}-${nextSeq}`
}

/**
 * Validate VIN format (17 alphanumeric, excluding I, O, Q)
 */
export function validateVin(vin: string): { valid: boolean; error?: string } {
  if (!vin) {
    return { valid: true } // VIN is optional
  }

  // Remove any whitespace
  const cleanVin = vin.replace(/\s/g, '').toUpperCase()

  if (cleanVin.length !== 17) {
    return { valid: false, error: 'VIN must be exactly 17 characters' }
  }

  // VIN cannot contain I, O, or Q
  if (/[IOQ]/.test(cleanVin)) {
    return { valid: false, error: 'VIN cannot contain letters I, O, or Q' }
  }

  // VIN must be alphanumeric
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleanVin)) {
    return { valid: false, error: 'VIN must contain only alphanumeric characters' }
  }

  return { valid: true }
}
