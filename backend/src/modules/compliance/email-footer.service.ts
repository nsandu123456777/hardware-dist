/**
 * Email Footer Service
 *
 * Generates compliance footer for marketing emails including:
 * - Unsubscribe link (CAN-SPAM, GDPR, CASL)
 * - Physical address (CAN-SPAM, CASL)
 * - Privacy policy link
 * - Tracking disclosure (GDPR)
 *
 * Also generates List-Unsubscribe headers for email client integration.
 */

import { prisma } from '../../config/index.js'
import { env } from '../../config/env.js'
import { generateUnsubscribeUrl, generateUnsubscribeToken, type UnsubscribeToken } from './unsubscribe.routes.js'

export interface EmailFooterData {
  tenantId: string
  contactId: string
  contactEmail: string
  sequenceId?: string
}

/**
 * Generate compliance email footer HTML
 */
export async function generateEmailFooter(data: EmailFooterData): Promise<string> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: data.tenantId },
    select: {
      name: true,
      companyName: true,
      physicalAddress: true,
      privacyPolicyUrl: true,
      trackingDisclosure: true,
    },
  })

  const unsubscribeUrl = generateUnsubscribeUrl({
    tenantId: data.tenantId,
    contactId: data.contactId,
    email: data.contactEmail,
    sequenceId: data.sequenceId,
  })

  const companyName = tenant?.companyName || tenant?.name || 'Our Company'
  const physicalAddress = tenant?.physicalAddress || ''
  const privacyUrl = tenant?.privacyPolicyUrl || ''
  const trackingDisclosure =
    tenant?.trackingDisclosure || 'This email may contain tracking technologies to measure engagement.'

  // Build footer HTML
  let footer = `
    <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e0e0e0; font-family: Arial, sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; margin: 0 auto;">
        <tr>
          <td style="padding: 20px 0; text-align: center;">`

  // Company name and address
  if (physicalAddress) {
    footer += `
            <p style="margin: 0 0 10px 0; font-size: 12px; color: #666666; line-height: 1.5;">
              ${companyName}<br/>
              ${physicalAddress.replace(/\n/g, '<br/>')}
            </p>`
  } else {
    footer += `
            <p style="margin: 0 0 10px 0; font-size: 12px; color: #666666;">
              ${companyName}
            </p>`
  }

  // Unsubscribe and privacy links
  footer += `
            <p style="margin: 0 0 10px 0; font-size: 12px;">
              <a href="${unsubscribeUrl}" style="color: #666666; text-decoration: underline;">Unsubscribe</a>`

  if (privacyUrl) {
    footer += ` | <a href="${privacyUrl}" style="color: #666666; text-decoration: underline;">Privacy Policy</a>`
  }

  footer += `
            </p>`

  // Tracking disclosure
  footer += `
            <p style="margin: 0; font-size: 11px; color: #999999;">
              ${trackingDisclosure}
            </p>`

  footer += `
          </td>
        </tr>
      </table>
    </div>`

  return footer
}

/**
 * Generate plain text footer for non-HTML emails
 */
export async function generatePlainTextFooter(data: EmailFooterData): Promise<string> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: data.tenantId },
    select: {
      name: true,
      companyName: true,
      physicalAddress: true,
      privacyPolicyUrl: true,
    },
  })

  const unsubscribeUrl = generateUnsubscribeUrl({
    tenantId: data.tenantId,
    contactId: data.contactId,
    email: data.contactEmail,
    sequenceId: data.sequenceId,
  })

  const companyName = tenant?.companyName || tenant?.name || 'Our Company'
  const physicalAddress = tenant?.physicalAddress || ''
  const privacyUrl = tenant?.privacyPolicyUrl || ''

  let footer = `\n\n---\n`
  footer += `${companyName}\n`

  if (physicalAddress) {
    footer += `${physicalAddress}\n`
  }

  footer += `\nUnsubscribe: ${unsubscribeUrl}\n`

  if (privacyUrl) {
    footer += `Privacy Policy: ${privacyUrl}\n`
  }

  return footer
}

/**
 * Generate List-Unsubscribe headers for email
 * These allow email clients (Gmail, Outlook) to show unsubscribe button
 */
export function generateUnsubscribeHeaders(data: EmailFooterData): Record<string, string> {
  const tokenData: UnsubscribeToken = {
    tenantId: data.tenantId,
    contactId: data.contactId,
    email: data.contactEmail,
    sequenceId: data.sequenceId,
  }

  const unsubscribeUrl = generateUnsubscribeUrl(tokenData)
  const token = generateUnsubscribeToken(tokenData)

  // API URL for List-Unsubscribe-Post
  const apiUrl = env.BACKEND_URL || 'http://localhost:4000'
  const _listUnsubscribePost = `${apiUrl}/compliance/unsubscribe/list`

  return {
    // RFC 2369 List-Unsubscribe header
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    // RFC 8058 One-Click Unsubscribe
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

/**
 * Append compliance footer to email HTML body
 */
export async function appendFooterToEmail(html: string, data: EmailFooterData): Promise<string> {
  const footer = await generateEmailFooter(data)

  // Insert before closing body tag if present
  if (html.includes('</body>')) {
    return html.replace('</body>', `${footer}</body>`)
  }

  // Otherwise append to end
  return html + footer
}

/**
 * Full email preparation with tracking and compliance
 */
export async function prepareCompliantEmail(
  html: string,
  data: EmailFooterData
): Promise<{
  html: string
  headers: Record<string, string>
}> {
  // Add compliance footer
  const htmlWithFooter = await appendFooterToEmail(html, data)

  // Generate unsubscribe headers
  const headers = generateUnsubscribeHeaders(data)

  return {
    html: htmlWithFooter,
    headers,
  }
}
