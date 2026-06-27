/**
 * PayFast Configuration Constants
 *
 * @see https://developers.payfast.co.za
 */

/**
 * PayFast API URLs
 */
export const PAYFAST_URLS = {
  sandbox: 'https://sandbox.payfast.co.za/eng/process',
  production: 'https://www.payfast.co.za/eng/process',
} as const

/**
 * PayFast validation URLs (for verifying ITN)
 */
export const PAYFAST_VALIDATION_URLS = {
  sandbox: 'https://sandbox.payfast.co.za/eng/query/validate',
  production: 'https://www.payfast.co.za/eng/query/validate',
} as const

/**
 * PayFast IP whitelist (for webhook verification)
 *
 * These are the official PayFast server IPs that webhooks originate from.
 * Recommended to verify webhooks come from these IPs.
 *
 * @see https://developers.payfast.co.za/docs#ip_addresses
 */
export const PAYFAST_IPS = [
  '197.97.145.144',
  '197.97.145.145',
  '197.97.145.146',
  '197.97.145.147',
  '197.97.145.148',
  '197.97.145.149',
  '197.97.145.150',
  '197.97.145.151',
  '197.97.145.152',
  '197.97.145.153',
  '197.97.145.154',
  '197.97.145.155',
  '197.97.145.156',
  '197.97.145.157',
  '197.97.145.158',
  '197.97.145.159',
  '41.74.179.192',
  '41.74.179.193',
  '41.74.179.194',
  '41.74.179.195',
  '41.74.179.196',
  '41.74.179.197',
  '41.74.179.198',
  '41.74.179.199',
  '41.74.179.200',
  '41.74.179.201',
  '41.74.179.202',
  '41.74.179.203',
  '41.74.179.204',
  '41.74.179.205',
  '41.74.179.206',
  '41.74.179.207',
  '41.74.179.208',
  '41.74.179.209',
  '41.74.179.210',
  '41.74.179.211',
  '41.74.179.212',
  '41.74.179.213',
  '41.74.179.214',
  '41.74.179.215',
  '41.74.179.216',
  '41.74.179.217',
  '41.74.179.218',
  '41.74.179.219',
  '41.74.179.220',
  '41.74.179.221',
  '41.74.179.222',
  '41.74.179.223',
] as const

/**
 * Check if IP address is from PayFast servers
 *
 * @param ip - IP address to check
 * @returns True if IP is in PayFast whitelist
 */
export function isPayfastIP(ip: string): boolean {
  // Clean the IP (remove ::ffff: prefix if present from IPv6-mapped IPv4)
  const cleanIp = ip.replace(/^::ffff:/, '')

  // Check if IP is in whitelist
  // PayFast IPs are individual IPs, not CIDR ranges
  return PAYFAST_IPS.includes(cleanIp as any)
}

/**
 * PayFast payment status codes
 */
export const PAYFAST_STATUS = {
  COMPLETE: 'COMPLETE',
  FAILED: 'FAILED',
  PENDING: 'PENDING',
  CANCELLED: 'CANCELLED',
} as const

export type PayfastStatus = (typeof PAYFAST_STATUS)[keyof typeof PAYFAST_STATUS]
