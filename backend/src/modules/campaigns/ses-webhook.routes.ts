import type { FastifyPluginAsync } from 'fastify'
import crypto from 'crypto'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import suppressionService from './suppression.service.js'

// ============================================================================
// Types
// ============================================================================

interface SNSMessage {
  Type: 'SubscriptionConfirmation' | 'Notification' | 'UnsubscribeConfirmation'
  MessageId: string
  TopicArn: string
  Message: string
  Timestamp: string
  SignatureVersion: string
  Signature: string
  SigningCertURL: string
  SubscribeURL?: string
  Subject?: string
  Token?: string
}

interface SESEvent {
  eventType: 'Bounce' | 'Complaint' | 'Delivery' | 'Send' | 'Open' | 'Click'
  mail: {
    messageId: string
    timestamp: string
    source: string
    destination: string[]
    tags?: Record<string, string[]>
  }
  bounce?: {
    bounceType: 'Permanent' | 'Transient' | 'Undetermined'
    bounceSubType: string
    bouncedRecipients: Array<{
      emailAddress: string
      action: string
      status: string
      diagnosticCode?: string
    }>
    timestamp: string
  }
  complaint?: {
    complainedRecipients: Array<{ emailAddress: string }>
    timestamp: string
    complaintFeedbackType?: string
  }
  delivery?: {
    timestamp: string
    recipients: string[]
  }
  open?: {
    ipAddress: string
    timestamp: string
    userAgent: string
  }
  click?: {
    ipAddress: string
    link: string
    timestamp: string
    userAgent: string
  }
}

// ============================================================================
// SNS Signature Verification
// ============================================================================

// Cache certificates to avoid repeated fetches (in-memory, simple TTL)
const certCache = new Map<string, { cert: string; expires: number }>()
const CERT_CACHE_TTL = 3600000 // 1 hour

/**
 * Validate that the SigningCertURL is from AWS SNS
 * This prevents attackers from providing their own certificate
 */
function isValidCertUrl(url: string): boolean {
  try {
    const parsed = new URL(url)

    // Must be HTTPS
    if (parsed.protocol !== 'https:') {
      return false
    }

    // Must be from Amazon SNS domains
    // Format: sns.<region>.amazonaws.com or sns.<region>.amazonaws.com.cn (China)
    const validHostPattern = /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/
    if (!validHostPattern.test(parsed.hostname)) {
      return false
    }

    // Path must end with .pem
    if (!parsed.pathname.endsWith('.pem')) {
      return false
    }

    return true
  } catch {
    return false
  }
}

/**
 * Fetch and cache the signing certificate from AWS
 */
