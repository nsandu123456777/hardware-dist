/**
 * CSV Export Utilities
 *
 * Client-side CSV generation and download functions.
 */

/**
 * Escape a value for safe inclusion in a CSV cell.
 *
 * CSV escaping rules:
 * - If value contains comma, newline, or quote: wrap in quotes
 * - Double any quote characters inside the value
 */
function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }

  const str = String(value)

  if (str.includes(',') || str.includes('\n') || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`
  }

  return str
}

/**
 * Convert an array of objects to CSV string
 */
export function objectsToCsv<T extends Record<string, unknown>>(
  data: T[],
  columns: { key: keyof T; label: string }[]
): string {
  if (data.length === 0) {
    return columns.map((c) => escapeCsvCell(c.label)).join(',')
  }

  const header = columns.map((c) => escapeCsvCell(c.label)).join(',')

  const rows = data.map((row) => columns.map((col) => escapeCsvCell(row[col.key])).join(','))

  return [header, ...rows].join('\n')
}

/**
 * Trigger a file download in the browser
 */
export function downloadFile(content: string, filename: string, mimeType: string = 'text/csv'): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  // Clean up the URL object
  setTimeout(() => URL.revokeObjectURL(url), 100)
}

/**
 * Export contacts to CSV and trigger download
 */
export function exportContactsToCsv(
  contacts: Array<{
    firstName: string
    lastName: string
    email?: string | null
    phone?: string | null
    mobile?: string | null
    jobTitle?: string | null
    company?: { name: string } | null
    lifecycleStage?: string | null
    leadScore?: number | null
    totalRevenue?: number | string | null
    outstandingBalance?: number | string | null
    tags?: string[] | null
    createdAt?: string | Date | null
    lastActivityAt?: string | Date | null
  }>,
  filename?: string
): void {
  const columns = [
    { key: 'firstName' as const, label: 'First Name' },
    { key: 'lastName' as const, label: 'Last Name' },
    { key: 'email' as const, label: 'Email' },
    { key: 'phone' as const, label: 'Phone' },
    { key: 'mobile' as const, label: 'Mobile' },
    { key: 'jobTitle' as const, label: 'Job Title' },
    { key: 'companyName' as const, label: 'Company' },
    { key: 'lifecycleStage' as const, label: 'Stage' },
    { key: 'leadScore' as const, label: 'Lead Score' },
    { key: 'totalRevenue' as const, label: 'Total Revenue' },
    { key: 'outstandingBalance' as const, label: 'Outstanding Balance' },
    { key: 'tags' as const, label: 'Tags' },
    { key: 'createdAt' as const, label: 'Created At' },
    { key: 'lastActivityAt' as const, label: 'Last Activity' },
  ]

  // Transform data to flatten nested objects
  const flatData = contacts.map((c) => ({
    firstName: c.firstName,
    lastName: c.lastName,
    email: c.email || '',
    phone: c.phone || '',
    mobile: c.mobile || '',
    jobTitle: c.jobTitle || '',
    companyName: c.company?.name || '',
    lifecycleStage: c.lifecycleStage || '',
    leadScore: c.leadScore ?? '',
    totalRevenue: c.totalRevenue ?? '',
    outstandingBalance: c.outstandingBalance ?? '',
    tags: c.tags?.join(', ') || '',
    createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : '',
    lastActivityAt: c.lastActivityAt ? new Date(c.lastActivityAt).toISOString() : '',
  }))

  const csv = objectsToCsv(flatData, columns)
  const defaultFilename = `contacts-${new Date().toISOString().split('T')[0]}.csv`

  downloadFile(csv, filename || defaultFilename)
}

/**
 * Copy text to clipboard with fallback
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }

    // Fallback for older browsers or non-secure contexts
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()

    const success = document.execCommand('copy')
    document.body.removeChild(textArea)

    return success
  } catch {
    return false
  }
}
