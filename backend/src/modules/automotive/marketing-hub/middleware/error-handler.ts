/**
 * Marketing Hub Error Handler
 * Custom error handling for Marketing Hub routes
 */

import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { ZodError } from 'zod'
import { AppError } from '../../../../utils/errors.js'

/**
 * Marketing Hub specific error types
 */
export class MarketingHubError extends AppError {
  constructor(code: string, message: string, statusCode: number = 400, details?: unknown) {
    super(code, message, statusCode, details)
    this.name = 'MarketingHubError'
  }
}

export class AIBudgetExceededError extends MarketingHubError {
  constructor(estimated: number, remaining: number) {
    super(
      'AI_BUDGET_EXCEEDED',
      `AI budget exceeded: estimated cost R${estimated.toFixed(2)}, remaining R${remaining.toFixed(2)}`,
      402,
      { estimatedCost: estimated, budgetRemaining: remaining }
    )
    this.name = 'AIBudgetExceededError'
  }
}

export class CampaignBudgetExceededError extends MarketingHubError {
  constructor(campaignId: string, total: number, spent: number) {
    super('CAMPAIGN_BUDGET_EXCEEDED', 'Campaign budget exhausted', 402, {
      campaignId,
      budgetTotal: total,
      budgetSpent: spent,
    })
    this.name = 'CampaignBudgetExceededError'
  }
}

export class InvalidStateTransitionError extends MarketingHubError {
  constructor(entityType: string, entityId: string, currentState: string, attemptedState: string) {
    super(
      'INVALID_STATE_TRANSITION',
      `Cannot transition ${entityType} from '${currentState}' to '${attemptedState}'`,
      400,
      { entityType, entityId, currentState, attemptedState }
    )
    this.name = 'InvalidStateTransitionError'
  }
}

export class AIServiceError extends MarketingHubError {
  constructor(service: 'claude' | 'gemini', operation: string, originalError?: Error) {
    super('AI_SERVICE_ERROR', `AI service error (${service}): ${operation} failed`, 502, {
      service,
      operation,
      originalError: originalError?.message,
    })
    this.name = 'AIServiceError'
  }
}

export class ExternalAPIError extends MarketingHubError {
  constructor(service: string, operation: string, originalError?: Error) {
    super('EXTERNAL_API_ERROR', `External API error (${service}): ${operation} failed`, 502, {
      service,
      operation,
      originalError: originalError?.message,
    })
    this.name = 'ExternalAPIError'
  }
}

export class ConsentRequiredError extends MarketingHubError {
  constructor(contactId: string, consentType: string) {
    super('CONSENT_REQUIRED', `Contact ${contactId} has not consented to ${consentType}`, 403, {
      contactId,
      consentType,
    })
    this.name = 'ConsentRequiredError'
  }
}

/**
 * Marketing Hub error handler middleware
 * Provides consistent error responses for Marketing Hub routes
 */
export function marketingHubErrorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply): void {
  const requestId = request.id
  const logger = request.log

  // ============================================
  // MARKETING HUB DOMAIN ERRORS
  // ============================================
  if (error instanceof MarketingHubError) {
    logger.warn(
      {
        requestId,
        errorCode: error.code,
        statusCode: error.statusCode,
        details: error.details,
      },
      'Marketing Hub error'
    )

    reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
        timestamp: new Date().toISOString(),
      },
      requestId,
    })
    return
  }

  // ============================================
  // APP ERRORS
  // ============================================
  if (error instanceof AppError) {
    logger.warn(
      {
        requestId,
        errorCode: error.code,
        statusCode: error.statusCode,
        details: error.details,
      },
      'Application error'
    )

    reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
        timestamp: new Date().toISOString(),
      },
      requestId,
    })
    return
  }

  // ============================================
  // VALIDATION ERRORS (ZOD)
  // ============================================
  if (error instanceof ZodError) {
    logger.warn(
      {
        requestId,
        issues: error.issues,
      },
      'Validation error'
    )

    reply.status(400).send({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: {
          issues: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
            code: issue.code,
          })),
        },
        timestamp: new Date().toISOString(),
      },
      requestId,
    })
    return
  }

  // ============================================
  // PRISMA ERRORS
  // ============================================
  if ((error as any).code?.startsWith('P')) {
    logger.error(
      {
        requestId,
        code: (error as any).code,
        message: error.message,
      },
      'Database error'
    )

    // Don't expose internal DB errors
    reply.status(500).send({
      error: {
        code: 'DATABASE_ERROR',
        message: 'A database error occurred',
        timestamp: new Date().toISOString(),
      },
      requestId,
    })
    return
  }

  // ============================================
  // UNKNOWN ERRORS
  // ============================================
  logger.error(
    {
      requestId,
      error: error.message,
      stack: error.stack,
    },
    'Unhandled error'
  )

  reply.status(500).send({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
    },
    requestId,
  })
}
