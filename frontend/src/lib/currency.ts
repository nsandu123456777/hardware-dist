/**
 * Format number as currency
 * @example formatCurrency(1234.56) → "R 1,234.56"
 * @example formatCurrency(1234.56, 'USD') → "$1,234.56"
 */
export function formatCurrency(value: number | null | undefined, currency: string = 'ZAR'): string {
  if (value === null || value === undefined) return '—'

  // Use en-US locale for consistent formatting (comma thousands, period decimal)
  const locale = 'en-US'

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

/**
 * Format large currency values with abbreviations
 * @example formatCurrencyCompact(1234567) → "R 1.2M"
 */
export function formatCurrencyCompact(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  if (Math.abs(value) >= 1_000_000) {
    return `R ${(value / 1_000_000).toFixed(1)}M`
  }
  if (Math.abs(value) >= 1_000) {
    return `R ${(value / 1_000).toFixed(1)}K`
  }
  return formatCurrency(value)
}
