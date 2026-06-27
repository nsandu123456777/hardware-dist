import { PrismaClient } from '../generated/prisma/client.js'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import { env } from './env.js'
import { trace } from '@opentelemetry/api'

/**
 * Database Configuration - Prisma 7
 *
 * This module configures Prisma Client with the pg driver adapter for
 * use with Supabase's connection pooler.
 *
 * Connection Architecture:
 * - DATABASE_URL: Points to Supabase Pooler in Transaction Mode (port 6543)
 *   - connection_limit=10: Limits connections from this instance
 *   - Connections are returned to pool after each transaction
 *
 * - DIRECT_URL: Points directly to the database (port 5432)
 *   - Used only for migrations (prisma migrate)
 *   - Bypasses the connection pooler
 *
 * Prisma 7 Changes:
 * - Uses @prisma/adapter-pg driver adapter instead of Rust binary
 * - No more native binaries - pure TypeScript/WASM
 * - 90% smaller bundle, up to 3.4x faster queries
 */

// Create pg Pool for connection management
const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: 10, // Match previous connection_limit
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
})

// Create Prisma adapter with pg pool
const adapter = new PrismaPg(pool)

// Type for the extended Prisma client
type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>

// Singleton pattern for Prisma Client
const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrismaClient | undefined
  __testPrisma: ExtendedPrismaClient | undefined // For test injection
}

/**
 * Create Prisma Client with slow query logging extension
 */
function createPrismaClient() {
  const client = new PrismaClient({
    adapter,
    log: env.NODE_ENV === 'development' ? ['info', 'warn', 'error'] : ['error'],
  })

  // Prisma 7: Use Client Extensions for query logging instead of $on
  return client.$extends({
    query: {
      $allOperations({ operation, model, args, query }) {
        const start = performance.now()
        return query(args).finally(() => {
          const duration = performance.now() - start
          if (duration > 100) {
            // Log queries >100ms
            const span = trace.getActiveSpan()
            const traceContext = span
              ? {
                  trace_id: span.spanContext().traceId,
                  span_id: span.spanContext().spanId,
                }
              : {}

            // Using console.warn directly to avoid circular dependency with logger
            console.warn(
              JSON.stringify({
                level: 'warn',
                duration_ms: Math.round(duration),
                model,
                operation,
                ...traceContext,
                msg: 'Slow database query detected',
              })
            )
          }
        })
      },
    },
  })
}

/**
 * Internal prisma instance - use getPrisma() for safe access in async code
 */
let _prismaInstance = globalForPrisma.__testPrisma ?? globalForPrisma.prisma ?? createPrismaClient()

/**
 * Get the current Prisma Client instance.
 * This function always returns the current instance, even after test injection.
 * Use this in services that may run asynchronously or in background tasks.
 */
export function getPrisma(): ExtendedPrismaClient {
  return _prismaInstance
}

/**
 * Prisma Client instance with production-grade configuration
 *
 * In tests, use `__setPrismaForTesting()` to inject a test-configured client.
 *
 * Note: For background/async operations, use getPrisma() instead to ensure
 * the test-injected client is used consistently.
 */
export let prisma = _prismaInstance

/**
 * Inject a test-configured Prisma client (for integration tests with testcontainers)
 *
 * This allows integration tests to replace the singleton with a client
 * connected to a test database container.
 *
 * @example
 * ```ts
 * // In test setup
 * const testClient = new PrismaClient({ adapter: testAdapter });
 * __setPrismaForTesting(testClient);
 *
 * // In test teardown
 * __resetPrismaAfterTesting();
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function __setPrismaForTesting(testClient: any): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('__setPrismaForTesting can only be used in test environment')
  }
  globalForPrisma.__testPrisma = testClient
  _prismaInstance = testClient
  prisma = testClient
}

/**
 * Reset Prisma client to production singleton after tests
 */
export function __resetPrismaAfterTesting(): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('__resetPrismaAfterTesting can only be used in test environment')
  }
  globalForPrisma.__testPrisma = undefined
  const newClient = globalForPrisma.prisma ?? createPrismaClient()
  _prismaInstance = newClient
  prisma = newClient
}

// Re-export PrismaClient type for use in other modules
export type { PrismaClient } from '../generated/prisma/client.js'

// Prevent multiple instances in development (hot reload)
if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma as ExtendedPrismaClient
}

/**
 * Connect to the database
 *
 * Note: With connection pooler, this creates a connection to verify
 * the database is reachable. The pooler manages actual connection lifecycle.
 */
export async function connectDatabase(): Promise<void> {
  try {
    await prisma.$connect()
    const { logger } = await import('../utils/logger.js')
    logger.info(
      { poolMode: 'transaction', connectionLimit: 10, prismaVersion: '7.x' },
      'Database connected via Supabase pooler (Prisma 7)'
    )
  } catch (error) {
    const { logger } = await import('../utils/logger.js')
    logger.fatal({ err: error }, 'Database connection failed')
    process.exit(1)
  }
}

/**
 * Disconnect from the database
 *
 * Should be called on graceful shutdown to release pooler connections.
 */
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect()
  await pool.end()
  const { logger } = await import('../utils/logger.js')
  logger.info('Database disconnected')
}

/**
 * Health check for database connectivity
 *
 * Returns true if database is reachable, false otherwise.
 * Uses a simple query that doesn't require any tables.
 */
export async function isDatabaseHealthy(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`
    return true
  } catch {
    return false
  }
}