async function fetchCertificate(url: string): Promise<string> {
  // Check cache first
  const cached = certCache.get(url)
  if (cached && cached.expires > Date.now()) {
    return cached.cert
  }

  // Fetch certificate
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to fetch certificate: ${response.status}`)
  }

  const cert = await response.text()

  // Cache for 1 hour
  certCache.set(url, {
    cert,
    expires: Date.now() + CERT_CACHE_TTL,
  })

  return cert
}

/**
 * Build the string to sign based on message type
 * AWS SNS requires specific field ordering for signature verification
 * See: https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html
 */
function buildSigningString(message: SNSMessage): string {
  const fields: string[] = []

  if (message.Type === 'Notification') {
    // Notification messages include these fields in this order
    fields.push('Message', message.Message)
    fields.push('MessageId', message.MessageId)
    if (message.Subject) {
      fields.push('Subject', message.Subject)
    }
    fields.push('Timestamp', message.Timestamp)
    fields.push('TopicArn', message.TopicArn)
    fields.push('Type', message.Type)
  } else if (message.Type === 'SubscriptionConfirmation' || message.Type === 'UnsubscribeConfirmation') {
    // Subscription messages include these fields in this order
    fields.push('Message', message.Message)
    fields.push('MessageId', message.MessageId)
    fields.push('SubscribeURL', message.SubscribeURL || '')
    fields.push('Timestamp', message.Timestamp)
    if (message.Token) {
      fields.push('Token', message.Token)
    }
    fields.push('TopicArn', message.TopicArn)
    fields.push('Type', message.Type)
  }

  // Each field pair is joined with newline, ending with newline
  return fields.join('\n') + '\n'
}

/**
 * Verify SNS message signature using the signing certificate
 */
async function verifySignature(message: SNSMessage): Promise<boolean> {
  // Basic field validation
  if (!message.Type || !message.MessageId || !message.Signature || !message.SigningCertURL) {
    logger.warn('SNS message missing required fields for verification')
    return false
  }

  // Validate certificate URL is from AWS
  if (!isValidCertUrl(message.SigningCertURL)) {
    logger.warn({ url: message.SigningCertURL }, 'Invalid SNS certificate URL')
    return false
  }

  // Only support SignatureVersion 1 (SHA1) and 2 (SHA256)
  if (message.SignatureVersion !== '1' && message.SignatureVersion !== '2') {
    logger.warn({ version: message.SignatureVersion }, 'Unsupported signature version')
    return false
  }

  try {
    // Fetch the certificate
    const cert = await fetchCertificate(message.SigningCertURL)

    // Build the string to sign
    const stringToSign = buildSigningString(message)

    // Decode the base64 signature
    const signature = Buffer.from(message.Signature, 'base64')

    // Verify using the appropriate algorithm
    const algorithm = message.SignatureVersion === '2' ? 'sha256' : 'sha1'
    const verifier = crypto.createVerify(algorithm)
    verifier.update(stringToSign)

    const isValid = verifier.verify(cert, signature)

    if (!isValid) {
      logger.warn({ messageId: message.MessageId }, 'SNS signature verification failed')
    }

    return isValid
  } catch (error) {
    logger.error({ error, messageId: message.MessageId }, 'Error verifying SNS signature')
    return false
  }
}

const sesWebhookRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post(
    '/ses',
    {
      config: { rawBody: true },
    },
    async (request, reply) => {
      const message = request.body as SNSMessage

      const isValid = await verifySignature(message)
      if (!isValid) {
        logger.error({ message }, 'Invalid SNS message signature')
        return reply.code(400).send({ error: 'Invalid SNS message' })
      }

      if (message.Type === 'SubscriptionConfirmation') {
        logger.info({ topicArn: message.TopicArn }, 'SNS subscription confirmation received')

        if (message.SubscribeURL) {
          try {
            await fetch(message.SubscribeURL)
            logger.info({ topicArn: message.TopicArn }, 'SNS subscription confirmed')
          } catch (error) {
            logger.error({ error, topicArn: message.TopicArn }, 'Failed to confirm SNS subscription')
          }
        }

        return reply.code(200).send({ status: 'subscription confirmed' })
      }

      if (message.Type === 'Notification') {
        try {
          const event: SESEvent = JSON.parse(message.Message)
          await handleSESEvent(event)
          return reply.code(200).send({ status: 'processed' })
        } catch (error) {
          logger.error({ error, message }, 'Failed to process SES event')
          return reply.code(500).send({ error: 'Processing failed' })
        }
      }

      return reply.code(200).send({ status: 'ignored' })
    }
  )
}

async function handleSESEvent(event: SESEvent): Promise<void> {
  const { eventType, mail } = event
  const campaignSendId = mail.tags?.campaign_send_id?.[0]
  const tenantId = mail.tags?.tenant_id?.[0]

  if (!campaignSendId) {
    logger.warn({ messageId: mail.messageId, eventType }, 'Missing campaign_send_id tag in SES event')
    return
  }

  switch (eventType) {
    case 'Bounce':
      await handleBounce(campaignSendId, tenantId, event)
      break
    case 'Complaint':
      await handleComplaint(campaignSendId, tenantId, event)
      break
    case 'Delivery':
      await handleDelivery(campaignSendId, event)
      break
    case 'Open':
      await handleOpen(campaignSendId, event)
      break
    case 'Click':
      await handleClick(campaignSendId, event)
      break
    default:
      logger.debug({ eventType }, 'Unhandled SES event type')
  }
}

async function handleBounce(campaignSendId: string, tenantId: string | undefined, event: SESEvent): Promise<void> {
  const { bounce } = event
  if (!bounce) return

  const recipient = bounce.bouncedRecipients[0]
  const isPermanent = bounce.bounceType === 'Permanent' || bounce.bounceType === 'Undetermined'

  // Get the campaign send to check for variant
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true },
  })

  await prisma.campaignSend.update({
    where: { id: campaignSendId },
    data: { status: 'bounced' },
  })

  await prisma.$executeRaw`
    UPDATE campaigns
    SET bounced_count = bounced_count + 1
    WHERE id = (SELECT campaign_id FROM campaign_sends WHERE id = ${campaignSendId})
  `

  // Update A/B test variant bounced count if applicable
  if (campaignSend?.variantId) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants
      SET bounced = bounced + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `
  }

  if (isPermanent && tenantId && bounce.bounceSubType !== 'OnAccountSuppressionList') {
    await suppressionService.suppress(
      tenantId,
      {
        email: recipient.emailAddress,
        reason: 'BOUNCE',
        bounceType: bounce.bounceType,
        bounceSubtype: bounce.bounceSubType,
        source: 'ses_webhook',
        metadata: bounce,
      },
      campaignSendId
    )
  }

  logger.info(
    {
      campaignSendId,
      variantId: campaignSend?.variantId,
      email: recipient.emailAddress,
      bounceType: bounce.bounceType,
      bounceSubType: bounce.bounceSubType,
    },
    'Bounce event processed'
  )
}

