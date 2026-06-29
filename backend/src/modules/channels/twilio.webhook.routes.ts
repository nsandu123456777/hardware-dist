/**
 * Twilio WhatsApp Webhook Routes
 *
 * Receives incoming WhatsApp messages from Twilio and relays them
 * to Chatwoot via the API inbox. This bridges Twilio WhatsApp with
 * Chatwoot Cloud (which doesn't support Twilio as a WhatsApp provider).
 *
 * Flow: Phone → Twilio → this endpoint → Chatwoot API inbox → webhook → Zorah UI
 */

import type { FastifyInstance } from 'fastify'
import { logger } from '../../utils/logger.js'

// Chatwoot API inbox config
const CHATWOOT_BASE_URL = process.env.CHATWOOT_BASE_URL || 'https://app.chatwoot.com'
const CHATWOOT_ACCOUNT_ID = Number(process.env.CHATWOOT_ACCOUNT_ID || 0)
const CHATWOOT_API_TOKEN = process.env.CHATWOOT_API_TOKEN || ''
const CHATWOOT_INBOX_ID = Number(process.env.CHATWOOT_INBOX_ID || 0)

// Twilio credentials for sending replies — configured via env only, no
// hardcoded fallbacks (this WhatsApp/Chatwoot bridge is unused by the demo).
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || ''
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || ''
const TWILIO_WHATSAPP_NUMBER = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+27600181201'

/**
 * Parse Twilio's URL-encoded webhook body
 */
function parseFormBody(body: string): Record<string, string> {
  const params: Record<string, string> = {}
  for (const pair of body.split('&')) {
    const [key, value] = pair.split('=')
    if (key && value !== undefined) {
      params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '))
    }
  }
  return params
}

/**
 * Find or create a contact in Chatwoot for the sender
 */
async function findOrCreateContact(
  phoneNumber: string,
  senderName?: string
): Promise<{ id: number; source_id: string }> {
  // Search for existing contact
  const searchUrl = `${CHATWOOT_BASE_URL}/api/v1/accounts/${CHATWOOT_ACCOUNT_ID}/contacts/search?q=${encodeURIComponent(phoneNumber)}&include_contacts=true`
  const searchResp = await fetch(searchUrl, {
    headers: { api_access_token: CHATWOOT_API_TOKEN },
  })

  if (searchResp.ok) {
    const searchData = (await searchResp.json()) as { payload?: Array<{ id: number; phone_number?: string }> }
    const existing = searchData.payload?.find((c: { phone_number?: string }) => c.phone_number === phoneNumber)
    if (existing) {
      return { id: existing.id, source_id: phoneNumber }
    }
  }

  // Create new contact
  const createUrl = `${CHATWOOT_BASE_URL}/api/v1/accounts/${CHATWOOT_ACCOUNT_ID}/contacts`
  const createResp = await fetch(createUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      api_access_token: CHATWOOT_API_TOKEN,
    },
    body: JSON.stringify({
      name: senderName || phoneNumber,
      phone_number: phoneNumber,
      inbox_id: CHATWOOT_INBOX_ID,
    }),
  })

  if (createResp.ok) {
    const data = (await createResp.json()) as { payload?: { contact?: { id: number } } }
    if (data.payload?.contact?.id) {
      return { id: data.payload.contact.id, source_id: phoneNumber }
    }
  }

  throw new Error(`Failed to find or create contact for ${phoneNumber}`)
}

/**
 * Find existing conversation or create a new one in Chatwoot
 */
async function findOrCreateConversation(contactId: number, sourceId: string): Promise<number> {
  // Search for open conversation with this contact in this inbox
  const searchUrl = `${CHATWOOT_BASE_URL}/api/v1/accounts/${CHATWOOT_ACCOUNT_ID}/conversations?inbox_id=${CHATWOOT_INBOX_ID}&status=open`
  const searchResp = await fetch(searchUrl, {
    headers: { api_access_token: CHATWOOT_API_TOKEN },
  })

  if (searchResp.ok) {
    const data = (await searchResp.json()) as {
      data?: { payload?: Array<{ id: number; meta?: { sender?: { id: number } } }> }
    }
    const existing = data.data?.payload?.find(
      (c: { meta?: { sender?: { id: number } } }) => c.meta?.sender?.id === contactId
    )
    if (existing) {
      return existing.id
    }
  }

  // Create new conversation via API inbox
  const createUrl = `${CHATWOOT_BASE_URL}/api/v1/accounts/${CHATWOOT_ACCOUNT_ID}/conversations`
  const createResp = await fetch(createUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      api_access_token: CHATWOOT_API_TOKEN,
    },
    body: JSON.stringify({
      inbox_id: CHATWOOT_INBOX_ID,
      contact_id: contactId,
      source_id: sourceId,
      additional_attributes: {
        channel: 'whatsapp',
        provider: 'twilio',
      },
    }),
  })

  if (createResp.ok) {
    const data = (await createResp.json()) as { id?: number }
    if (data.id) {
      return data.id
    }
  }

  const errorBody = await createResp.text()
  throw new Error(`Failed to create conversation: ${errorBody}`)
}

