/**
 * Circuit Breaker Pattern
 * Protects against cascading failures in AI service calls
 */

import { logger } from '../../../../../utils/logger.js'

export enum CircuitState {
  CLOSED = 'CLOSED', // Normal operation
  OPEN = 'OPEN', // Failures exceeded threshold, rejecting requests
  HALF_OPEN = 'HALF_OPEN', // Testing if service recovered
}

export interface CircuitBreakerConfig {
  failureThreshold: number // Number of failures before opening
  successThreshold: number // Number of successes to close from half-open
  timeout: number // Time in ms before attempting recovery
}

export class CircuitBreakerOpenError extends Error {
  constructor(serviceName: string) {
    super(`Circuit breaker is OPEN for ${serviceName}`)
    this.name = 'CircuitBreakerOpenError'
  }
}

/**
 * Circuit Breaker implementation for AI service resilience
 *
 * States:
 * - CLOSED: Normal operation, requests pass through
 * - OPEN: Too many failures, requests rejected immediately
 * - HALF_OPEN: Testing recovery, limited requests allowed
 *
 * Protects against:
 * - Cascading failures
 * - Resource exhaustion
 * - Unnecessary retry storms
 */
export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED
  private failureCount: number = 0
  private successCount: number = 0
  private nextAttempt: number = Date.now()

  constructor(
    private serviceName: string,
    private config: CircuitBreakerConfig
  ) {}

  /**
   * Execute function with circuit breaker protection
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Check if circuit is open
    if (this.state === CircuitState.OPEN) {
      if (Date.now() < this.nextAttempt) {
        throw new CircuitBreakerOpenError(this.serviceName)
      }
      // Timeout expired - move to half-open
      this.state = CircuitState.HALF_OPEN
      this.successCount = 0
      logger.info({ service: this.serviceName }, 'Circuit breaker entering HALF_OPEN state')
    }

    try {
      const result = await fn()
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure()
      throw error
    }
  }

  /**
   * Handle successful execution
   */
  private onSuccess(): void {
    this.failureCount = 0

    if (this.state === CircuitState.HALF_OPEN) {
      this.successCount++

      if (this.successCount >= this.config.successThreshold) {
        this.state = CircuitState.CLOSED
        this.successCount = 0
        logger.info({ service: this.serviceName }, 'Circuit breaker CLOSED')
      }
    }
  }

  /**
   * Handle failed execution
   */
  private onFailure(): void {
    this.failureCount++

    if (this.state === CircuitState.HALF_OPEN) {
      // Failure in half-open state - reopen immediately
      this.state = CircuitState.OPEN
      this.nextAttempt = Date.now() + this.config.timeout
      logger.warn({ service: this.serviceName }, 'Circuit breaker reopened from HALF_OPEN')
      return
    }

    if (this.failureCount >= this.config.failureThreshold) {
      this.state = CircuitState.OPEN
      this.nextAttempt = Date.now() + this.config.timeout
      logger.error({ service: this.serviceName, failureCount: this.failureCount }, 'Circuit breaker OPENED')
    }
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    return this.state
  }

  /**
   * Get metrics
   */
  getMetrics(): {
    state: CircuitState
    failureCount: number
    successCount: number
    nextAttempt: number | null
  } {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      nextAttempt: this.state === CircuitState.OPEN ? this.nextAttempt : null,
    }
  }

  /**
   * Force circuit to closed state (for testing/admin)
   */
  reset(): void {
    this.state = CircuitState.CLOSED
    this.failureCount = 0
    this.successCount = 0
    this.nextAttempt = Date.now()
    logger.info({ service: this.serviceName }, 'Circuit breaker manually reset')
  }
}