async function handleComplaint(campaignSendId: string, tenantId: string | undefined, event: SESEvent): Promise<void> {
  const { complaint } = event
  if (!complaint) return

  const recipient = complaint.complainedRecipients[0]

  // Get the campaign send to check for variant
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true },
  })

  await prisma.campaignSend.update({
    where: { id: campaignSendId },
    data: { status: 'complained' },
  })

  await prisma.$executeRaw`
    UPDATE campaigns
    SET complained_count = complained_count + 1
    WHERE id = (SELECT campaign_id FROM campaign_sends WHERE id = ${campaignSendId})
  `

  // Note: ABTestVariant model doesn't have a complained field, but bounces are tracked
  // Complaints are less common but could be added to the schema if needed

  if (tenantId) {
    await suppressionService.suppress(
      tenantId,
      {
        email: recipient.emailAddress,
        reason: 'COMPLAINT',
        source: 'ses_webhook',
        metadata: complaint,
      },
      campaignSendId
    )
  }

  logger.warn(
    {
      campaignSendId,
      variantId: campaignSend?.variantId,
      email: recipient.emailAddress,
      complaintType: complaint.complaintFeedbackType,
    },
    'Complaint event processed'
  )
}

async function handleDelivery(campaignSendId: string, event: SESEvent): Promise<void> {
  const { delivery } = event
  if (!delivery) return

  // Get the campaign send to check for variant
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true },
  })

  await prisma.campaignSend.update({
    where: { id: campaignSendId },
    data: { status: 'delivered', deliveredAt: new Date(delivery.timestamp) },
  })

  await prisma.$executeRaw`
    UPDATE campaigns
    SET delivered_count = delivered_count + 1
    WHERE id = (SELECT campaign_id FROM campaign_sends WHERE id = ${campaignSendId})
  `

  // Update A/B test variant delivered count if applicable
  if (campaignSend?.variantId) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants
      SET delivered = delivered + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `
  }

  logger.debug({ campaignSendId, variantId: campaignSend?.variantId }, 'Delivery event processed')
}

async function handleOpen(campaignSendId: string, event: SESEvent): Promise<void> {
  const { open } = event
  if (!open) return

  // Get the campaign send to check for variant and if this is the first open
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true, firstOpenedAt: true },
  })

  const isFirstOpen = !campaignSend?.firstOpenedAt

  await prisma.campaignSend.updateMany({
    where: { id: campaignSendId, firstOpenedAt: null },
    data: { firstOpenedAt: new Date(open.timestamp), status: 'opened' },
  })

  await prisma.campaignSend.update({
    where: { id: campaignSendId },
    data: { lastOpenedAt: new Date(open.timestamp), openCount: { increment: 1 } },
  })

  await prisma.$executeRaw`
    UPDATE campaigns
    SET opened_count = (
      SELECT COUNT(DISTINCT id)
      FROM campaign_sends
      WHERE campaign_id = campaigns.id AND first_opened_at IS NOT NULL
    )
    WHERE id = (SELECT campaign_id FROM campaign_sends WHERE id = ${campaignSendId})
  `

  // Update A/B test variant opened count if applicable (only count first open per recipient)
  if (campaignSend?.variantId && isFirstOpen) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants
      SET opened = opened + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `
  }

  logger.debug(
    { campaignSendId, variantId: campaignSend?.variantId, ipAddress: open.ipAddress },
    'Open event processed'
  )
}

async function handleClick(campaignSendId: string, event: SESEvent): Promise<void> {
  const { click } = event
  if (!click) return

  // Get the campaign send to check for variant and if this is the first click
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true, firstClickedAt: true },
  })

  const isFirstClick = !campaignSend?.firstClickedAt

  await prisma.campaignSend.updateMany({
    where: { id: campaignSendId, firstClickedAt: null },
    data: { firstClickedAt: new Date(click.timestamp), status: 'clicked' },
  })

  await prisma.campaignSend.update({
    where: { id: campaignSendId },
    data: { lastClickedAt: new Date(click.timestamp), clickCount: { increment: 1 } },
  })

  await prisma.$executeRaw`
    UPDATE campaigns
    SET clicked_count = (
      SELECT COUNT(DISTINCT id)
      FROM campaign_sends
      WHERE campaign_id = campaigns.id AND first_clicked_at IS NOT NULL
    )
    WHERE id = (SELECT campaign_id FROM campaign_sends WHERE id = ${campaignSendId})
  `

  // Update A/B test variant clicked count if applicable (only count first click per recipient)
  if (campaignSend?.variantId && isFirstClick) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants
      SET clicked = clicked + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `
  }

  logger.debug(
    { campaignSendId, variantId: campaignSend?.variantId, url: click.link, ipAddress: click.ipAddress },
    'Click event processed'
  )
}

export default sesWebhookRoutes