/**
 * Send a message to a Chatwoot conversation
 */
async function sendMessageToChatwoot(
  conversationId: number,
  content: string,
  messageType: 'incoming' | 'outgoing' = 'incoming'
): Promise<void> {
  const url = `${CHATWOOT_BASE_URL}/api/v1/accounts/${CHATWOOT_ACCOUNT_ID}/conversations/${conversationId}/messages`
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      api_access_token: CHATWOOT_API_TOKEN,
    },
    body: JSON.stringify({
      content,
      message_type: messageType,
      content_type: 'text',
    }),
  })

  if (!resp.ok) {
    const errorBody = await resp.text()
    throw new Error(`Failed to send message to Chatwoot: ${resp.status} ${errorBody}`)
  }
}

/**
 * Send a WhatsApp reply via Twilio
 */
async function sendTwilioWhatsappReply(to: string, body: string): Promise<void> {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`
  const params = new URLSearchParams({
    From: TWILIO_WHATSAPP_NUMBER,
    To: to,
    Body: body,
  })

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  })

  if (!resp.ok) {
    const errorBody = await resp.text()
    logger.error({ to, status: resp.status, error: errorBody }, 'Failed to send Twilio WhatsApp reply')
  }
}

export default async function twilioWebhookRoutes(app: FastifyInstance) {
  // Twilio sends URL-encoded form data
  // Only add parser if not already registered
  if (!app.hasContentTypeParser('application/x-www-form-urlencoded')) {
    app.addContentTypeParser(
      'application/x-www-form-urlencoded',
      { parseAs: 'string' },
      (_request: unknown, body: string, done: (err: Error | null, result?: unknown) => void) => {
        done(null, body)
      }
    )
  }

  /**
   * POST /webhooks/twilio/whatsapp
   * Receives incoming WhatsApp messages from Twilio and relays to Chatwoot
   */
  app.post('/whatsapp', async (request, reply) => {
    try {
      // Body may be a string (raw) or already parsed object
      let params: Record<string, string>
      if (typeof request.body === 'string') {
        params = parseFormBody(request.body)
      } else if (typeof request.body === 'object' && request.body !== null) {
        params = request.body as Record<string, string>
      } else {
        logger.warn({ bodyType: typeof request.body }, 'Unexpected body type')
        reply.header('Content-Type', 'text/xml')
        return reply.status(200).send('<Response></Response>')
      }

      const from = params.From || '' // e.g., "whatsapp:+27821234567"
      const to = params.To || '' // e.g., "whatsapp:+27600181201"
      const body = params.Body || ''
      const messageSid = params.MessageSid || ''
      const profileName = params.ProfileName || ''
      const numMedia = parseInt(params.NumMedia || '0')

      // Extract phone number from whatsapp: prefix
      const senderPhone = from.replace('whatsapp:', '')

      logger.info(
        { from, to, messageSid, profileName, bodyLength: body.length, numMedia },
        'Received Twilio WhatsApp message'
      )

      if (!body && numMedia === 0) {
        logger.warn({ messageSid }, 'Empty WhatsApp message, skipping')
        return reply.status(200).send('<Response></Response>')
      }

      // Find or create contact in Chatwoot
      const contact = await findOrCreateContact(senderPhone, profileName)
      logger.info({ contactId: contact.id, phone: senderPhone }, 'Found/created Chatwoot contact')

      // Find or create conversation
      const conversationId = await findOrCreateConversation(contact.id, senderPhone)
      logger.info({ conversationId, contactId: contact.id }, 'Found/created Chatwoot conversation')

      // Build message content
      let messageContent = body

      // Handle media attachments (just note them for now)
      if (numMedia > 0) {
        const mediaUrls: string[] = []
        for (let i = 0; i < numMedia; i++) {
          const mediaUrl = params[`MediaUrl${i}`]
          if (mediaUrl) mediaUrls.push(mediaUrl)
        }
        if (mediaUrls.length > 0 && !messageContent) {
          messageContent = `[Media: ${mediaUrls.join(', ')}]`
        } else if (mediaUrls.length > 0) {
          messageContent += `\n[Media: ${mediaUrls.join(', ')}]`
        }
      }

      // Send message to Chatwoot
      await sendMessageToChatwoot(conversationId, messageContent)
      logger.info({ conversationId, messageSid }, 'Relayed WhatsApp message to Chatwoot')

      // Return empty TwiML response (Twilio expects XML)
      reply.header('Content-Type', 'text/xml')
      return reply.status(200).send('<Response></Response>')
    } catch (error) {
      const err = error as Error
      logger.error({ error: err.message, stack: err.stack }, 'Failed to process Twilio WhatsApp webhook')
      // Still return 200 to prevent Twilio from retrying
      reply.header('Content-Type', 'text/xml')
      return reply.status(200).send('<Response></Response>')
    }
  })

  /**
   * GET /webhooks/twilio/health
   * Health check for the Twilio webhook endpoint
   */
  app.get('/health', async (_request, reply) => {
    return reply.send({ status: 'ok', service: 'twilio-whatsapp-webhook' })
  })
}

// Export the reply function for use by the Chatwoot webhook handler
export { sendTwilioWhatsappReply }
