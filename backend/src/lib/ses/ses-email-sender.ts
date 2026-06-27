import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'
import { env } from '../../config/index.js'
import { logger } from '../../utils/logger.js'

// Initialize SES client lazily to avoid startup errors when SES is not configured
let sesClientInstance: SESv2Client | null = null

function getSESClientInstance(): SESv2Client {
  if (!sesClientInstance) {
    const region = env.AWS_REGION || process.env.AWS_REGION || 'us-east-1'
    const accessKeyId = env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID
    const secretAccessKey = env.AWS_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY

    sesClientInstance = new SESv2Client({
      region,
      credentials:
        accessKeyId && secretAccessKey
          ? {
              accessKeyId,
              secretAccessKey,
            }
          : undefined, // Use IAM role if credentials not provided
    })
  }
  return sesClientInstance
}

export interface SendEmailOptions {
  // Tenant isolation
  tenantName?: string
  configSetName: string

  // Email details
  fromEmail: string
  toEmail: string | string[]
  subject: string
  htmlBody: string
  textBody?: string

  // Tracking
  tags?: Record<string, string>

  // Reply-to
  replyTo?: string

  // Custom headers (e.g., List-Unsubscribe)
  headers?: Array<{ name: string; value: string }>
}

export interface SendEmailResult {
  success: boolean
  messageId?: string
  error?: {
    code: string
    message: string
    retryable: boolean
  }
}

/**
 * Send email via AWS SES
 *
 * @param options - Email send options
 * @returns Send result with messageId or error details
 */
export async function sendEmailViaSES(options: SendEmailOptions): Promise<SendEmailResult> {
  const { tenantName, configSetName, fromEmail, toEmail, subject, htmlBody, textBody, tags, replyTo, headers } = options

  const toAddresses = Array.isArray(toEmail) ? toEmail : [toEmail]

  try {
    const command = new SendEmailCommand({
      TenantName: tenantName, // Optional: SES tenant for reputation isolation
      FromEmailAddress: fromEmail,
      Destination: {
        ToAddresses: toAddresses,
      },
      Content: {
        Simple: {
          Subject: {
            Data: subject,
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: htmlBody,
              Charset: 'UTF-8',
            },
            Text: textBody
              ? {
                  Data: textBody,
                  Charset: 'UTF-8',
                }
              : undefined,
          },
          Headers: headers?.map(({ name, value }) => ({ Name: name, Value: value })),
        },
      },
      ConfigurationSetName: configSetName,
      EmailTags: tags
        ? Object.entries(tags).map(([Name, Value]) => ({
            Name,
            Value,
          }))
        : undefined,
      ReplyToAddresses: replyTo ? [replyTo] : undefined,
    })

    const result = await getSESClientInstance().send(command)

    logger.debug(
      {
        messageId: result.MessageId,
        to: toAddresses,
        configSet: configSetName,
        tenantName,
      },
      'Email sent via SES'
    )

    return {
      success: true,
      messageId: result.MessageId,
    }
  } catch (error: any) {
    const errorCode = error.name || error.code || 'UNKNOWN_ERROR'
    const errorMessage = error.message || 'Unknown error occurred'

    // Determine if error is retryable
    const retryable = isRetryableError(errorCode, error.$metadata?.httpStatusCode)

    logger.error(
      {
        error: errorMessage,
        code: errorCode,
        statusCode: error.$metadata?.httpStatusCode,
        to: toAddresses,
        tenantName,
        retryable,
      },
      'Failed to send email via SES'
    )

    return {
      success: false,
      error: {
        code: errorCode,
        message: errorMessage,
        retryable,
      },
    }
  }
}

/**
 * Determine if an SES error is retryable
 */
function isRetryableError(errorCode: string, httpStatusCode?: number): boolean {
  // Permanent errors (do not retry)
  const permanentErrors = [
    'MessageRejected',
    'MailFromDomainNotVerified',
    'ConfigurationSetDoesNotExist',
    'InvalidParameterValue',
    'AccountSendingPausedException',
  ]

  if (permanentErrors.includes(errorCode)) {
    return false
  }

  // HTTP 4xx errors are generally not retryable (except 429)
  if (httpStatusCode && httpStatusCode >= 400 && httpStatusCode < 500) {
    return httpStatusCode === 429 // Throttling is retryable
  }

  // Transient errors (retry)
  const transientErrors = ['Throttling', 'ServiceUnavailable', 'InternalServiceException', 'RequestTimeout']

  if (transientErrors.includes(errorCode)) {
    return true
  }

  // HTTP 5xx errors are retryable
  if (httpStatusCode && httpStatusCode >= 500) {
    return true
  }

  // Default to retryable for unknown errors
  return true
}

/**
 * Validate email address format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

/**
 * Batch send emails (for bulk campaigns)
 * Sends emails in parallel with rate limiting handled by BullMQ
 */
export async function sendBatchViaSES(emails: SendEmailOptions[]): Promise<SendEmailResult[]> {
  const results = await Promise.all(emails.map((email) => sendEmailViaSES(email)))

  const successCount = results.filter((r) => r.success).length
  const failureCount = results.filter((r) => !r.success).length

  logger.info(
    {
      total: emails.length,
      success: successCount,
      failure: failureCount,
    },
    'Batch email send completed'
  )

  return results
}

/**
 * Get SES client instance (for advanced usage)
 */
export function getSESClient(): SESv2Client {
  return getSESClientInstance()
}
